/**
 * Backgammon — luật chuẩn, không phụ thuộc React (dùng chung cho trang và Web Worker).
 *
 * Bàn cờ lưu theo góc nhìn của từng bên: `board[side][i]` là số quân của `side` ở ô thứ i+1 tính từ
 * nhà của chính bên đó (0…23), `board[side][24]` là quân trên thanh giữa (bar). Mỗi bên đi từ ô
 * cao về ô thấp và đưa quân ra khỏi bàn (bear off) từ các ô 0…5. Ô i của một bên là ô 23 − i của bên kia.
 * Bên 0 = Trắng (người chơi ở phía dưới), bên 1 = Đen.
 */

export type Side = 0 | 1
export type Board = [number[], number[]]
export const BAR = 24
export const OFF = -1

export interface Move {
  from: number
  /** -1 = đưa ra khỏi bàn */
  to: number
  die: number
  hit: boolean
}

export function initialBoard(): Board {
  const s = () => {
    const a = new Array<number>(25).fill(0)
    a[23] = 2
    a[12] = 5
    a[7] = 3
    a[5] = 5
    return a
  }
  return [s(), s()]
}

export const cloneBoard = (b: Board): Board => [b[0].slice(), b[1].slice()]
export const boardKey = (b: Board) => b[0].join(',') + '|' + b[1].join(',')
export const borneOff = (b: Board, side: Side) => 15 - b[side].reduce((a, c) => a + c, 0)
export const other = (s: Side): Side => (s === 0 ? 1 : 0)

export function pipCount(b: Board, side: Side): number {
  const a = b[side]
  let s = a[BAR] * 25
  for (let i = 0; i < 24; i++) s += a[i] * (i + 1)
  return s
}

function canBearOff(me: number[]): boolean {
  if (me[BAR]) return false
  for (let i = 6; i < 24; i++) if (me[i]) return false
  return true
}

/** Các nước đi một quân bằng một mặt xúc xắc `d`. */
export function singleMoves(b: Board, side: Side, d: number): Move[] {
  const me = b[side]
  const op = b[other(side)]
  const out: Move[] = []
  if (me[BAR] > 0) {
    const to = BAR - d
    if (op[23 - to] < 2) out.push({ from: BAR, to, die: d, hit: op[23 - to] === 1 })
    return out
  }
  const bear = canBearOff(me)
  let highest = -1
  if (bear) for (let i = 5; i >= 0; i--) if (me[i]) { highest = i; break }
  for (let i = 23; i >= 0; i--) {
    if (!me[i]) continue
    const to = i - d
    if (to >= 0) {
      if (op[23 - to] < 2) out.push({ from: i, to, die: d, hit: op[23 - to] === 1 })
    } else if (bear && (to === -1 || i === highest)) {
      out.push({ from: i, to: OFF, die: d, hit: false })
    }
  }
  return out
}

export function applyMove(b: Board, side: Side, m: Move): Board {
  const nb = cloneBoard(b)
  const me = nb[side]
  const op = nb[other(side)]
  me[m.from]--
  if (m.to >= 0) {
    if (m.hit) {
      op[23 - m.to] = 0
      op[BAR]++
    }
    me[m.to]++
  }
  return nb
}

const without = (dice: number[], k: number) => dice.filter((_, i) => i !== k)

/** Số mặt xúc xắc tối đa còn dùng được từ thế cờ này (dừng sớm khi đã dùng hết). */
export function maxUsable(b: Board, side: Side, dice: number[]): number {
  if (!dice.length) return 0
  let best = 0
  const tried = new Set<number>()
  for (let k = 0; k < dice.length; k++) {
    const d = dice[k]
    if (tried.has(d)) continue
    tried.add(d)
    for (const m of singleMoves(b, side, d)) {
      const n = 1 + maxUsable(applyMove(b, side, m), side, without(dice, k))
      if (n > best) best = n
      if (best === dice.length) return best
    }
  }
  return best
}

export interface TurnRule {
  /** Tổng số mặt xúc xắc phải dùng trong lượt */
  total: number
  /** Khi chỉ dùng được một trong hai mặt khác nhau: mặt bắt buộc (mặt lớn nếu đi được) */
  forced: number | null
}

