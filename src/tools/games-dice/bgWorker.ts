/// <reference lib="webworker" />
// Máy chơi Backgammon chạy trong Web Worker để giao diện không bị đứng khi tìm nước.
import { chooseTurn, type Board, type Level, type Side } from './backgammon.ts'

export interface BgAiRequest {
  id: number
  board: Board
  side: Side
  dice: [number, number]
  level: Level
}

self.onmessage = (e: MessageEvent<BgAiRequest>) => {
  const { id, board, side, dice, level } = e.data
  const moves = chooseTurn(board, side, dice[0], dice[1], level)
  self.postMessage({ id, moves })
}
