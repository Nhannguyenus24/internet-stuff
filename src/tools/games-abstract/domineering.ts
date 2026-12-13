import { Clock, Timeout, pickNoisy, type Level } from './search.ts'

/**
 * Domineering: một bên đặt quân domino dọc (chiếm ô a và ô ngay dưới), bên kia đặt domino ngang
 * (ô a và ô bên phải). Ai đến lượt mà không còn chỗ đặt thì thua.
 * Nước đi được mã hoá bằng chỉ số ô "neo" (ô trên cùng / bên trái của domino).
 */

export type Side = 'v' | 'h'

export interface DomConfig {
  rows: number
  cols: number
  first: Side
}

export interface Piece {
  side: Side
  at: number
}

export interface DomState {
  cfg: DomConfig
  /** 0 = trống, 1 = có quân */
  board: number[]
  pieces: Piece[]
  turn: Side
}

export const DOM_SIZES = [4, 5, 6, 7, 8, 9, 10]
export const DEFAULT_DOM: DomConfig = { rows: 8, cols: 8, first: 'v' }

export function sanitizeDom(c: Partial<DomConfig> | undefined): DomConfig {
  const size = (v: unknown) => (typeof v === 'number' && DOM_SIZES.includes(v) ? v : 8)
  return { rows: size(c?.rows), cols: size(c?.cols), first: c?.first === 'h' ? 'h' : 'v' }
}

export const other = (s: Side): Side => (s === 'v' ? 'h' : 'v')

export function initialDom(cfg: DomConfig): DomState {
  return { cfg, board: new Array<number>(cfg.rows * cfg.cols).fill(0), pieces: [], turn: cfg.first }
}

/** Hai ô mà domino của `side` neo tại `at` chiếm; null nếu tràn ra ngoài bàn. */
export function cellsOf(cfg: DomConfig, side: Side, at: number): [number, number] | null {
  const r = Math.floor(at / cfg.cols)
  const c = at % cfg.cols
  if (side === 'v') return r + 1 < cfg.rows ? [at, at + cfg.cols] : null
  return c + 1 < cfg.cols ? [at, at + 1] : null
}

export function canPlace(cfg: DomConfig, board: ArrayLike<number>, side: Side, at: number): boolean {
  const cells = cellsOf(cfg, side, at)
  return !!cells && board[cells[0]] === 0 && board[cells[1]] === 0
}

function movesFor(cfg: DomConfig, board: ArrayLike<number>, side: Side): number[] {
  const out: number[] = []
  const { rows, cols } = cfg
  if (side === 'v') {
    for (let i = 0; i < (rows - 1) * cols; i++) if (!board[i] && !board[i + cols]) out.push(i)
  } else {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c
      if (!board[i] && !board[i + 1]) out.push(i)
    }
  }
  return out
}

export function domMoves(s: DomState): number[] {
  return movesFor(s.cfg, s.board, s.turn)
}

export function countMoves(s: DomState, side: Side): number {
  return movesFor(s.cfg, s.board, side).length
}

export function applyDom(s: DomState, at: number): DomState {
  const cells = cellsOf(s.cfg, s.turn, at)
  if (!cells || s.board[cells[0]] || s.board[cells[1]]) return s
  const board = s.board.slice()
  board[cells[0]] = 1
  board[cells[1]] = 1
  return { cfg: s.cfg, board, pieces: [...s.pieces, { side: s.turn, at }], turn: other(s.turn) }
}

/** Bên đến lượt hết nước thì bên kia thắng; null nếu ván chưa xong. */
export function domWinner(s: DomState): Side | null {
  return domMoves(s).length ? null : other(s.turn)
}

// ---------------------------------------------------------------- AI

const WIN = 100000

interface Entry {
  depth: number
  value: number
  flag: 0 | 1 | 2 // 0 chính xác, 1 cận dưới, 2 cận trên
  best: number
}

interface Ctx {
  cfg: DomConfig
  board: Uint8Array
  zob: [Uint32Array, Uint32Array]
  h1: number
  h2: number
  tt: Map<number, Entry>
  clock: Clock | null
}

