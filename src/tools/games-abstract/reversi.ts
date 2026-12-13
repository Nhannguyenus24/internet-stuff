import { Clock, Timeout, pickNoisy, type Level } from './search.ts'

/** Cờ lật (Reversi): 1 = quân đen (đi trước), 2 = quân trắng. */

export type Opening = 'standard' | 'free'

export interface ReversiConfig {
  size: 6 | 8 | 10
  /** standard: 4 quân giữa bàn xếp chéo sẵn; free: hai bên lần lượt tự đặt 4 quân đầu vào 4 ô giữa */
  opening: Opening
  /** Lật ngược: ai ít quân hơn khi hết ván thì thắng */
  anti: boolean
}

export interface ReversiState {
  cfg: ReversiConfig
  board: number[]
  /** Bên đi tiếp; 0 khi ván đã kết thúc */
  turn: 0 | 1 | 2
  /** Bên vừa phải bỏ lượt vì hết nước (để giao diện thông báo); 0 nếu không */
  passed: 0 | 1 | 2
  last: number
}

export const DEFAULT_REVERSI: ReversiConfig = { size: 8, opening: 'standard', anti: false }

export function sanitizeReversi(c: Partial<ReversiConfig> | undefined): ReversiConfig {
  return {
    size: c?.size === 6 || c?.size === 10 ? c.size : 8,
    opening: c?.opening === 'free' ? 'free' : 'standard',
    anti: c?.anti === true,
  }
}

const DIRS: [number, number][] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]

interface Geometry {
  n: number
  /** rays[i] = các tia (dãy ô) đi ra từ ô i theo 8 hướng, bỏ tia rỗng */
  rays: number[][][]
  center: number[]
  weights: number[]
}

const geoCache = new Map<number, Geometry>()

export function geometry(n: number): Geometry {
  let g = geoCache.get(n)
  if (g) return g
  const rays: number[][][] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const list: number[][] = []
      for (const [dr, dc] of DIRS) {
        const ray: number[] = []
        for (let rr = r + dr, cc = c + dc; rr >= 0 && rr < n && cc >= 0 && cc < n; rr += dr, cc += dc) ray.push(rr * n + cc)
        if (ray.length >= 2) list.push(ray)
      }
      rays.push(list)
    }
  }
  const h = n / 2
  const center = [(h - 1) * n + h - 1, (h - 1) * n + h, h * n + h - 1, h * n + h]
  g = { n, rays, center, weights: positionWeights(n) }
  geoCache.set(n, g)
  return g
}

/** Trọng số vị trí: góc rất quý, ô sát góc (X, C) nguy hiểm, cạnh khá, giữa trung tính. */
function positionWeights(n: number): number[] {
  const w: number[] = []
  const edge = (v: number) => v === 0 || v === n - 1
  const near = (v: number) => v === 1 || v === n - 2
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let v = 1
      if (edge(r) && edge(c)) v = 120
      else if (near(r) && near(c)) v = -45
      else if ((edge(r) && near(c)) || (near(r) && edge(c))) v = -20
      else if (edge(r) || edge(c)) v = 12
      else if (near(r) || near(c)) v = -3
      w.push(v)
    }
  }
  return w
}

export function initialReversi(cfg: ReversiConfig): ReversiState {
  const n = cfg.size
  const board = new Array<number>(n * n).fill(0)
  if (cfg.opening === 'standard') {
    const [a, b, c, d] = geometry(n).center
    board[a] = 2
    board[d] = 2
    board[b] = 1
    board[c] = 1
  }
  return { cfg, board, turn: 1, passed: 0, last: -1 }
}

function centerOpen(board: ArrayLike<number>, g: Geometry): boolean {
  return g.center.some((i) => board[i] === 0)
}

