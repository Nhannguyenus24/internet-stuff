import type { CompressOptions, WorkerRequest, WorkerResponse } from './engine.ts'

type Progress = (page: number, total: number) => void

/** Bọc Web Worker chạy Ghostscript; mỗi lúc chỉ xử lý một file. */
export class Compressor {
  private worker?: Worker
  private seq = 0
  private rejectCurrent?: (e: Error) => void

  private get(): Worker {
    this.worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    return this.worker
  }

  run(file: File, options: CompressOptions, onProgress: Progress): Promise<Uint8Array<ArrayBuffer>> {
    const worker = this.get()
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        this.rejectCurrent = undefined
      }
      const onMessage = (ev: MessageEvent<WorkerResponse>) => {
        const msg = ev.data
        if (msg.id !== id) return
        if (msg.type === 'progress') return onProgress(msg.page, msg.total)
        cleanup()
        if (msg.type === 'done') resolve(new Uint8Array(msg.buffer))
        else reject(new Error(msg.message))
      }
      const onError = (ev: ErrorEvent) => {
        cleanup()
        this.dispose()
        reject(new Error(ev.message || 'Không khởi chạy được bộ nén'))
      }
      this.rejectCurrent = (e) => {
        cleanup()
        reject(e)
      }
      worker.addEventListener('message', onMessage)
      worker.addEventListener('error', onError)
      worker.postMessage({ id, file, options } satisfies WorkerRequest)
    })
  }

  /** Dừng ngay việc đang chạy (huỷ worker; lần sau sẽ tạo lại). */
  cancel() {
    this.rejectCurrent?.(new CancelledError())
    this.dispose()
  }

  dispose() {
    this.worker?.terminate()
    this.worker = undefined
  }
}

export class CancelledError extends Error {
  constructor() {
    super('Đã huỷ')
  }
}
