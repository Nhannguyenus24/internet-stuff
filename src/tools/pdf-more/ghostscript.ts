import type { GsRequest, GsResponse } from '../pdf-secure/gs.ts'
import { t } from '../../i18n/index.ts'

function message(msg: Extract<GsResponse, { type: 'error' }>): string {
  switch (msg.code) {
    case 'password':
      return t('File PDF có mật khẩu bảo vệ — hãy gỡ mật khẩu trước rồi thử lại.')
    case 'memory':
      return t('Hết bộ nhớ — file quá lớn cho trình duyệt này.')
    case 'invalid':
      return t('File bị hỏng hoặc không phải PDF hợp lệ.')
    default:
      return t('Ghostscript thoát với mã {code}', { code: msg.detail ?? '?' })
  }
}

export class CancelledError extends Error {
  constructor() {
    super(t('Đã huỷ'))
  }
}

/**
 * Chạy Ghostscript (dùng lại worker của nhóm "bảo mật PDF") trong worker riêng để huỷ được giữa chừng.
 * `cancel()` dừng ngay và promise bị từ chối bằng CancelledError.
 */
export function runGs(
  bytes: Uint8Array,
  args: string[],
  onProgress?: (page: number, total: number) => void,
): { promise: Promise<Uint8Array<ArrayBuffer>>; cancel: () => void } {
  const worker = new Worker(new URL('../pdf-secure/gsWorker.ts', import.meta.url), { type: 'module' })
  let rejectFn: (e: Error) => void = () => {}
  const promise = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    rejectFn = reject
    worker.onmessage = (ev: MessageEvent<GsResponse>) => {
      const msg = ev.data
      if (msg.type === 'progress') return onProgress?.(msg.page, msg.total)
      worker.terminate()
      if (msg.type === 'done') resolve(new Uint8Array(msg.buffer))
      else reject(new Error(message(msg)))
    }
    worker.onerror = (ev) => {
      worker.terminate()
      reject(new Error(ev.message || t('Không khởi chạy được Ghostscript')))
    }
    const copy = bytes.slice().buffer as ArrayBuffer
    worker.postMessage({ id: 1, bytes: copy, args } satisfies GsRequest, [copy])
  })
  return {
    promise,
    cancel: () => {
      worker.terminate()
      rejectFn(new CancelledError())
    },
  }
}

/** Tham số pdfwrite chuyển mọi màu (chữ, vector, ảnh) sang thang xám. */
export function grayscaleArgs(): string[] {
  return [
    '-sDEVICE=pdfwrite',
    '-dNOPAUSE',
    '-dBATCH',
    '-dSAFER',
    '-dAutoRotatePages=/None',
    '-dCompatibilityLevel=1.5',
    '-sColorConversionStrategy=Gray',
    '-dProcessColorModel=/DeviceGray',
    '-dOverrideICC=true',
    '-dDetectDuplicateImages=true',
    '-dCompressFonts=true',
    // Giữ ảnh ở độ phân giải gốc — chỉ đổi màu, không hạ chất lượng
    '-dDownsampleColorImages=false',
    '-dDownsampleGrayImages=false',
    '-dDownsampleMonoImages=false',
  ]
}
