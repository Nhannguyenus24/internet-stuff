import { Clock, Timeout, pickNoisy, type Level } from './search.ts'

/**
 * Kalah 6 ô mỗi bên. Mảng 14 phần tử: 0–5 ô của người 0, 6 là kho của người 0;
 * 7–12 ô của người 1, 13 là kho của người 1. Rải hạt ngược chiều kim đồng hồ (tăng chỉ số), bỏ qua kho đối phương.
 */

export interface KalahConfig {
  seeds: 4 | 5 | 6
  /** Hạt cuối rơi vào ô trống của mình thì vẫn được ăn (cất hạt đó vào kho) dù ô đối diện không có hạt */
  emptyCapture: boolean
}

export interface KalahState {
  cfg: KalahConfig
  pits: number[]
  /** 0 hoặc 1; -1 khi ván đã hết */
  turn: 0 | 1 | -1
}

export const DEFAULT_KALAH: KalahConfig = { seeds: 4, emptyCapture: false }

export function sanitizeKalah(c: Partial<KalahConfig> | undefined): KalahConfig {
  return {
    seeds: c?.seeds === 5 || c?.seeds === 6 ? c.seeds : 4,
    emptyCapture: c?.emptyCapture === true,
  }
}

export const STORE = [6, 13] as const

export function pitsOf(player: 0 | 1): number[] {
  return player === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]
}

export function initialKalah(cfg: KalahConfig): KalahState {
  const pits = new Array<number>(14).fill(cfg.seeds)
  pits[6] = 0
  pits[13] = 0
  return { cfg, pits, turn: 0 }
}

export function kalahMoves(s: KalahState): number[] {
  if (s.turn < 0) return []
  return pitsOf(s.turn as 0 | 1).filter((i) => s.pits[i] > 0)
}

export interface SowResult {
  state: KalahState
  /** Các ô lần lượt nhận một hạt khi rải */
  path: number[]
  /** Ô của mình (hạt cuối) và ô đối diện bị ăn, nếu có */
  capture: { pit: number; opposite: number; amount: number } | null
  extraTurn: boolean
  /** Khi ván hết: số hạt còn lại được dồn về kho mỗi bên */
  sweep: [number, number] | null
}

function sideEmpty(pits: ArrayLike<number>, player: number): boolean {
  const base = player === 0 ? 0 : 7
  for (let i = base; i < base + 6; i++) if (pits[i]) return false
  return true
}

/** Thực hiện nước đi trên mảng `pits` (sửa tại chỗ); trả về bên đi tiếp (-1 = hết ván). */
function sowInPlace(pits: number[] | Int16Array, player: number, pit: number, emptyCapture: boolean, path?: number[], info?: Partial<SowResult>): number {
  let seeds = pits[pit]
  pits[pit] = 0
  const skip = player === 0 ? 13 : 6
  const store = player === 0 ? 6 : 13
  let i = pit
  while (seeds > 0) {
    i = (i + 1) % 14
    if (i === skip) continue
    pits[i]++
    seeds--
    path?.push(i)
  }
  const own = player === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12
  if (own && pits[i] === 1) {
    const opp = 12 - i
    if (pits[opp] > 0 || emptyCapture) {
      const amount = pits[opp] + 1
      pits[store] += amount
      pits[i] = 0
      pits[opp] = 0
      if (info) info.capture = { pit: i, opposite: opp, amount }
    }
  }
  let next = i === store ? player : 1 - player
  if (info) info.extraTurn = i === store
  if (sideEmpty(pits, 0) || sideEmpty(pits, 1)) {
    const sweep: [number, number] = [0, 0]
    for (const p of [0, 1]) {
      const base = p === 0 ? 0 : 7
      for (let k = base; k < base + 6; k++) {
        sweep[p] += pits[k]
        pits[STORE[p]] += pits[k]
        pits[k] = 0
      }
    }
    if (info) info.sweep = sweep
    next = -1
  }
  return next
}

