import { FFmpeg, FFFSType } from '@ffmpeg/ffmpeg'
import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'
import { t } from '../../i18n/index.ts'
import { assembledUrl } from '../../lib/assets.ts'
import { CancelledError, MediaError, PlanError, type JobOutput, type OutputSpec } from '../media/ffmpeg.ts'
import { parseSourceInfo, type SourceInfo } from './info.ts'

/**
 * Bộ chạy ffmpeg cho việc cần NHIỀU file nguồn (ghép video, gắn phụ đề) — media/ffmpeg.ts chỉ nhận một file.
 * Cùng cách nạp lõi WASM và cùng kiểu lỗi / kết quả để dùng lại giao diện của nhóm media.
 */

export interface MultiPlan {
  commands: string[][]
  outputs: OutputSpec[]
  /** File cần ghi vào hệ thống file ảo trước khi chạy (danh sách concat, ảnh phụ đề…) */
  files?: { name: string; data: Uint8Array | string }[]
  /** Độ dài kết quả (giây) để tính % */
  totalSeconds: number
}

export interface MultiContext {
  /** Đường dẫn các file nguồn trong hệ thống file ảo, cùng thứ tự với `files` */
  inputs: string[]
  infos: SourceInfo[]
}

export type { SourceInfo }

export type MultiStage = 'engine' | 'prepare' | 'work'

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

export function cancelMulti() {
  if (!busy) return
  cancelled = true
  ffmpeg?.terminate()
  ffmpeg = null
}

/** Giải phóng bộ xử lý (vài trăm MB bộ nhớ) khi rời trang mà không có việc gì đang chạy. */
export function releaseMulti() {
  if (busy) return
  ffmpeg?.terminate()
  ffmpeg = null
}

function friendly(log: string[]): string {
  const text = log.join('\n')
  if (/Invalid data found|moov atom not found|could not find codec parameters/i.test(text)) {
    return t('Không đọc được file này — định dạng không hỗ trợ hoặc file hỏng.')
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
 * Gắn các file nguồn (không chép vào RAM), đọc thông tin từng file, gọi `plan` (có thể bất đồng bộ — vd vẽ phụ đề),
 * ghi các file phụ, chạy lệnh rồi dọn sạch. Mỗi lúc chỉ một việc.
 */
export async function runMulti(
  files: File[],
  plan: (ctx: MultiContext, onPrepare: (fraction: number) => void) => MultiPlan | Promise<MultiPlan>,
  { onStage, onProgress }: { onStage?: (s: MultiStage) => void; onProgress?: (fraction: number) => void } = {},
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
    onProgress?.(0)

    const names = files.map((f, i) => `in${i}${extOf(f.name)}`)
    await ff.createDir('/in').catch(() => {})
    mounted = await ff.mount(FFFSType.WORKERFS, { files: files.map((f, i) => new File([f], names[i])) }, '/in')
    if (!mounted) throw new Error(t('Không gắn được file vào bộ xử lý.'))
    const inputs = names.map((n) => `/in/${n}`)

    const infos: SourceInfo[] = []
    for (const input of inputs) {
      log.length = 0
      onLog = (line) => log.push(line)
      await ff.exec(['-hide_banner', '-i', input])
      const info = parseSourceInfo(log)
      if (!info.video && !info.audio) throw new MediaError(friendly(log), log)
      infos.push(info)
    }
    onLog = null

    onStage?.('prepare')
    const job = await plan({ inputs, infos }, (f) => onProgress?.(f))
    if (cancelled) throw new CancelledError()
    for (const f of job.files ?? []) {
      await ff.writeFile(f.name, f.data)
      created.push(f.name)
    }
    created.push(...job.outputs.map((o) => o.name))

    onStage?.('work')
    onProgress?.(0)
    const total = job.totalSeconds
    for (const [i, args] of job.commands.entries()) {
      log.length = 0
      onLog = (line) => {
        log.push(line)
        if (log.length > 400) log.splice(0, 200)
        const tm = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(line)
        if (tm && total > 0) {
          const sec = Number(tm[1]) * 3600 + Number(tm[2]) * 60 + Number(tm[3])
          onProgress?.((i + Math.min(1, sec / total)) / job.commands.length)
        }
      }
      const code = await ff.exec(['-hide_banner', ...args])
      if (code !== 0) throw new MediaError(friendly(log), log)
    }

    const results: JobOutput[] = []
    for (const spec of job.outputs) {
      let data: Uint8Array | string
      try {
        data = await ff.readFile(spec.name)
      } catch {
        continue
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
    ffmpeg?.terminate()
    ffmpeg = null
    const message = e instanceof Error ? e.message : String(e)
    if (/memory|OOM|RuntimeError|unreachable/i.test(message)) throw new MediaError(friendly([message]), [...log, message])
    throw new MediaError(message || t('Lỗi không rõ'), log)
  } finally {
    onLog = null
    if (ff && !cancelled && ffmpeg === ff) {
      for (const name of created) await ff.deleteFile(name).catch(() => {})
      if (mounted) await ff.unmount('/in').catch(() => {})
      await ff.deleteDir('/in').catch(() => {})
    }
    busy = false
  }
}
