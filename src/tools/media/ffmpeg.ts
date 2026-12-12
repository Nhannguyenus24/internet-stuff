import { FFmpeg, FFFSType } from '@ffmpeg/ffmpeg'
import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'
import { t } from '../../i18n/index.ts'
import { assembledUrl } from '../../lib/assets.ts'

/** Thông tin đọc được từ file nguồn (ffmpeg -i). */
export interface MediaInfo {
  /** Giây; 0 nếu không rõ */
  duration: number
  video?: { codec: string; width: number; height: number; fps: number }
  audio?: { codec: string }
}

export interface OutputSpec {
  /** Tên file trong hệ thống file ảo của ffmpeg */
  name: string
  mime: string
  /** Tên khi tải về */
  downloadName: string
  /** Nhãn phụ hiển thị cạnh kết quả (vd mốc thời gian) */
  label?: string
}

export interface JobPlan {
  /** Mỗi phần tử là một lần chạy ffmpeg (không gồm chữ "ffmpeg") */
  commands: string[][]
  outputs: OutputSpec[]
  /** File tạm tạo ra giữa chừng, cần xoá sau khi xong */
  temps?: string[]
  /** Độ dài kết quả mong đợi (giây) để tính % — mặc định là độ dài file nguồn */
  totalSeconds?: number
}

export interface JobContext {
  /** Đường dẫn file nguồn trong hệ thống file ảo */
  input: string
  info: MediaInfo
}

export interface JobOutput extends OutputSpec {
  blob: Blob
}

export interface JobCallbacks {
  /** 'engine' = đang tải bộ xử lý (lần đầu), 'work' = đang chạy */
  onStage?: (stage: 'engine' | 'work') => void
  /** 0–1 */
  onProgress?: (fraction: number) => void
}

export class CancelledError extends Error {
  constructor() {
    super(t('Đã huỷ'))
  }
}

/** Ném từ hàm `plan` khi yêu cầu không hợp với file (vd video không có tiếng). */
export class PlanError extends Error {}

/** Lỗi kèm vài dòng log cuối của ffmpeg để người dùng xem chi tiết. */
export class MediaError extends Error {
  log: string
  constructor(message: string, log: string[]) {
    super(message)
    this.log = log.slice(-12).join('\n')
  }
}

let ffmpeg: FFmpeg | null = null
let loading: Promise<FFmpeg> | null = null
let busy = false
let cancelled = false
let onLog: ((line: string) => void) | null = null

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg?.loaded) return ffmpeg
  loading ??= (async () => {
    const ff = new FFmpeg()
    ffmpeg = ff
    ff.on('log', ({ message }) => onLog?.(message))
    await ff.load({ coreURL, wasmURL: await assembledUrl(wasmURL, 'application/wasm') })
    return ff
  })().finally(() => {
    loading = null
  })
  return loading
}

/** Dừng ngay việc đang chạy: huỷ worker, lần sau sẽ nạp lại (WASM đã nằm trong cache). */
export function cancelJob() {
  if (!busy) return
  cancelled = true
  ffmpeg?.terminate()
  ffmpeg = null
}

export function isBusy() {
  return busy
}

function parseInfo(lines: string[]): MediaInfo {
  const info: MediaInfo = { duration: 0 }
  for (const line of lines) {
    if (/^Output #/.test(line)) break
    const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(line)
    if (d && !info.duration) info.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])
    if (!/Stream #\d+:\d+/.test(line)) continue
    const v = /Video: (\w+).*?[, ](\d{2,5})x(\d{2,5})[, ]/.exec(line + ' ')
    // Ảnh bìa trong file nhạc cũng là một "luồng video" — bỏ qua
    if (v && !info.video && !line.includes('attached pic')) {
      const fps = /([\d.]+) fps/.exec(line)
      info.video = { codec: v[1], width: Number(v[2]), height: Number(v[3]), fps: fps ? Number(fps[1]) : 0 }
    }
    const a = /Audio: (\w+)/.exec(line)
    if (a && !info.audio) info.audio = { codec: a[1] }
  }
  return info
}

function friendly(log: string[]): string {
  const text = log.join('\n')
  if (/Invalid data found|moov atom not found|could not find codec parameters/i.test(text)) {
    return t('Không đọc được file này — định dạng không hỗ trợ hoặc file hỏng.')
  }
  if (/does not contain any stream|Output file #0 does not contain|matches no streams/i.test(text)) {
    return t('File không có luồng âm thanh/hình ảnh phù hợp cho thao tác này.')
  }
  if (/Unknown encoder|Encoder .* not found/i.test(text)) {
    return t('Bộ xử lý không có bộ mã hoá cho định dạng đích này.')
  }
  if (/out of memory|Cannot enlarge memory|abort\(OOM\)/i.test(text)) {
    return t('Hết bộ nhớ — file quá lớn so với khả năng của trình duyệt.')
  }
  if (/memory access out of bounds|unreachable|RuntimeError/i.test(text)) {
    return t('Bộ xử lý gặp sự cố với file này (có thể do hết bộ nhớ hoặc định dạng không được hỗ trợ tốt).')
  }
  return t('ffmpeg báo lỗi khi xử lý file.')
}

