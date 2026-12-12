import { runRegex, type RegexResult } from './regex.ts'

export interface RegexRequest {
  id: number
  pattern: string
  flags: string
  text: string
  replacement: string | null
}

export type RegexResponse = { id: number; result: RegexResult }

const ctx = self as unknown as Worker

// Chạy ngoài luồng chính: trang huỷ worker nếu biểu thức chạy quá lâu (catastrophic backtracking).
ctx.onmessage = (ev: MessageEvent<RegexRequest>) => {
  const { id, pattern, flags, text, replacement } = ev.data
  ctx.postMessage({ id, result: runRegex(pattern, flags, text, replacement) } satisfies RegexResponse)
}
