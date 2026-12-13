import { generate, type GenOptions } from './generate.ts'
import type { Puzzle } from './model.ts'

export type GenRequest = { id: number } & GenOptions
export type GenResponse = { id: number; puzzle: Puzzle } | { id: number; error: string }

const ctx = self as unknown as Worker

// Sinh câu đố có thể mất vài giây (kiểm tra lời giải duy nhất nhiều lần) — chạy ở đây để giao diện không bị đứng.
ctx.onmessage = (ev: MessageEvent<GenRequest>) => {
  const { id, ...opts } = ev.data
  try {
    ctx.postMessage({ id, puzzle: generate(opts) } satisfies GenResponse)
  } catch (e) {
    ctx.postMessage({ id, error: e instanceof Error ? e.message : String(e) } satisfies GenResponse)
  }
}
