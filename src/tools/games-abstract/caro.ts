import { Clock, Timeout, pickNoisy, type Level } from './search.ts'

/**
 * Caro (gomoku) có tuỳ chọn bắt quân. 1 = X (đi trước), 2 = O.
 * Luật thắng:
 *  - free: 5 quân liền trở lên
 *  - exact: đúng 5 quân (6 quân trở lên không tính)
 *  - vn: 5 quân liền trở lên nhưng không bị quân đối phương chặn cả hai đầu
 * Bắt quân (tuỳ chọn): đặt quân kẹp đúng 2 quân đối phương nằm liền nhau giữa hai quân mình (theo 8 hướng)
 * thì nhấc 2 quân đó ra; bắt đủ 5 cặp là thắng. Tự đặt quân vào thế bị kẹp thì không bị bắt.
 */

export type CaroRule = 'free' | 'exact' | 'vn'

export interface CaroConfig {
  size: 15 | 19
  rule: CaroRule
  capture: boolean
}

export interface CaroState {
  cfg: CaroConfig
  board: number[]
  /** Bên đi tiếp; 0 khi đã hết ván */
  turn: 0 | 1 | 2
  /** Số cặp đã bắt của X và O */
  caps: [number, number]
  last: number
  /** Các ô vừa bị bắt ở nước trước (để tô hiệu ứng) */
  captured: number[]
  winner: 0 | 1 | 2
  /** Hàng 5 thắng (nếu thắng bằng hàng) */
  line: number[]
}

export const DEFAULT_CARO: CaroConfig = { size: 15, rule: 'free', capture: true }

export function sanitizeCaro(c: Partial<CaroConfig> | undefined): CaroConfig {
  return {
    size: c?.size === 19 ? 19 : 15,
    rule: c?.rule === 'exact' || c?.rule === 'vn' ? c.rule : 'free',
    capture: c?.capture !== false,
  }
}

export const WIN_CAPTURES = 5

export function initialCaro(cfg: CaroConfig): CaroState {
  return {
    cfg,
    board: new Array<number>(cfg.size * cfg.size).fill(0),
    turn: 1,
    caps: [0, 0],
    last: -1,
    captured: [],
    winner: 0,
    line: [],
  }
}

const DIR4: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]]
const DIR8: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]]

/** Hàng thắng đi qua ô `i` (quân `p` đã đặt sẵn ở `i`) theo luật `rule`; mảng rỗng nếu không thắng. */
export function winLine(board: ArrayLike<number>, n: number, i: number, p: number, rule: CaroRule): number[] {
  const r0 = Math.floor(i / n)
  const c0 = i % n
  const o = 3 - p
  for (const [dr, dc] of DIR4) {
    let a = 0
    while (true) {
      const r = r0 - (a + 1) * dr
      const c = c0 - (a + 1) * dc
      if (r < 0 || r >= n || c < 0 || c >= n || board[r * n + c] !== p) break
      a++
    }
    let b = 0
    while (true) {
      const r = r0 + (b + 1) * dr
      const c = c0 + (b + 1) * dc
      if (r < 0 || r >= n || c < 0 || c >= n || board[r * n + c] !== p) break
      b++
    }
    const len = a + b + 1
    if (len < 5) continue
    if (rule === 'exact' && len !== 5) continue
    if (rule === 'vn') {
      const rs = r0 - (a + 1) * dr
      const cs = c0 - (a + 1) * dc
      const re = r0 + (b + 1) * dr
      const ce = c0 + (b + 1) * dc
      const blockedStart = rs >= 0 && rs < n && cs >= 0 && cs < n && board[rs * n + cs] === o
      const blockedEnd = re >= 0 && re < n && ce >= 0 && ce < n && board[re * n + ce] === o
      if (blockedStart && blockedEnd) continue
    }
    const line: number[] = []
    for (let k = -a; k <= b; k++) line.push((r0 + k * dr) * n + (c0 + k * dc))
    return line
  }
  return []
}