export function expandDice(d1: number, d2: number): number[] {
  return d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]
}

export function turnRule(b: Board, side: Side, dice: number[]): TurnRule {
  const total = maxUsable(b, side, dice)
  let forced: number | null = null
  if (total === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const hi = Math.max(dice[0], dice[1])
    forced = singleMoves(b, side, hi).length ? hi : Math.min(dice[0], dice[1])
  }
  return { total, forced }
}

/**
 * Các nước đi một bước hợp lệ ở giữa lượt: phải để còn dùng đủ số mặt bắt buộc (`rule.total`)
 * và tôn trọng luật "đi mặt lớn" khi chỉ đi được một mặt.
 */
export function legalSteps(b: Board, side: Side, remaining: number[], used: number, rule: TurnRule): Move[] {
  if (used >= rule.total) return []
  const out: Move[] = []
  const tried = new Set<number>()
  for (let k = 0; k < remaining.length; k++) {
    const d = remaining[k]
    if (tried.has(d)) continue
    tried.add(d)
    if (rule.forced !== null && d !== rule.forced) continue
    for (const m of singleMoves(b, side, d)) {
      if (used + 1 + maxUsable(applyMove(b, side, m), side, without(remaining, k)) === rule.total) out.push(m)
    }
  }
  return out
}

export interface Destination {
  to: number
  moves: Move[]
}

/** Các ô có thể tới khi chọn quân ở `from` — gồm cả đi liền nhiều mặt xúc xắc bằng cùng một quân. */
export function destinations(b: Board, side: Side, remaining: number[], used: number, rule: TurnRule, from: number): Destination[] {
  const found = new Map<number, Destination>()
  const rec = (bb: Board, rem: number[], u: number, at: number, path: Move[]) => {
    for (const m of legalSteps(bb, side, rem, u, rule)) {
      if (m.from !== at) continue
      const p = [...path, m]
      if (!found.has(m.to) || found.get(m.to)!.moves.length > p.length) found.set(m.to, { to: m.to, moves: p })
      if (m.to >= 0) {
        const k = rem.indexOf(m.die)
        rec(applyMove(bb, side, m), without(rem, k), u + 1, m.to, p)
      }
    }
  }
  rec(b, remaining, used, from, [])
  return [...found.values()]
}

export interface Turn {
  moves: Move[]
  board: Board
}

/** Mọi thế cờ khác nhau có thể đạt được sau cả lượt (đúng luật dùng tối đa mặt + mặt lớn). */
export function allTurns(b: Board, side: Side, d1: number, d2: number): Turn[] {
  const dice = expandDice(d1, d2)
  const rule = turnRule(b, side, dice)
  if (rule.total === 0) return [{ moves: [], board: b }]
  const res = new Map<string, Turn>()
  const doubles = d1 === d2
  const rec = (bb: Board, rem: number[], path: Move[], lastFrom: number) => {
    if (path.length === rule.total) {
      const key = boardKey(bb)
      if (!res.has(key)) res.set(key, { moves: path, board: bb })
      return
    }
    const tried = new Set<number>()
    for (let k = 0; k < rem.length; k++) {
      const d = rem[k]
      if (tried.has(d)) continue
      tried.add(d)
      if (rule.forced !== null && d !== rule.forced) continue
      for (const m of singleMoves(bb, side, d)) {
        // xúc xắc đôi: chỉ xét các thứ tự có ô xuất phát không tăng (đủ để đạt mọi thế cờ, bớt trùng lặp)
        if (doubles && m.from > lastFrom) continue
        rec(applyMove(bb, side, m), without(rem, k), [...path, m], m.from)
      }
    }
  }
  rec(b, dice, [], BAR)
  return [...res.values()]
}

// ---------------------------------------------------------------- kết thúc ván

export type WinKind = 1 | 2 | 3