export function sowKalah(s: KalahState, pit: number): SowResult | null {
  if (!kalahMoves(s).includes(pit)) return null
  const pits = s.pits.slice()
  const path: number[] = []
  const info: Partial<SowResult> = { capture: null, sweep: null, extraTurn: false }
  const next = sowInPlace(pits, s.turn, pit, s.cfg.emptyCapture, path, info)
  return {
    state: { cfg: s.cfg, pits, turn: next as 0 | 1 | -1 },
    path,
    capture: info.capture ?? null,
    extraTurn: next >= 0 && !!info.extraTurn,
    sweep: info.sweep ?? null,
  }
}

export function applyKalah(s: KalahState, pit: number): KalahState {
  return sowKalah(s, pit)?.state ?? s
}

/** 0, 1 hoặc -1 (hoà) — chỉ có nghĩa khi ván đã hết. */
export function kalahWinner(s: KalahState): 0 | 1 | -1 {
  const [a, b] = [s.pits[6], s.pits[13]]
  return a === b ? -1 : a > b ? 0 : 1
}

// ---------------------------------------------------------------- AI

const WIN = 10000

function search(pits: Int16Array, player: number, depth: number, alpha: number, beta: number, cfg: KalahConfig, clock: Clock | null): number {
  clock?.tick()
  const opp = 1 - player
  const store = player === 0 ? 6 : 13
  const ostore = player === 0 ? 13 : 6
  if (depth <= 0) {
    // Hạt trong kho là điểm chắc; hạt còn trên bàn bên mình tính một phần nhỏ.
    let side = 0
    for (let k = 0; k < 6; k++) side += pits[player === 0 ? k : k + 7] - pits[player === 0 ? k + 7 : k]
    return (pits[store] - pits[ostore]) * 4 + side
  }
  let best = -Infinity
  const base = player === 0 ? 0 : 7
  // Ưu tiên nước được đi thêm lượt (hạt cuối rơi đúng kho) rồi đến ô gần kho.
  const order: number[] = []
  for (let k = 5; k >= 0; k--) {
    const i = base + k
    if (!pits[i]) continue
    if (pits[i] === 6 - k) order.unshift(i)
    else order.push(i)
  }
  for (const m of order) {
    const child = pits.slice()
    const next = sowInPlace(child, player, m, cfg.emptyCapture)
    let v: number
    if (next < 0) {
      const d = child[store] - child[ostore]
      v = d === 0 ? 0 : (d > 0 ? WIN : -WIN) + d
    } else if (next === player) v = search(child, player, depth - 1, alpha, beta, cfg, clock)
    else v = -search(child, opp, depth - 1, -beta, -alpha, cfg, clock)
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  return best
}

function scoreMoves(s: KalahState, moves: number[], depth: number, clock: Clock | null): { move: number; score: number }[] {
  const pits = Int16Array.from(s.pits)
  const player = s.turn
  const store = player === 0 ? 6 : 13
  const ostore = player === 0 ? 13 : 6
  return moves.map((m) => {
    const child = pits.slice()
    const next = sowInPlace(child, player, m, s.cfg.emptyCapture)
    let v: number
    if (next < 0) {
      const d = child[store] - child[ostore]
      v = d === 0 ? 0 : (d > 0 ? WIN : -WIN) + d
    } else if (next === player) v = search(child, player, depth - 1, -Infinity, Infinity, s.cfg, clock)
    else v = -search(child, 1 - player, depth - 1, -Infinity, Infinity, s.cfg, clock)
    return { move: m, score: v }
  })
}

export function kalahAi(s: KalahState, level: Level): number {
  const moves = kalahMoves(s)
  if (!moves.length) return -1
  if (moves.length === 1) return moves[0]
  if (level === 'easy') return pickNoisy(scoreMoves(s, moves, 1, null), 10)
  if (level === 'medium') return pickNoisy(scoreMoves(s, moves, 5, null), 2)
  const clock = new Clock(1200)
  let best = moves[0]
  for (let depth = 2; depth <= 40; depth++) {
    try {
      const scored = scoreMoves(s, moves, depth, clock)
      scored.sort((a, b) => b.score - a.score)
      best = scored[0].move
      if (Math.abs(scored[0].score) >= WIN - 100) break
    } catch (e) {
      if (!(e instanceof Timeout)) throw e
      break
    }
    if (clock.expired()) break
  }
  return best
}