/** Các ô quân đối phương bị bắt nếu `p` đặt vào ô `i`. */
export function capturesAt(board: ArrayLike<number>, n: number, i: number, p: number): number[] {
  const r0 = Math.floor(i / n)
  const c0 = i % n
  const o = 3 - p
  const out: number[] = []
  for (const [dr, dc] of DIR8) {
    const r3 = r0 + 3 * dr
    const c3 = c0 + 3 * dc
    if (r3 < 0 || r3 >= n || c3 < 0 || c3 >= n) continue
    const a = (r0 + dr) * n + c0 + dc
    const b = (r0 + 2 * dr) * n + c0 + 2 * dc
    if (board[a] === o && board[b] === o && board[r3 * n + c3] === p) out.push(a, b)
  }
  return out
}

export function applyCaro(s: CaroState, i: number): CaroState {
  const p = s.turn
  if (!p || s.board[i] !== 0) return s
  const n = s.cfg.size
  const board = s.board.slice()
  board[i] = p
  const captured = s.cfg.capture ? capturesAt(board, n, i, p) : []
  for (const x of captured) board[x] = 0
  const caps: [number, number] = [s.caps[0], s.caps[1]]
  caps[p - 1] += captured.length / 2
  const line = winLine(board, n, i, p, s.cfg.rule)
  let winner: 0 | 1 | 2 = 0
  if (line.length || (s.cfg.capture && caps[p - 1] >= WIN_CAPTURES)) winner = p
  const full = !board.includes(0)
  return {
    cfg: s.cfg,
    board,
    turn: winner || full ? 0 : ((3 - p) as 1 | 2),
    caps,
    last: i,
    captured,
    winner,
    line,
  }
}

// ---------------------------------------------------------------- AI

const WIN = 1_000_000
const MATE = WIN - 1000

interface Ctx {
  n: number
  board: Int8Array
  /** Số quân trong phạm vi 2 ô quanh mỗi ô — ô trống có near > 0 là ứng viên */
  near: Int16Array
  neigh: Int32Array[]
  lines: Int32Array[]
  rule: CaroRule
  capture: boolean
  caps: [number, number, number]
  clock: Clock | null
}

const linesCache = new Map<number, { lines: Int32Array[]; neigh: Int32Array[] }>()

function geometry(n: number) {
  let g = linesCache.get(n)
  if (g) return g
  const lines: Int32Array[] = []
  const inb = (r: number, c: number) => r >= 0 && r < n && c >= 0 && c < n
  for (const [dr, dc] of DIR4) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        // chỉ bắt đầu một đường ở ô mà ô liền trước (theo hướng) nằm ngoài bàn
        if (inb(r - dr, c - dc)) continue
        const cells: number[] = []
        for (let rr = r, cc = c; inb(rr, cc); rr += dr, cc += dc) cells.push(rr * n + cc)
        if (cells.length >= 5) lines.push(Int32Array.from(cells))
      }
    }
  }
  const neigh: Int32Array[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const list: number[] = []
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        if ((dr || dc) && inb(r + dr, c + dc)) list.push((r + dr) * n + c + dc)
      }
      neigh.push(Int32Array.from(list))
    }
  }
  g = { lines, neigh }
  linesCache.set(n, g)
  return g
}

function makeCtx(s: CaroState): Ctx {
  const n = s.cfg.size
  const g = geometry(n)
  const ctx: Ctx = {
    n,
    board: Int8Array.from(s.board),
    near: new Int16Array(n * n),
    neigh: g.neigh,
    lines: g.lines,
    rule: s.cfg.rule,
    capture: s.cfg.capture,
    caps: [0, s.caps[0], s.caps[1]],
    clock: null,
  }
  for (let i = 0; i < n * n; i++) if (ctx.board[i]) for (const j of g.neigh[i]) ctx.near[j]++
  return ctx
}

interface Undo {
  i: number
  p: number
  captured: number[]
}

function make(ctx: Ctx, i: number, p: number): Undo {
  const { board, near, neigh } = ctx
  board[i] = p
  for (const j of neigh[i]) near[j]++
  const captured = ctx.capture ? capturesAt(board, ctx.n, i, p) : []
  for (const x of captured) {
    board[x] = 0
    for (const j of neigh[x]) near[j]--
  }
  ctx.caps[p] += captured.length / 2
  return { i, p, captured }
}

function unmake(ctx: Ctx, u: Undo) {
  const { board, near, neigh } = ctx
  const o = 3 - u.p
  for (const x of u.captured) {
    board[x] = o
    for (const j of neigh[x]) near[j]++
  }
  ctx.caps[u.p] -= u.captured.length / 2
  board[u.i] = 0
  for (const j of neigh[u.i]) near[j]--
}

