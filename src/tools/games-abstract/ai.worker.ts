import { caroAi, type CaroState } from './caro.ts'
import { domAi, type DomState } from './domineering.ts'
import { kalahAi, type KalahState } from './kalah.ts'
import { reversiAi, type ReversiState } from './reversi.ts'
import type { Level } from './search.ts'

export type AiRequest =
  | { id: number; game: 'reversi'; state: ReversiState; level: Level }
  | { id: number; game: 'kalah'; state: KalahState; level: Level }
  | { id: number; game: 'domineering'; state: DomState; level: Level }
  | { id: number; game: 'caro'; state: CaroState; level: Level }

export type AiResponse = { id: number; move: number } | { id: number; error: string }

const ctx = self as unknown as Worker

// Tìm nước đi có thể mất tới ~2 giây — chạy ở đây để bàn cờ không bị đứng.
ctx.onmessage = (ev: MessageEvent<AiRequest>) => {
  const req = ev.data
  try {
    let move: number
    switch (req.game) {
      case 'reversi':
        move = reversiAi(req.state, req.level)
        break
      case 'kalah':
        move = kalahAi(req.state, req.level)
        break
      case 'domineering':
        move = domAi(req.state, req.level)
        break
      case 'caro':
        move = caroAi(req.state, req.level)
        break
    }
    ctx.postMessage({ id: req.id, move } satisfies AiResponse)
  } catch (e) {
    ctx.postMessage({ id: req.id, error: e instanceof Error ? e.message : String(e) } satisfies AiResponse)
  }
}
