import { t } from '../../i18n/index.ts'

/**
 * Gọi Web Worker kiểu hỏi–đáp: mỗi yêu cầu có id, worker trả lời đúng id đó.
 * Worker chỉ được tạo khi gọi lần đầu (thư viện nặng nên không tải sớm).
 */
export class RpcWorker<Req extends object, Res> {
  private worker?: Worker
  private seq = 0
  private pending = new Map<number, { resolve: (r: Res) => void; reject: (e: Error) => void }>()
  private readonly create: () => Worker

  constructor(create: () => Worker) {
    this.create = create
  }

  call(request: Req): Promise<Res> {
    const worker = this.get()
    const id = ++this.seq
    return new Promise<Res>((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      worker.postMessage({ ...request, id })
    })
  }

  private get(): Worker {
    if (this.worker) return this.worker
    const worker = this.create()
    worker.addEventListener('message', (ev: MessageEvent<{ id: number; result: Res }>) => {
      const waiting = this.pending.get(ev.data.id)
      if (!waiting) return
      this.pending.delete(ev.data.id)
      waiting.resolve(ev.data.result)
    })
    worker.addEventListener('error', (ev) => {
      // Worker hỏng (không tải được mã…): báo lỗi cho mọi yêu cầu đang chờ rồi bỏ worker để lần sau tạo lại
      const error = new Error(ev.message || t('Không khởi chạy được bộ xử lý.'))
      for (const waiting of this.pending.values()) waiting.reject(error)
      this.pending.clear()
      this.dispose()
    })
    this.worker = worker
    return worker
  }

  dispose() {
    this.worker?.terminate()
    this.worker = undefined
  }
}
