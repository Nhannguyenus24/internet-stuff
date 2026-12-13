// Giao thức chung giữa trang và các worker chạy code.

export interface RunRequest {
  /** Nội dung file đang chạy */
  code: string
  /** Tên file đang chạy */
  main: string
  /** Mọi file trong dự án (để import / require / include lẫn nhau) */
  files: { name: string; content: string }[]
  stdin: string
  /** Chuỗi đã dịch mà worker cần (vd. "{n} dòng") */
  texts?: Record<string, string>
  lang?: string
  timeoutMs?: number
}

export type WorkerMsg =
  | { type: 'output'; kind: 'out' | 'err'; text: string; raw?: boolean }
  | { type: 'status'; text: 'loading' | 'ready' | 'running' | 'packages'; packages?: string[] }
  | { type: 'done'; code: number }

export const send = (m: WorkerMsg) => postMessage(m)
export const out = (text: string, raw = false) => send({ type: 'output', kind: 'out', text, raw })
export const err = (text: string, raw = false) => send({ type: 'output', kind: 'err', text, raw })
export const done = (code: number) => send({ type: 'done', code })

/** Gom các mẩu chữ nhỏ thành từng đợt gửi, tránh làm ngập trang khi in rất nhiều */
export function streamer(kind: 'out' | 'err') {
  let buf = ''
  let last = Date.now()
  const flush = () => {
    if (buf) send({ type: 'output', kind, text: buf, raw: true })
    buf = ''
    last = Date.now()
  }
  return {
    write(s: string) {
      buf += s
      if (buf.length > 4000 || Date.now() - last > 40) flush()
    },
    flush,
  }
}