/** 1 = thắng thường, 2 = gammon (đối thủ chưa đưa quân nào ra), 3 = backgammon. */
export function winKind(b: Board, winner: Side): WinKind {
  const loser = other(winner)
  if (borneOff(b, loser) > 0) return 1
  const l = b[loser]
  // ô 18…23 của bên thua là nhà của bên thắng
  if (l[BAR] > 0) return 3
  for (let i = 18; i < 24; i++) if (l[i]) return 3
  return 2
}

// ---------------------------------------------------------------- đánh giá thế cờ

/** 21 cặp xúc xắc khác nhau và trọng số (đôi = 1, khác = 2 trên 36). */
export const ROLLS: [number, number, number][] = (() => {
  const r: [number, number, number][] = []
  for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) r.push([a, b, a === b ? 1 : 2])
  return r
})()

const POINT_VALUE = [2, 3, 4, 6, 8, 7, 6, 4, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 3, 5, 6, 4, 2, 1]
const PRIME_BONUS = [0, 0, 1, 3, 8, 15, 26]

function hasContact(b: Board, side: Side): boolean {
  const me = b[side]
  const op = b[other(side)]
  let maxMe = -1
  for (let i = BAR; i >= 0; i--) if (me[i]) { maxMe = i; break }
  let maxOp = -1
  for (let i = BAR; i >= 0; i--) if (op[i]) { maxOp = i; break }
  if (maxMe < 0 || maxOp < 0) return false
  return maxMe > 23 - maxOp
}

/** Số trên 36 lượt đổ mà đối thủ đánh trúng ít nhất một quân lẻ của `side`, và giá trị ô xa nhất bị đánh trung bình. */
function shotRisk(b: Board, side: Side): number {
  const me = b[side]
  const op = b[other(side)]
  const blots: number[] = []
  for (let i = 0; i < 24; i++) if (me[i] === 1) blots.push(i)
  if (!blots.length) return 0
  // vị trí quân đối thủ trong hệ toạ độ của `side`: k = 23 − j, quân trên bar ở k = −1; họ đi theo chiều tăng
  const shooters: number[] = []
  if (op[BAR]) shooters.push(-1)
  for (let j = 0; j < 24; j++) if (op[j]) shooters.push(23 - j)
  const blocked = (i: number) => i >= 0 && i < 24 && me[i] >= 2
  let cost = 0
  for (const [d1, d2, w] of ROLLS) {
    let worst = 0
    for (const k of shooters) {
      for (const i of blots) {
        const dist = i - k
        if (dist <= 0 || dist > 24) continue
        let hit = false
        if (d1 === d2) {
          for (let n = 1; n <= 4 && !hit; n++) {
            if (dist !== d1 * n) continue
            let ok = true
            for (let s = 1; s < n; s++) if (blocked(k + d1 * s)) ok = false
            hit = ok
          }
        } else {
          hit = dist === d1 || dist === d2 || (dist === d1 + d2 && (!blocked(k + d1) || !blocked(k + d2)))
        }
        if (hit) {
          const v = 8 + (i + 1) * 0.7
          if (v > worst) worst = v
        }
      }
    }
    cost += worst * w
  }
  return cost / 36
}

/**
 * Điểm thế cờ cho `side` khi đối thủ sắp đi (đơn vị ≈ số bước). Dương = `side` có lợi.
 * Kết hợp chênh lệch bước, nguy cơ bị đánh quân lẻ, ô đã chiếm, rào (prime), neo, quân trên bar.
 */
