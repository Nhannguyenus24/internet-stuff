/**
 * Cá ngựa (Ludo) — luật và máy chơi, không phụ thuộc React.
 *
 * Vị trí quân tính theo số bước đã đi của chính màu đó:
 *   -1 = trong chuồng, 0…50 = trên đường vòng (0 = ô xuất phát), 51…55 = đường về đích, 56 = đã về đích.
 * Ô tuyệt đối trên vòng 52 ô = (START[màu] + bước) % 52.
 */

export const TRACK = 52
export const HOME_START = 51
export const FINISH = 56
export const START = [0, 13, 26, 39] as const
/** Ô an toàn: 4 ô xuất phát + 4 ô ngôi sao (cách ô xuất phát 8 ô). */
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])

export interface LudoRules {
  /** true: chỉ ra quân khi đổ 6; false: ra quân khi đổ 1 hoặc 6 */
  needSix: boolean
  /** Đổ 6 được thêm lượt */
  bonusSix: boolean
  /** Đổ ba lần 6 liên tiếp thì mất lượt */
  threeSixes: boolean
  /** Đá quân đối phương về chuồng */
  capture: boolean
  /** Đá được quân thì thêm lượt */
  captureBonus: boolean
  /** Không đá được quân đứng trên ô an toàn */
  safeSquares: boolean
}

export const DEFAULT_RULES: LudoRules = {
  needSix: true,
  bonusSix: true,
  threeSixes: true,
  capture: true,
  captureBonus: true,
  safeSquares: true,
}

/** tokens[màu][quân] */
export type Tokens = number[][]

export const absSquare = (color: number, pos: number) => (START[color] + pos) % TRACK

export const canLeave = (roll: number, rules: LudoRules) => roll === 6 || (!rules.needSix && roll === 1)

export interface LudoMove {
  token: number
  from: number
  to: number
  /** Các quân bị đá: [màu, quân] */
  captures: [number, number][]
}

/** Các nước đi hợp lệ của `color` với số `roll`. `active` = các màu đang chơi. */
export function legalMoves(tokens: Tokens, color: number, roll: number, rules: LudoRules, active: number[]): LudoMove[] {
  const out: LudoMove[] = []
  const seen = new Set<number>()
  tokens[color].forEach((pos, token) => {
    let to: number
    if (pos === -1) {
      if (!canLeave(roll, rules)) return
      to = 0
    } else if (pos === FINISH) return
    else {
      to = pos + roll
      if (to > FINISH) return // phải đổ đúng số để về đích
    }
    // hai quân cùng ô cùng chỗ xuất phát cho cùng một kết quả: chỉ giữ một
    if (seen.has(pos)) return
    seen.add(pos)
    const captures: [number, number][] = []
    if (to <= 50 && rules.capture) {
      const sq = absSquare(color, to)
      if (!(rules.safeSquares && SAFE.has(sq))) {
        for (const c of active) {
          if (c === color) continue
          tokens[c].forEach((p, k) => {
            if (p >= 0 && p <= 50 && absSquare(c, p) === sq) captures.push([c, k])
          })
        }
      }
    }
    out.push({ token, from: pos, to, captures })
  })
  return out
}

export function applyLudoMove(tokens: Tokens, color: number, m: LudoMove): Tokens {
  const nt = tokens.map((a) => a.slice())
  nt[color][m.token] = m.to
  for (const [c, k] of m.captures) nt[c][k] = -1
  return nt
}

export const finishedAll = (tokens: Tokens, color: number) => tokens[color].every((p) => p === FINISH)

/** Số quân đối phương có thể đá trúng ô `sq` ở lượt sau (đứng sau 1…6 ô). */
function threatsAt(tokens: Tokens, color: number, sq: number, active: number[], rules: LudoRules): number {
  if (!rules.capture || (rules.safeSquares && SAFE.has(sq))) return 0
  let n = 0
  for (const c of active) {
    if (c === color) continue
    for (const p of tokens[c]) {
      if (p === -1) {
        // quân trong chuồng ra ngay ô xuất phát của nó
        if (absSquare(c, 0) === sq && !rules.safeSquares) n += 0.5
        continue
      }
      if (p > 50) continue
      const theirSq = absSquare(c, p)
      const dist = (sq - theirSq + TRACK) % TRACK
      // đối thủ chỉ đi trên vòng tới bước 50 của họ
      if (dist >= 1 && dist <= 6 && p + dist <= 50) n++
    }
  }
  return n
}

export type LudoLevel = 'easy' | 'hard'