/** Danh sách ô bị lật nếu `p` đặt quân vào ô `i` (rỗng nếu không hợp lệ). */
export function flipsAt(board: ArrayLike<number>, g: Geometry, i: number, p: number): number[] {
  if (board[i] !== 0) return []
  const o = 3 - p
  const out: number[] = []
  for (const ray of g.rays[i]) {
    if (board[ray[0]] !== o) continue
    let k = 1
    while (k < ray.length && board[ray[k]] === o) k++
    if (k < ray.length && board[ray[k]] === p) for (let j = 0; j < k; j++) out.push(ray[j])
  }
  return out
}

function hasFlip(board: ArrayLike<number>, g: Geometry, i: number, p: number): boolean {
  const o = 3 - p
  for (const ray of g.rays[i]) {
    if (board[ray[0]] !== o) continue
    let k = 1
    while (k < ray.length && board[ray[k]] === o) k++
    if (k < ray.length && board[ray[k]] === p) return true
  }
  return false
}

export function legalMoves(board: ArrayLike<number>, g: Geometry, p: number, free: boolean): number[] {
  if (free && centerOpen(board, g)) return g.center.filter((i) => board[i] === 0)
  const out: number[] = []
  for (let i = 0; i < board.length; i++) if (board[i] === 0 && hasFlip(board, g, i, p)) out.push(i)
  return out
}

export function reversiMoves(s: ReversiState): number[] {
  if (!s.turn) return []
  return legalMoves(s.board, geometry(s.cfg.size), s.turn, s.cfg.opening === 'free')
}

export function applyReversi(s: ReversiState, move: number): ReversiState {
  const g = geometry(s.cfg.size)
  const free = s.cfg.opening === 'free'
  const p = s.turn
  if (!p) return s
  const legal = legalMoves(s.board, g, p, free)
  if (!legal.includes(move)) return s
  const board = s.board.slice()
  const opening = free && centerOpen(board, g)
  board[move] = p
  if (!opening) for (const f of flipsAt(s.board, g, move, p)) board[f] = p
  const o = (3 - p) as 1 | 2
  if (legalMoves(board, g, o, free).length) return { cfg: s.cfg, board, turn: o, passed: 0, last: move }
  if (legalMoves(board, g, p, free).length) return { cfg: s.cfg, board, turn: p, passed: o, last: move }
  return { cfg: s.cfg, board, turn: 0, passed: 0, last: move }
}

export function countDiscs(board: ArrayLike<number>): [number, number] {
  let b = 0
  let w = 0
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 1) b++
    else if (board[i] === 2) w++
  }
  return [b, w]
}

/** Người thắng khi ván đã hết: 1, 2 hoặc 0 (hoà). */
export function reversiWinner(s: ReversiState): 0 | 1 | 2 {
  const [b, w] = countDiscs(s.board)
  if (b === w) return 0
  const blackMore = b > w
  return blackMore !== s.cfg.anti ? 1 : 2
}

// ---------------------------------------------------------------- AI

const WIN = 100000

interface Ctx {
  g: Geometry
  free: boolean
  anti: boolean
  clock: Clock | null
  board: Int8Array
}

function evaluate(ctx: Ctx, p: number): number {
  const { board, g, free, anti } = ctx
  const o = 3 - p
  let pos = 0
  let mine = 0
  let theirs = 0
  for (let i = 0; i < board.length; i++) {
    const v = board[i]
    if (v === p) {
      pos += g.weights[i]
      mine++
    } else if (v === o) {
      pos -= g.weights[i]
      theirs++
    }
  }
  const mp = legalMoves(board, g, p, free).length
  const mo = legalMoves(board, g, o, free).length
  const mob = mp + mo ? (100 * (mp - mo)) / (mp + mo + 2) : 0
  const filled = (mine + theirs) / board.length
  const disc = mine - theirs
  if (anti) return mob * 1.2 - pos * 0.7 - disc * (1 + 4 * filled)
  return mob + pos + disc * (filled > 0.8 ? 6 * filled : 0)
}