export function evaluate(b: Board, side: Side): number {
  const op = other(side)
  const offMe = borneOff(b, side)
  const offOp = borneOff(b, op)
  if (offMe === 15) return 1000 + 200 * (winKind(b, side) - 1)
  if (offOp === 15) return -1000 - 200 * (winKind(b, op) - 1)
  const pipMe = pipCount(b, side)
  const pipOp = pipCount(b, op)
  if (!hasContact(b, side)) {
    // đua thuần: chênh lệch bước, trừ lợi thế đi trước của đối thủ, phạt quân dồn đống / lãng phí
    let waste = 0
    const me = b[side]
    for (let i = 0; i < 6; i++) if (me[i] > 3) waste += (me[i] - 3) * 0.5
    return (pipOp - pipMe - 4) * 1.6 - waste + offMe * 0.5
  }
  const me = b[side]
  const them = b[op]
  let score = pipOp - pipMe
  // ô đã chiếm (≥ 2 quân) và rào liên tiếp
  let run = 0
  let bestRun = 0
  let homeMade = 0
  for (let i = 0; i < 24; i++) {
    if (me[i] >= 2) {
      score += POINT_VALUE[i]
      if (i < 6) homeMade++
      if (i < 12) {
        run++
        if (run > bestRun) bestRun = run
      }
    } else run = 0
    if (me[i] > 3) score -= (me[i] - 3) * 0.8
  }
  score += PRIME_BONUS[Math.min(bestRun, 6)]
  let oppHomeMade = 0
  for (let j = 0; j < 6; j++) if (them[j] >= 2) oppHomeMade++
  score += them[BAR] * (5 + homeMade * 1.8)
  score -= me[BAR] * (5 + oppHomeMade * 1.8)
  // quân bị nhốt sâu sau rào đối thủ
  let oppRun = 0
  let oppBest = 0
  for (let j = 0; j < 12; j++) {
    if (them[j] >= 2) {
      oppRun++
      if (oppRun > oppBest) oppBest = oppRun
    } else oppRun = 0
  }
  if (oppBest >= 4) for (let i = 12; i < 25; i++) score -= me[i] * (oppBest - 3) * 1.2
  score -= shotRisk(b, side)
  return score
}

/** Ước lượng xác suất thắng của `side` khi `side` sắp đổ xúc xắc (dùng để quyết định gấp đôi). */
export function winChance(b: Board, side: Side): number {
  const pipMe = pipCount(b, side)
  const pipOp = pipCount(b, other(side))
  if (!hasContact(b, side)) {
    const lead = pipOp - pipMe + 4
    const spread = Math.sqrt(Math.max(pipMe, 10)) * 1.15
    return 1 / (1 + Math.exp(-lead / spread))
  }
  // đang tới lượt mình: cộng lợi thế đi trước rồi quy đổi điểm sang xác suất
  const s = -evaluate(b, other(side)) + 8
  return 1 / (1 + Math.exp(-s / 22))
}

// ---------------------------------------------------------------- máy chơi

export type Level = 'easy' | 'hard'

function bestReplyValue(b: Board, side: Side, d1: number, d2: number): number {
  let best = -Infinity
  for (const tn of allTurns(b, side, d1, d2)) {
    const v = evaluate(tn.board, side)
    if (v > best) best = v
  }
  return best
}

/** Chọn cả lượt đi cho máy. `rand` ∈ [0,1) để chọn ngẫu nhiên ở mức dễ. */
export function chooseTurn(b: Board, side: Side, d1: number, d2: number, level: Level, rand: () => number = Math.random): Move[] {
  const turns = allTurns(b, side, d1, d2)
  if (turns.length <= 1) return turns[0]?.moves ?? []
  const scored = turns.map((tn) => ({ tn, v: evaluate(tn.board, side) }))
  if (level === 'easy') {
    // tham lam + nhiễu: thỉnh thoảng chọn nước kém hơn
    let best = scored[0]
    let bestV = -Infinity
    for (const s of scored) {
      const v = s.v + rand() * 14
      if (v > bestV) {
        bestV = v
        best = s
      }
    }
    return best.tn.moves
  }
  // khó: tìm sâu 1 lớp có kỳ vọng — mỗi ứng viên tốt nhất, lấy trung bình 21 lượt đổ của đối thủ
  // với nước đáp trả tốt nhất (theo đánh giá tĩnh) của họ
  scored.sort((a, c) => c.v - a.v)
  const top = scored.slice(0, 16)
  const op = other(side)
  let best = top[0]
  let bestV = -Infinity
  for (const s of top) {
    if (s.v >= 900) return s.tn.moves
    let sum = 0
    for (const [a, c, w] of ROLLS) sum -= bestReplyValue(s.tn.board, op, a, c) * w
    const v = sum / 36
    if (v > bestV) {
      bestV = v
      best = s
    }
  }
  return best.tn.moves
}