/** `p` đặt vào ô trống `i` thì thắng ngay không (bằng hàng hoặc đủ số cặp bắt)? */
function winsAt(ctx: Ctx, i: number, p: number): boolean {
  const { board, n } = ctx
  if (board[i] !== 0) return false
  if (ctx.capture && ctx.caps[p] < WIN_CAPTURES) {
    const caps = capturesAt(board, n, i, p).length / 2
    if (caps && ctx.caps[p] + caps >= WIN_CAPTURES) return true
  }
  board[i] = p
  const win = winLine(board, n, i, p, ctx.rule).length > 0
  board[i] = 0
  return win
}

function candidates(ctx: Ctx): number[] {
  const out: number[] = []
  const { board, near } = ctx
  for (let i = 0; i < board.length; i++) if (board[i] === 0 && near[i] > 0) out.push(i)
  return out
}

/** Các ô mà `p` đặt vào là thắng ngay, chỉ xét quanh ô `around` (hoặc toàn bàn nếu around < 0). */
function winningCells(ctx: Ctx, p: number, around: number): number[] {
  const out: number[] = []
  const { n } = ctx
  if (around < 0) {
    for (const i of candidates(ctx)) if (winsAt(ctx, i, p)) out.push(i)
    return out
  }
  const r0 = Math.floor(around / n)
  const c0 = around % n
  for (const [dr, dc] of DIR4) {
    for (let k = -5; k <= 5; k++) {
      if (!k) continue
      const r = r0 + k * dr
      const c = c0 + k * dc
      if (r < 0 || r >= n || c < 0 || c >= n) continue
      const i = r * n + c
      if (ctx.board[i] === 0 && !out.includes(i) && winsAt(ctx, i, p)) out.push(i)
    }
  }
  return out
}

/** Điểm nhanh của việc `p` đặt quân vào ô trống `i` (để sắp thứ tự nước đi). */
function lineScore(ctx: Ctx, i: number, p: number): number {
  const { board, n } = ctx
  const r0 = Math.floor(i / n)
  const c0 = i % n
  const cell = new Int8Array(9)
  let total = 0
  let threats = 0
  for (const [dr, dc] of DIR4) {
    for (let k = -4; k <= 4; k++) {
      const r = r0 + k * dr
      const c = c0 + k * dc
      cell[k + 4] = k === 0 ? p : r < 0 || r >= n || c < 0 || c >= n ? 3 : board[r * n + c] === 0 ? 0 : board[r * n + c] === p ? p : 3
    }
    let five = false
    let k3 = 0
    let k2 = 0
    let gaps = 0 // bit mask các ô trống hoàn thành hàng 5
    for (let s = 0; s < 5; s++) {
      let cnt = 0
      let blocked = false
      let gap = -1
      for (let k = s; k < s + 5; k++) {
        const v = cell[k]
        if (v === 3) {
          blocked = true
          break
        }
        if (v === p) cnt++
        else gap = k
      }
      if (blocked) continue
      if (cnt === 5) five = true
      else if (cnt === 4) gaps |= 1 << gap
      else if (cnt === 3) k3++
      else if (cnt === 2) k2++
    }
    const fours = gaps ? (gaps & (gaps - 1) ? 2 : 1) : 0
    if (five) total += 200000
    else if (fours === 2) {
      total += 40000
      threats += 2
    } else if (fours === 1) {
      total += 3000
      threats++
    } else if (k3 >= 2) {
      total += 2000
      threats++
    } else total += k3 * 250 + k2 * 25
    total += 1
  }
  if (threats >= 2) total += 25000
  return total
}

function moveScore(ctx: Ctx, i: number, p: number): number {
  let s = lineScore(ctx, i, p) + lineScore(ctx, i, 3 - p) * 0.85
  if (ctx.capture) {
    const mine = capturesAt(ctx.board, ctx.n, i, p).length / 2
    const theirs = capturesAt(ctx.board, ctx.n, i, 3 - p).length / 2
    if (mine) s += mine * (2500 + 1500 * ctx.caps[p])
    if (theirs) s += theirs * (2000 + 1500 * ctx.caps[3 - p])
  }
  return s
}

const W = [0, 1, 12, 140, 1600, 100000]
const CAP_VALUE = [0, 300, 800, 1800, 5000, 100000]

