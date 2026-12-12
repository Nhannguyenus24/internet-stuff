import type { GsRequest, GsResponse } from './gs.ts'
import { t } from '../../i18n/index.ts'

function message(msg: Extract<GsResponse, { type: 'error' }>): string {
  switch (msg.code) {
    case 'password':
      return t('Mật khẩu không đúng.')
    case 'memory':
      return t('Hết bộ nhớ — file quá lớn cho trình duyệt này.')
    case 'invalid':
      return t('File bị hỏng hoặc không phải PDF hợp lệ.')
    default:
      return t('Ghostscript thoát với mã {code}', { code: msg.detail ?? '?' })
  }
}

let worker: Worker | undefined
let seq = 0

/** Chạy Ghostscript (pdfwrite) trong Web Worker với các tham số cho trước; trả về PDF kết quả. */
export function runGhostscript(
  bytes: Uint8Array,
  args: string[],
  onProgress?: (page: number, total: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  worker ??= new Worker(new URL('./gsWorker.ts', import.meta.url), { type: 'module' })
  const w = worker
  const id = ++seq
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
    }
    const onMessage = (ev: MessageEvent<GsResponse>) => {
      const msg = ev.data
      if (msg.id !== id) return
      if (msg.type === 'progress') return onProgress?.(msg.page, msg.total)
      cleanup()
      if (msg.type === 'done') resolve(new Uint8Array(msg.buffer))
      else reject(new Error(message(msg)))
    }
    const onError = (ev: ErrorEvent) => {
      cleanup()
      w.terminate()
      if (worker === w) worker = undefined
      reject(new Error(ev.message || t('Không khởi chạy được Ghostscript')))
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    // Sao chép để trang vẫn giữ bản gốc
    const copy = bytes.slice().buffer as ArrayBuffer
    w.postMessage({ id, bytes: copy, args } satisfies GsRequest, [copy])
  })
}