/** Điểm cho một nước đi (máy chơi): ưu tiên đá quân, về đích, vào đường đích, thoát nguy hiểm, đứng ô an toàn. */
export function scoreMove(tokens: Tokens, color: number, m: LudoMove, rules: LudoRules, active: number[]): number {
  let s = 0
  for (const [c, k] of m.captures) s += 60 + tokens[c][k] * 1.2
  if (m.to === FINISH) s += 55
  else if (m.to >= HOME_START && m.from < HOME_START) s += 35
  if (m.from === -1) s += 40
  if (m.from >= 0 && m.from <= 50) {
    const danger = threatsAt(tokens, color, absSquare(color, m.from), active, rules)
    s += danger * 22
  }
  if (m.to <= 50) {
    const sq = absSquare(color, m.to)
    const after = applyLudoMove(tokens, color, m)
    const danger = threatsAt(after, color, sq, active, rules)
    s -= danger * 26 * (1 + m.to / 50)
    if (rules.safeSquares && SAFE.has(sq)) s += 14
  }
  // tiến lên một chút, ưu tiên quân đi xa (gần đích)
  s += (m.to - Math.max(m.from, 0)) * 0.4 + Math.max(m.from, 0) * 0.08
  return s
}

export function chooseLudoMove(
  tokens: Tokens,
  color: number,
  moves: LudoMove[],
  rules: LudoRules,
  active: number[],
  level: LudoLevel,
  rand: () => number = Math.random,
): LudoMove {
  if (moves.length === 1) return moves[0]
  if (level === 'easy') {
    // dễ: thích đá quân và ra quân, còn lại chọn khá ngẫu nhiên
    const caps = moves.filter((m) => m.captures.length)
    if (caps.length && rand() < 0.7) return caps[Math.floor(rand() * caps.length)]
    return moves[Math.floor(rand() * moves.length)]
  }
  let best = moves[0]
  let bestV = -Infinity
  for (const m of moves) {
    const v = scoreMove(tokens, color, m, rules, active) + rand() * 0.5
    if (v > bestV) {
      bestV = v
      best = m
    }
  }
  return best
}

// ---------------------------------------------------------------- toạ độ bàn 15 × 15 (cột, hàng)

/** 52 ô của vòng ngoài, bắt đầu từ ô xuất phát của Đỏ (góc trên trái), đi theo chiều kim đồng hồ. */
export const TRACK_CELLS: [number, number][] = (() => {
  const c: [number, number][] = []
  for (let x = 1; x <= 5; x++) c.push([x, 6])
  for (let y = 5; y >= 0; y--) c.push([6, y])
  c.push([7, 0])
  for (let y = 0; y <= 5; y++) c.push([8, y])
  for (let x = 9; x <= 14; x++) c.push([x, 6])
  c.push([14, 7])
  for (let x = 14; x >= 9; x--) c.push([x, 8])
  for (let y = 9; y <= 14; y++) c.push([8, y])
  c.push([7, 14])
  for (let y = 14; y >= 9; y--) c.push([6, y])
  for (let x = 5; x >= 0; x--) c.push([x, 8])
  c.push([0, 7])
  c.push([0, 6])
  return c
})()

/** Đường về đích (5 ô) của từng màu. */
export const HOME_CELLS: [number, number][][] = [
  [1, 2, 3, 4, 5].map((x) => [x, 7] as [number, number]),
  [1, 2, 3, 4, 5].map((y) => [7, y] as [number, number]),
  [13, 12, 11, 10, 9].map((x) => [x, 7] as [number, number]),
  [13, 12, 11, 10, 9].map((y) => [7, y] as [number, number]),
]

/** Góc chuồng (cột, hàng của ô trên trái vùng 6 × 6). */
export const BASE_ORIGIN: [number, number][] = [
  [0, 0],
  [9, 0],
  [9, 9],
  [0, 9],
]

/** Ô (thực, cho phép lẻ) để vẽ quân `token` của `color` ở vị trí `pos`. */
export function tokenCell(color: number, token: number, pos: number): [number, number] {
  if (pos === -1) {
    const [bx, by] = BASE_ORIGIN[color]
    return [bx + 1.5 + (token % 2) * 2, by + 1.5 + Math.floor(token / 2) * 2]
  }
  if (pos <= 50) return TRACK_CELLS[absSquare(color, pos)]
  if (pos < FINISH) return HOME_CELLS[color][pos - HOME_START]
  // đích: tam giác giữa bàn, lệch về phía màu đó
  const off: [number, number][] = [
    [6.35, 7],
    [7, 6.35],
    [7.65, 7],
    [7, 7.65],
  ]
  return off[color]
}