function makeZobrist(n: number): [Uint32Array, Uint32Array] {
  const a = new Uint32Array(n + 1)
  const b = new Uint32Array(n + 1)
  // Bộ sinh cố định để băm ổn định giữa các lần gọi
  let x = 0x9e3779b9
  const next = () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return x >>> 0
  }
  for (let i = 0; i <= n; i++) {
    a[i] = next()
    b[i] = next()
  }
  return [a, b]
}

/**
 * Số nước "an toàn" của `side`: chỗ đặt mà đối phương không thể phá (hai ô bên cạnh theo hướng của đối phương
 * đều đã bị chiếm hoặc nằm ngoài bàn). Đếm theo bước 2 để không tính chồng.
 */
function safeMoves(cfg: DomConfig, b: Uint8Array, side: Side): number {
  const { rows, cols } = cfg
  let n = 0
  const free = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && !b[r * cols + c]
  if (side === 'v') {
    for (let c = 0; c < cols; c++) for (let r = 0; r + 1 < rows; r++) {
      if (!free(r, c) || !free(r + 1, c)) continue
      if (free(r, c - 1) || free(r, c + 1) || free(r + 1, c - 1) || free(r + 1, c + 1)) continue
      n++
      r++
    }
  } else {
    for (let r = 0; r < rows; r++) for (let c = 0; c + 1 < cols; c++) {
      if (!free(r, c) || !free(r, c + 1)) continue
      if (free(r - 1, c) || free(r + 1, c) || free(r - 1, c + 1) || free(r + 1, c + 1)) continue
      n++
      c++
    }
  }
  return n
}

function evaluate(ctx: Ctx, side: Side): number {
  const o = other(side)
  const my = movesFor(ctx.cfg, ctx.board, side).length
  const their = movesFor(ctx.cfg, ctx.board, o).length
  return (my - their) * 10 + (safeMoves(ctx.cfg, ctx.board, side) - safeMoves(ctx.cfg, ctx.board, o)) * 25 + 5
}

/** Thứ tự thử nước: nước phá được nhiều chỗ đặt của đối phương mà ít phá chỗ của mình thì xét trước. */
function orderMoves(ctx: Ctx, side: Side, moves: number[], first: number): number[] {
  const { rows, cols } = ctx.cfg
  const b = ctx.board
  const free = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && !b[r * cols + c]
  const scored = moves.map((m) => {
    const r = Math.floor(m / cols)
    const c = m % cols
    let s = 0
    if (side === 'v') {
      // Chỗ ngang của đối phương bị chặn ở hàng r và r+1
      for (const rr of [r, r + 1]) s += (free(rr, c - 1) ? 1 : 0) + (free(rr, c + 1) ? 1 : 0)
      s -= (free(r - 1, c) ? 1 : 0) + (free(r + 2, c) ? 1 : 0)
    } else {
      for (const cc of [c, c + 1]) s += (free(r - 1, cc) ? 1 : 0) + (free(r + 1, cc) ? 1 : 0)
      s -= (free(r, c - 1) ? 1 : 0) + (free(r, c + 2) ? 1 : 0)
    }
    return { m, s: m === first ? 1000 : s }
  })
  scored.sort((a, b2) => b2.s - a.s)
  return scored.map((x) => x.m)
}

// Điểm thắng/thua mang theo số nước (ply); lưu vào bảng theo dạng tính từ nút hiện tại để dùng lại ở ply khác.
const MATE = WIN - 1000
const toTT = (v: number, ply: number) => (v > MATE ? v + ply : v < -MATE ? v - ply : v)
const fromTT = (v: number, ply: number) => (v > MATE ? v - ply : v < -MATE ? v + ply : v)