function terminalScore(ctx: Ctx, p: number): number {
  let mine = 0
  let theirs = 0
  for (let i = 0; i < ctx.board.length; i++) {
    if (ctx.board[i] === p) mine++
    else if (ctx.board[i] !== 0) theirs++
  }
  const d = ctx.anti ? theirs - mine : mine - theirs
  return d === 0 ? 0 : (d > 0 ? WIN : -WIN) + d
}

function ordered(ctx: Ctx, moves: number[]): number[] {
  const w = ctx.g.weights
  return ctx.anti ? moves.sort((a, b) => w[a] - w[b]) : moves.sort((a, b) => w[b] - w[a])
}

function negamax(ctx: Ctx, p: number, depth: number, alpha: number, beta: number, passed: boolean): number {
  ctx.clock?.tick()
  const { board, g, free } = ctx
  const moves = legalMoves(board, g, p, free)
  if (!moves.length) {
    if (passed) return terminalScore(ctx, p)
    return -negamax(ctx, 3 - p, depth, -beta, -alpha, true)
  }
  if (depth <= 0) return evaluate(ctx, p)
  const opening = free && centerOpen(board, g)
  let best = -Infinity
  for (const m of ordered(ctx, moves)) {
    const flips = opening ? [] : flipsAt(board, g, m, p)
    board[m] = p
    for (const f of flips) board[f] = p
    const v = -negamax(ctx, 3 - p, depth - 1, -beta, -alpha, false)
    board[m] = 0
    for (const f of flips) board[f] = 3 - p
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  return best
}

function rootScores(ctx: Ctx, p: number, moves: number[], depth: number): { move: number; score: number }[] {
  const { board, g, free } = ctx
  const opening = free && centerOpen(board, g)
  const out: { move: number; score: number }[] = []
  let alpha = -Infinity
  for (const m of moves) {
    const flips = opening ? [] : flipsAt(board, g, m, p)
    board[m] = p
    for (const f of flips) board[f] = p
    // Cửa sổ hẹp dần từ nước tốt nhất đã biết; nước đầu tìm đầy đủ.
    const v = -negamax(ctx, 3 - p, depth - 1, -Infinity, -alpha + 1, false)
    board[m] = 0
    for (const f of flips) board[f] = 3 - p
    out.push({ move: m, score: v })
    if (v > alpha) alpha = v
  }
  return out
}

export function reversiAi(s: ReversiState, level: Level): number {
  const p = s.turn
  const moves = reversiMoves(s)
  if (!p || !moves.length) return -1
  if (moves.length === 1) return moves[0]
  const ctx: Ctx = {
    g: geometry(s.cfg.size),
    free: s.cfg.opening === 'free',
    anti: s.cfg.anti,
    clock: null,
    board: Int8Array.from(s.board),
  }
  if (level === 'easy') {
    const scored = rootScores(ctx, p, ordered(ctx, moves.slice()), 1)
    return pickNoisy(scored, 60)
  }
  if (level === 'medium') {
    const scored = rootScores(ctx, p, ordered(ctx, moves.slice()), s.cfg.size === 10 ? 2 : 3)
    return pickNoisy(scored, 8)
  }
  // Khó: sâu dần trong giới hạn thời gian; nước tốt nhất của vòng trước được xét đầu tiên.
  ctx.clock = new Clock(1500)
  let order = ordered(ctx, moves.slice())
  let best = order[0]
  const empties = s.board.filter((v) => v === 0).length
  for (let depth = 2; depth <= empties; depth++) {
    try {
      const scored = rootScores(ctx, p, order, depth)
      scored.sort((a, b) => b.score - a.score)
      best = scored[0].move
      order = scored.map((x) => x.move)
      if (Math.abs(scored[0].score) >= WIN - 200) break
    } catch (e) {
      if (!(e instanceof Timeout)) throw e
      ctx.board = Int8Array.from(s.board)
      break
    }
    if (ctx.clock.expired()) break
  }
  return best
}
