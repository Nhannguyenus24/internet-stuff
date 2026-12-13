import { generateHashi } from './hashi.ts'
import { generateNumberlink } from './numberlink.ts'
import { seededRandom } from './rng.ts'
import { generateSlither } from './slitherlink.ts'

export type Level = 'easy' | 'medium' | 'hard'
export type GenKind = 'numberlink' | 'slitherlink' | 'hashi'

export interface GenRequest {
  id: number
  kind: GenKind
  size: number
  level: Level
  seed: number
}

export type GenResponse = { id: number; puzzle: unknown } | { id: number; error: string }

const ctx = self as unknown as Worker

// Tạo đề (kèm kiểm tra lời giải duy nhất) có thể mất tới vài giây với bảng lớn — chạy ở đây để giao diện không đứng.
ctx.onmessage = (ev: MessageEvent<GenRequest>) => {
  const { id, kind, size, level, seed } = ev.data
  try {
    const rand = seededRandom(seed)
    const puzzle =
      kind === 'numberlink'
        ? generateNumberlink(size, level, rand)
        : kind === 'slitherlink'
          ? generateSlither(size, level, rand)
          : generateHashi(size, level, rand)
    ctx.postMessage({ id, puzzle } satisfies GenResponse)
  } catch (e) {
    ctx.postMessage({ id, error: e instanceof Error ? e.message : String(e) } satisfies GenResponse)
  }
}
