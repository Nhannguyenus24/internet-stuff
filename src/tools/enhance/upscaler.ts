import modelUrl from './realesr-general-x4v3.onnx?url'
import type { UpscaleRequest, UpscaleResponse } from './upscale.worker.ts'

/** Dung lượng tải về lần đầu (để báo trước cho người dùng) */
export const MODEL_SIZE_MB = 2.4

export type UpscaleProgress =
  | { stage: 'model'; fraction?: number }
  | { stage: 'work'; fraction: number; backend: 'webgpu' | 'wasm' }

export class UpscaleError extends Error {
  code: 'model' | 'run' | 'worker'
  constructor(code: 'model' | 'run' | 'worker', message: string) {
    super(message)
    this.code = code
  }
}

export class CancelledError extends Error {}

/** Bọc Web Worker phóng to ảnh; giữ worker (và mô hình đã nạp) giữa các lần chạy. */
export class Upscaler {
  private worker?: Worker
  private seq = 0
  private abort?: () => void

  private get(): Worker {
    this.worker ??= new Worker(new URL('./upscale.worker.ts', import.meta.url), { type: 'module' })
    return this.worker
  }

  run(image: ImageData, scale: 2 | 4, onProgress: (p: UpscaleProgress) => void): Promise<ImageData> {
    const worker = this.get()
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        this.abort = undefined
      }
      const onMessage = (ev: MessageEvent<UpscaleResponse>) => {
        const msg = ev.data
        if (msg.id !== id) return
        if (msg.type === 'model') return onProgress({ stage: 'model', fraction: msg.total ? msg.loaded / msg.total : undefined })
        if (msg.type === 'progress') return onProgress({ stage: 'work', fraction: msg.done / msg.total, backend: msg.backend })
        cleanup()
        if (msg.type === 'done') resolve(new ImageData(msg.pixels, msg.width, msg.height))
        else reject(new UpscaleError(msg.code, msg.message))
      }
      const onError = (ev: ErrorEvent) => {
        cleanup()
        this.dispose()
        reject(new UpscaleError('worker', ev.message || 'worker error'))
      }
      this.abort = () => {
        cleanup()
        this.dispose()
        reject(new CancelledError())
      }
      worker.addEventListener('message', onMessage)
      worker.addEventListener('error', onError)
      const pixels = new Uint8ClampedArray(image.data) // bản sao để chuyển hẳn sang worker
      const req: UpscaleRequest = { id, modelUrl, scale, width: image.width, height: image.height, pixels }
      worker.postMessage(req, [pixels.buffer])
    })
  }

  cancel() {
    this.abort?.()
  }

  dispose() {
    this.worker?.terminate()
    this.worker = undefined
  }
}