function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,5})$/i.exec(name)
  return m ? `.${m[1].toLowerCase()}` : ''
}

/**
 * Chạy một việc: gắn file nguồn (không chép vào RAM), đọc thông tin, chạy các lệnh trong `plan`,
 * đọc kết quả rồi dọn sạch hệ thống file ảo. Mỗi lúc chỉ chạy một việc.
 */
export async function runJob(
  file: File,
  plan: (ctx: JobContext) => JobPlan,
  { onStage, onProgress }: JobCallbacks = {},
): Promise<JobOutput[]> {
  if (busy) throw new Error(t('Đang có một việc khác chạy — hãy chờ hoặc huỷ nó trước.'))
  busy = true
  cancelled = false
  const log: string[] = []
  let ff: FFmpeg | undefined
  let mounted = false
  const created: string[] = []
  try {
    onStage?.('engine')
    ff = await getFFmpeg()
    onStage?.('work')
    onProgress?.(0)

    const inName = `input${extOf(file.name)}`
    await ff.createDir('/in').catch(() => {}) // có thể còn sót từ lần chạy lỗi trước
    mounted = await ff.mount(FFFSType.WORKERFS, { files: [new File([file], inName)] }, '/in')
    if (!mounted) throw new Error(t('Không gắn được file vào bộ xử lý.'))
    const input = `/in/${inName}`

    // Đọc thông tin nguồn: `ffmpeg -i` không có đầu ra sẽ thoát mã 1 nhưng đã in đủ thông tin
    onLog = (line) => log.push(line)
    await ff.exec(['-hide_banner', '-i', input])
    const info = parseInfo(log)
    if (!info.video && !info.audio) throw new MediaError(friendly(log), log)

    const { commands, outputs, temps = [], totalSeconds } = plan({ input, info })
    const total = totalSeconds && totalSeconds > 0 ? totalSeconds : info.duration
    created.push(...outputs.map((o) => o.name), ...temps)

    for (const [i, args] of commands.entries()) {
      log.length = 0
      onLog = (line) => {
        log.push(line)
        if (log.length > 400) log.splice(0, 200)
        const tm = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(line)
        if (tm && total > 0) {
          const sec = Number(tm[1]) * 3600 + Number(tm[2]) * 60 + Number(tm[3])
          onProgress?.((i + Math.min(1, sec / total)) / commands.length)
        }
      }
      const code = await ff.exec(['-hide_banner', ...args])
      if (code !== 0) throw new MediaError(friendly(log), log)
      onProgress?.((i + 1) / commands.length)
    }

    const results: JobOutput[] = []
    for (const spec of outputs) {
      let data: Uint8Array | string
      try {
        data = await ff.readFile(spec.name)
      } catch {
        continue // vd khung hình nằm ngoài độ dài video
      }
      if (typeof data === 'string' || data.length === 0) continue
      results.push({ ...spec, blob: new Blob([data.slice()], { type: spec.mime }) })
    }
    if (results.length === 0) throw new MediaError(t('Không tạo được file kết quả.'), log)
    return results
  } catch (e) {
    if (cancelled) throw new CancelledError()
    if (e instanceof MediaError) throw e
    if (e instanceof PlanError) throw new MediaError(e.message, [])
    // Lỗi bất thường (vd WASM sập vì hết bộ nhớ): bỏ instance này, lần sau nạp lại
    ffmpeg?.terminate()
    ffmpeg = null
    const message = e instanceof Error ? e.message : String(e)
    if (/memory|OOM|RuntimeError|unreachable/i.test(message)) throw new MediaError(friendly([message]), [...log, message])
    throw new MediaError(message || t('Lỗi không rõ'), log)
  } finally {
    onLog = null
    if (ff && !cancelled && ffmpeg === ff) {
      // Dọn hệ thống file ảo để lần sau không tốn bộ nhớ
      for (const name of created) await ff.deleteFile(name).catch(() => {})
      if (mounted) await ff.unmount('/in').catch(() => {})
      await ff.deleteDir('/in').catch(() => {})
    }
    busy = false
  }
}

/** Đổi đuôi tên file gốc, thêm hậu tố nếu có: ("a b.mov", "mp4", "-720p") → "a b-720p.mp4" */
export function renameWith(original: string, ext: string, suffix = ''): string {
  return `${original.replace(/\.[^.]+$/, '')}${suffix}.${ext}`
}
