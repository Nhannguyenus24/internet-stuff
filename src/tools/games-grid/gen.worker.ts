import { generateStarBattle, type StarPuzzle } from './starbattle.ts'
import { generateShikaku, type ShikakuPuzzle } from './shikaku.ts'
import { generateNoGuess, type Topology } from './mines.ts'

export type GenRequest =
  | { id?: number; kind: 'star'; n: number; k: number }
  | { id?: number; kind: 'shikaku'; w: number; h: number; maxArea: number }
  | { id?: number; kind: 'mines'; topo: Topology; w: number; h: number; count: number; first: number }

export type GenResponse =
  | { id: number; kind: 'star'; puzzle: StarPuzzle }
  | { id: number; kind: 'shikaku'; puzzle: ShikakuPuzzle }
  | { id: number; kind: 'mines'; mines: number[] | null }
  | { id: number; kind: 'error'; error: string }

const ctx = self as unknown as Worker

// Sinh đề (kèm kiểm tra nghiệm duy nhất) có thể mất tới vài giây — chạy ở đây để giao diện không bị đứng.
ctx.onmessage = (ev: MessageEvent<GenRequest & { id: number }>) => {
  const req = ev.data
  try {
    if (req.kind === 'star') {
      ctx.postMessage({ id: req.id, kind: 'star', puzzle: generateStarBattle(req.n, req.k) } satisfies GenResponse)
    } else if (req.kind === 'shikaku') {
      ctx.postMessage({ id: req.id, kind: 'shikaku', puzzle: generateShikaku(req.w, req.h, req.maxArea) } satisfies GenResponse)
    } else {
      const m = generateNoGuess(req.topo, req.w, req.h, req.count, req.first)
      const mines = m ? [...m.keys()].filter((i) => m[i]) : null
      ctx.postMessage({ id: req.id, kind: 'mines', mines } satisfies GenResponse)
    }
  } catch (e) {
    ctx.postMessage({ id: req.id, kind: 'error', error: e instanceof Error ? e.message : String(e) } satisfies GenResponse)
  }
}