/** Đánh giá cả bàn cho bên `p` sắp đi: đếm các cửa sổ 5 ô chỉ có quân một bên. */
function evaluate(ctx: Ctx, p: number): number {
  const { board } = ctx
  let s1 = 0
  let s2 = 0
  for (const line of ctx.lines) {
    let c1 = 0
    let c2 = 0
    for (let k = 0; k < line.length; k++) {
      const v = board[line[k]]
      if (v === 1) c1++
      else if (v === 2) c2++
      if (k >= 5) {
        const u = board[line[k - 5]]
        if (u === 1) c1--
        else if (u === 2) c2--
      }
      if (k >= 4) {
        if (c1 && !c2) s1 += W[c1]
        else if (c2 && !c1) s2 += W[c2]
      }
    }
  }
  let v = p === 1 ? s1 * 1.3 - s2 : s2 * 1.3 - s1
  if (ctx.capture) v += CAP_VALUE[Math.min(5, ctx.caps[p])] - CAP_VALUE[Math.min(5, ctx.caps[3 - p])]
  return v
}

/** Các nước có thể bắt quân của `p`. */
function captureMoves(ctx: Ctx, p: number): number[] {
  if (!ctx.capture) return []
  return candidates(ctx).filter((i) => capturesAt(ctx.board, ctx.n, i, p).length > 0)
}

/** Ứng viên đã sắp xếp; nếu đối phương đang doạ thắng thì chỉ giữ nước chặn (hoặc nước bắt quân). */
function orderedMoves(ctx: Ctx, p: number, limit: number): { moves: number[]; win: number; lost: boolean } {
  const cands = candidates(ctx)
  if (!cands.length) {
    const mid = (ctx.n >> 1) * ctx.n + (ctx.n >> 1)
    return { moves: ctx.board[mid] ? [] : [mid], win: -1, lost: false }
  }
  for (const i of cands) if (winsAt(ctx, i, p)) return { moves: [i], win: i, lost: false }
  const threats = cands.filter((i) => winsAt(ctx, i, 3 - p))
  let pool = cands
  if (threats.length) {
    const caps = captureMoves(ctx, p)
    pool = [...new Set([...threats, ...caps])]
    if (threats.length >= 2 && !caps.length) return { moves: threats.slice(0, 1), win: -1, lost: true }
  }
  const scored = pool.map((i) => ({ i, s: moveScore(ctx, i, p) }))
  scored.sort((a, b) => b.s - a.s)
  return { moves: scored.slice(0, threats.length ? pool.length : limit).map((x) => x.i), win: -1, lost: false }
}

