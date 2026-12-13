/**
 * Rắn và thang — bàn 100 ô, bộ sinh bàn ngẫu nhiên có kiểm tra cân bằng, không phụ thuộc React.
 */

export const GOAL = 100

export interface SnlBoard {
  /** [đuôi/chân, đầu/ngọn] — thang đi lên từ ô thấp tới ô cao */
  ladders: [number, number][]
  /** [đầu, đuôi] — rắn kéo từ ô cao xuống ô thấp */
  snakes: [number, number][]
}

/** 'any' = tới hoặc vượt 100 là thắng; 'exact' = phải đúng số, dư thì đứng yên; 'bounce' = dư thì lùi lại. */
export type FinishRule = 'any' | 'exact' | 'bounce'

/** Bàn mẫu cổ điển (bố cục riêng của trang này). */
export const CLASSIC: SnlBoard = {
  ladders: [
    [4, 25],
    [13, 46],
    [33, 49],
    [42, 63],
    [50, 69],
    [62, 81],
    [74, 92],
  ],
  snakes: [
    [27, 5],
    [40, 3],
    [43, 18],
    [54, 31],
    [66, 45],
    [76, 58],
    [89, 53],
    [99, 41],
  ],
}

export function jumpMap(b: SnlBoard): Map<number, number> {
  const m = new Map<number, number>()
  for (const [a, c] of b.ladders) m.set(a, c)
  for (const [a, c] of b.snakes) m.set(a, c)
  return m
}

/** Ô đến sau khi đổ `d` từ `pos` (trước khi đi thang / rắn). */
export function stepTarget(pos: number, d: number, rule: FinishRule): number {
  const raw = pos + d
  if (raw <= GOAL) return raw
  if (rule === 'any') return GOAL
  if (rule === 'exact') return pos
  return GOAL - (raw - GOAL)
}

/** Đường đi từng ô (để hoạt hình), kể cả bật lùi. */
export function stepPath(pos: number, d: number, rule: FinishRule): number[] {
  const out: number[] = []
  if (pos + d > GOAL && rule === 'exact') return out
  let p = pos
  let dir = 1
  for (let i = 0; i < d; i++) {
    if (p === GOAL) {
      if (rule === 'any') break
      dir = -1
    }
    p += dir
    out.push(p)
  }
  return out
}

export const rowOf = (n: number) => Math.floor((n - 1) / 10)

/** Số lượt đổ trung bình để một người đi từ ô 0 tới 100 (giải chuỗi Markov). */
export function expectedRolls(b: SnlBoard, rule: FinishRule): number {
  const jm = jumpMap(b)
  const e = new Float64Array(GOAL + 1)
  for (let iter = 0; iter < 5000; iter++) {
    let delta = 0
    for (let s = GOAL - 1; s >= 0; s--) {
      if (jm.has(s) && s !== 0) continue
      let sum = 0
      let self = 0
      for (let d = 1; d <= 6; d++) {
        let to = stepTarget(s, d, rule)
        to = jm.get(to) ?? to
        if (to === s) self++
        else sum += e[to]
      }
      // E = 1 + (Σ E[next] + self·E)/6  ⇒  E = (6 + Σ) / (6 − self)
      const v = (6 + sum) / (6 - self)
      delta = Math.max(delta, Math.abs(v - e[s]))
      e[s] = v
    }
    // ô có rắn / thang: giá trị bằng ô đích
    for (const [from, to] of jm) e[from] = e[to]
    if (delta < 1e-9) break
  }
  return e[0]
}

/** Kiểm tra bàn hợp lệ: đầu mút khác nhau, không ở ô 1 / 100, thang đi lên, rắn đi xuống, khác hàng. */
export function validBoard(b: SnlBoard): boolean {
  const used = new Set<number>()
  const ok = (n: number) => Number.isInteger(n) && n > 1 && n < GOAL && !used.has(n) && (used.add(n), true)
  for (const [a, c] of b.ladders) if (!(a < c && rowOf(a) !== rowOf(c) && ok(a) && ok(c))) return false
  for (const [a, c] of b.snakes) if (!(a > c && rowOf(a) !== rowOf(c) && ok(a) && ok(c))) return false
  return true
}

export type BoardLevel = 'easy' | 'medium' | 'hard'

const LEVEL: Record<BoardLevel, { ladders: [number, number]; snakes: [number, number]; range: [number, number] }> = {
  easy: { ladders: [8, 10], snakes: [5, 6], range: [16, 26] },
  medium: { ladders: [7, 8], snakes: [7, 8], range: [26, 40] },
  hard: { ladders: [5, 6], snakes: [9, 11], range: [40, 62] },
}

export interface Generated {
  board: SnlBoard
  expected: number
}

/**
 * Sinh bàn ngẫu nhiên "công bằng": đúng luật bố trí, rắn / thang dài vừa phải, không có quá 5 ô liền
 * nhau đều là đầu rắn (không né được), và số lượt trung bình rơi vào khoảng của mức khó đã chọn.
 */
export function generateBoard(level: BoardLevel, rule: FinishRule, rand: () => number = Math.random): Generated {
  const cfg = LEVEL[level]
  const ri = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))
  let fallback: Generated | null = null
  for (let attempt = 0; attempt < 400; attempt++) {
    const used = new Set<number>()
    const free = (n: number) => n > 1 && n < GOAL && !used.has(n)
    const board: SnlBoard = { ladders: [], snakes: [] }
    const nL = ri(cfg.ladders[0], cfg.ladders[1])
    const nS = ri(cfg.snakes[0], cfg.snakes[1])
    let guard = 0
    while (board.ladders.length < nL && guard++ < 2000) {
      const a = ri(2, 80)
      const len = ri(10, Math.min(45, 99 - a))
      const c = a + len
      if (c >= GOAL || !free(a) || !free(c) || rowOf(a) === rowOf(c)) continue
      used.add(a).add(c)
      board.ladders.push([a, c])
    }
    guard = 0
    while (board.snakes.length < nS && guard++ < 2000) {
      const a = ri(18, 99)
      const len = ri(10, Math.min(50, a - 2))
      const c = a - len
      if (c < 2 || !free(a) || !free(c) || rowOf(a) === rowOf(c)) continue
      used.add(a).add(c)
      board.snakes.push([a, c])
    }
    if (board.ladders.length < nL || board.snakes.length < nS || !validBoard(board)) continue
    // không để 6 ô liền đều là đầu rắn
    const heads = new Set(board.snakes.map((s) => s[0]))
    let run = 0
    let bad = false
    for (let n = 2; n < GOAL; n++) {
      run = heads.has(n) ? run + 1 : 0
      if (run >= 6) bad = true
    }
    if (bad) continue
    const expected = expectedRolls(board, rule)
    const g = { board, expected }
    if (expected >= cfg.range[0] && expected <= cfg.range[1]) return g
    if (!fallback || Math.abs(expected - (cfg.range[0] + cfg.range[1]) / 2) < Math.abs(fallback.expected - (cfg.range[0] + cfg.range[1]) / 2))
      fallback = g
  }
  return fallback!
}

/** Toạ độ ô (cột 0…9 từ trái, hàng 0…9 từ trên) theo kiểu rắn bò: ô 1 ở góc dưới trái. */
export function cellXY(n: number): [number, number] {
  if (n <= 0) return [-1, 9]
  const r = rowOf(n)
  const k = (n - 1) % 10
  return [r % 2 === 0 ? k : 9 - k, 9 - r]
}