function negamax(ctx: Ctx, side: Side, depth: number, ply: number, alpha: number, beta: number): number {
  ctx.clock?.tick()
  const { cfg, board, zob } = ctx
  const moves = movesFor(cfg, board, side)
  if (!moves.length) return -(WIN - ply)
  if (depth <= 0) return evaluate(ctx, side)
  const key = (ctx.h1 ^ (side === 'h' ? zob[0][board.length] : 0)) * 2097152 + ((ctx.h2 >>> 11) & 0x1fffff)
  const e = ctx.tt.get(key)
  const alpha0 = alpha
  let first = -1
  if (e) {
    first = e.best
    if (e.depth >= depth) {
      const v = fromTT(e.value, ply)
      if (e.flag === 0) return v
      if (e.flag === 1 && v > alpha) alpha = v
      else if (e.flag === 2 && v < beta) beta = v
      if (alpha >= beta) return v
    }
  }
  let best = -Infinity
  let bestMove = moves[0]
  const step = side === 'v' ? cfg.cols : 1
  for (const m of orderMoves(ctx, side, moves, first)) {
    const m2 = m + step
    board[m] = 1
    board[m2] = 1
    ctx.h1 ^= zob[0][m] ^ zob[0][m2]
    ctx.h2 ^= zob[1][m] ^ zob[1][m2]
    const v = -negamax(ctx, other(side), depth - 1, ply + 1, -beta, -alpha)
    board[m] = 0
    board[m2] = 0
    ctx.h1 ^= zob[0][m] ^ zob[0][m2]
    ctx.h2 ^= zob[1][m] ^ zob[1][m2]
    if (v > best) {
      best = v
      bestMove = m
    }
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  if (ctx.tt.size < 3_000_000) {
    ctx.tt.set(key, { depth, value: toTT(best, ply), flag: best <= alpha0 ? 2 : best >= beta ? 1 : 0, best: bestMove })
  }
  return best
}

export function domAi(s: DomState, level: Level): number {
  const moves = domMoves(s)
  if (!moves.length) return -1
  if (moves.length === 1) return moves[0]
  const n = s.board.length
  const zob = makeZobrist(n)
  const ctx: Ctx = {
    cfg: s.cfg,
    board: Uint8Array.from(s.board),
    zob,
    h1: 0,
    h2: 0,
    tt: new Map(),
    clock: null,
  }
  for (let i = 0; i < n; i++) if (s.board[i]) {
    ctx.h1 ^= zob[0][i]
    ctx.h2 ^= zob[1][i]
  }
  const side = s.turn
  const step = side === 'v' ? s.cfg.cols : 1
  const rootScores = (order: number[], depth: number) => {
    const out: { move: number; score: number }[] = []
    let alpha = -Infinity
    for (const m of order) {
      ctx.board[m] = 1
      ctx.board[m + step] = 1
      ctx.h1 ^= zob[0][m] ^ zob[0][m + step]
      ctx.h2 ^= zob[1][m] ^ zob[1][m + step]
      let v: number
      try {
        v = -negamax(ctx, other(side), depth - 1, 1, -Infinity, -alpha + 1)
      } finally {
        ctx.board[m] = 0
        ctx.board[m + step] = 0
        ctx.h1 ^= zob[0][m] ^ zob[0][m + step]
        ctx.h2 ^= zob[1][m] ^ zob[1][m + step]
      }
      out.push({ move: m, score: v })
      if (v > alpha) alpha = v
    }
    return out
  }
  const order0 = orderMoves(ctx, side, moves, -1)
  if (level === 'easy') return pickNoisy(rootScores(order0, 1), 30)
  if (level === 'medium') return pickNoisy(rootScores(order0, n > 49 ? 2 : 3), 8)
  ctx.clock = new Clock(1800)
  let order = order0
  let best = order[0]
  for (let depth = 2; depth <= n; depth++) {
    try {
      const scored = rootScores(order, depth)
      scored.sort((a, b) => b.score - a.score)
      best = scored[0].move
      order = scored.map((x) => x.move)
      if (Math.abs(scored[0].score) > MATE) break
    } catch (e) {
      if (!(e instanceof Timeout)) throw e
      // Bàn cờ có thể dở dang giữa chừng (lỗi ném từ sâu bên trong) — không dùng ctx nữa.
      break
    }
    if (ctx.clock.expired()) break
  }
  return best
}