function negamax(ctx: Ctx, p: number, depth: number, ply: number, alpha: number, beta: number): number {
  ctx.clock?.tick()
  if (depth <= 0) return evaluate(ctx, p)
  const { moves, win, lost } = orderedMoves(ctx, p, depth >= 3 ? 10 : 8)
  if (win >= 0) return WIN - ply
  if (lost) return -(WIN - ply - 1)
  if (!moves.length) return 0
  let best = -Infinity
  for (const m of moves) {
    const u = make(ctx, m, p)
    let v: number
    try {
      v = -negamax(ctx, 3 - p, depth - 1, ply + 1, -beta, -alpha)
    } finally {
      unmake(ctx, u)
    }
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  return best
}

/**
 * Tìm chuỗi "tứ liên tục" (VCF): `p` liên tiếp tạo hàng 4 buộc đối phương chặn, cho tới khi thành 5.
 * Trả về nước đầu tiên của chuỗi thắng, hoặc -1.
 */
function vcf(ctx: Ctx, p: number, depth: number): number {
  ctx.clock?.tick()
  const o = 3 - p
  const cands = candidates(ctx)
  for (const i of cands) if (winsAt(ctx, i, p)) return i
  if (depth <= 0) return -1
  // Đối phương đang có nước thắng thì hàng 4 không còn là nước ép.
  for (const i of cands) if (winsAt(ctx, i, o)) return -1
  for (const i of cands) {
    const u = make(ctx, i, p)
    let ok = false
    try {
      const wins = winningCells(ctx, p, i)
      if (wins.length) {
        const replies = [...new Set([...wins, ...captureMoves(ctx, o)])]
        ok = true
        for (const r of replies) {
          if (winsAt(ctx, r, o)) {
            ok = false
            break
          }
          const ur = make(ctx, r, o)
          try {
            if (vcf(ctx, p, depth - 1) < 0) ok = false
          } finally {
            unmake(ctx, ur)
          }
          if (!ok) break
        }
      }
    } finally {
      unmake(ctx, u)
    }
    if (ok) return i
  }
  return -1
}

function safeVcf(ctx: Ctx, p: number, depth: number, ms: number): number {
  const saved = ctx.clock
  ctx.clock = new Clock(ms)
  try {
    return vcf(ctx, p, depth)
  } catch (e) {
    if (e instanceof Timeout) return -1
    throw e
  } finally {
    ctx.clock = saved
  }
}

export function caroAi(s: CaroState, level: Level): number {
  const p = s.turn
  if (!p) return -1
  const ctx = makeCtx(s)
  const o = 3 - p
  const cands = candidates(ctx)
  if (!cands.length) {
    const mid = (ctx.n >> 1) * ctx.n + (ctx.n >> 1)
    if (ctx.board[mid] === 0) return mid
    return ctx.board.indexOf(0)
  }
  // 1. Thắng ngay
  for (const i of cands) if (winsAt(ctx, i, p)) return i
  const scoredAll = cands.map((i) => ({ move: i, score: moveScore(ctx, i, p) })).sort((a, b) => b.score - a.score)
  // 2. Đối phương doạ thắng: phải chặn (mức dễ đôi khi sơ ý)
  const threats = cands.filter((i) => winsAt(ctx, i, o))
  if (level === 'easy') {
    if (threats.length && Math.random() < 0.75) return pickNoisy(threats.map((i) => ({ move: i, score: 0 })), 1)
    return pickNoisy(scoredAll.slice(0, 6), scoredAll[0].score * 0.6 + 50)
  }
  // 3. Có chuỗi tứ liên tục thắng thì đi theo
  if (!threats.length) {
    const win = safeVcf(ctx, p, level === 'hard' ? 14 : 6, level === 'hard' ? 600 : 200)
    if (win >= 0) return win
  }
  let roots = threats.length
    ? [...new Set([...threats, ...captureMoves(ctx, p)])]
    : scoredAll.slice(0, level === 'hard' ? 14 : 10).map((x) => x.move)
  // 4. Mức khó: nếu đối phương đang có chuỗi tứ thắng thì chỉ giữ những nước phá được chuỗi đó
  if (level === 'hard' && !threats.length && safeVcf(ctx, o, 10, 300) >= 0) {
    const until = performance.now() + 700
    const defend: number[] = []
    for (const { move: m } of scoredAll.slice(0, 24)) {
      if (performance.now() > until) break
      const u = make(ctx, m, p)
      try {
        if (safeVcf(ctx, o, 10, 60) < 0) defend.push(m)
      } finally {
        unmake(ctx, u)
      }
    }
    if (defend.length) roots = defend.slice(0, 10)
  }
  if (roots.length === 1) return roots[0]
  const rootSearch = (order: number[], depth: number) => {
    const out: { move: number; score: number }[] = []
    let alpha = -Infinity
    for (const m of order) {
      const u = make(ctx, m, p)
      let v: number
      try {
        v = winLine(ctx.board, ctx.n, m, p, ctx.rule).length || (ctx.capture && ctx.caps[p] >= WIN_CAPTURES)
          ? WIN
          : -negamax(ctx, o, depth - 1, 1, -Infinity, -alpha + 1)
      } finally {
        unmake(ctx, u)
      }
      out.push({ move: m, score: v })
      if (v > alpha) alpha = v
    }
    return out
  }
  if (level === 'medium') {
    const scored = rootSearch(roots, 2)
    scored.sort((a, b) => b.score - a.score)
    return scored[0].move
  }
  ctx.clock = new Clock(1600)
  let best = roots[0]
  let order = roots
  for (let depth = 2; depth <= 8; depth += 1) {
    try {
      const scored = rootSearch(order, depth)
      scored.sort((a, b) => b.score - a.score)
      best = scored[0].move
      order = scored.map((x) => x.move)
      if (scored[0].score > MATE) break
      // Mọi nước đều thua: giữ nước chặn được lâu nhất ở độ sâu trước
      if (scored[0].score < -MATE) break
    } catch (e) {
      if (!(e instanceof Timeout)) throw e
      break
    }
    if (ctx.clock.expired()) break
  }
  return best
}
