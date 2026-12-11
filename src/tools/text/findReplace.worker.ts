import { findReplace, type FindOptions, type FindResult } from './lib.ts'

export interface FindRequest {
  id: number
  text: string
  find: string
  replacement: string
  options: FindOptions
}

export type FindResponse = { id: number; result: FindResult }

const ctx = self as unknown as Worker

// Chạy regex ngoài luồng chính: biểu thức "nổ" (backtracking) không làm đơ trang,
// trang chỉ cần huỷ worker khi quá thời gian.
ctx.onmessage = (ev: MessageEvent<FindRequest>) => {
  const { id, text, find, replacement, options } = ev.data
  ctx.postMessage({ id, result: findReplace(text, find, replacement, options) } satisfies FindResponse)
}
