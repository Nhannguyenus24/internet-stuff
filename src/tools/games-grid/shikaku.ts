/**
 * Shikaku: chia lưới thành các hình chữ nhật, mỗi hình chứa đúng một số và số đó bằng diện tích của nó.
 * Bộ giải đếm nghiệm (có giới hạn) + bộ sinh đề có nghiệm duy nhất.
 */
import { rint, shuffleInPlace } from './rand.ts'

export interface Rect {
  r: number
  c: number
  h: number
  w: number
}

export interface Clue {
  cell: number
  value: number
}

export interface ShikakuPuzzle {
  w: number
  h: number
  clues: Clue[]
  /** Lời giải: hình chữ nhật thứ i chứa gợi ý thứ i */
  solution: Rect[]
}

export const rectKey = (q: Rect): string => `${q.r},${q.c},${q.h},${q.w}`
export const rectContains = (q: Rect, r: number, c: number): boolean =>
  r >= q.r && r < q.r + q.h && c >= q.c && c < q.c + q.w

export function rectCells(q: Rect, w: number): number[] {
  const out: number[] = []
  for (let r = q.r; r < q.r + q.h; r++) for (let c = q.c; c < q.c + q.w; c++) out.push(r * w + c)
  return out
}

/** Mọi hình chữ nhật có diện tích = số gợi ý, chứa ô gợi ý, không chứa gợi ý khác. */
export function candidates(w: number, h: number, clues: readonly Clue[], i: number): Rect[] {
  const { cell, value } = clues[i]
  const cr = Math.floor(cell / w)
  const cc = cell % w
  const clueAt = new Set(clues.map((q) => q.cell))
  const out: Rect[] = []
  for (let rh = 1; rh <= value; rh++) {
    if (value % rh) continue
    const rw = value / rh
    if (rh > h || rw > w) continue
    for (let r0 = Math.max(0, cr - rh + 1); r0 <= Math.min(cr, h - rh); r0++)
      for (let c0 = Math.max(0, cc - rw + 1); c0 <= Math.min(cc, w - rw); c0++) {
        const q = { r: r0, c: c0, h: rh, w: rw }
        if (rectCells(q, w).every((x) => x === cell || !clueAt.has(x))) out.push(q)
      }
  }
  return out
}

export interface ShikakuSolve {
  count: number
  solutions: Rect[][]
}

/** Đếm nghiệm tới `cap`. Mỗi bước: bỏ ứng viên đè ô đã phủ; ô chỉ còn một ứng viên phủ được thì buộc chọn. */
export function solveShikaku(w: number, h: number, clues: readonly Clue[], cap = 2, budget = 200000): ShikakuSolve {
  const N = w * h
  const cand = clues.map((_, i) => candidates(w, h, clues, i).map((q) => rectCells(q, w)))
  const rects = clues.map((_, i) => candidates(w, h, clues, i))
  const solutions: Rect[][] = []
  let count = 0
  let nodes = 0
  const choice = new Array<number>(clues.length).fill(-1)
  const covered = new Uint8Array(N)

  const search = () => {
    if (count >= cap || ++nodes > budget) return
    // Ứng viên còn dùng được của từng gợi ý chưa đặt
    let best = -1
    let bestList: number[] = []
    const coverBy: number[] = new Array<number>(N).fill(0)
    const lastBy: number[] = new Array<number>(N).fill(-1)
    const lists: number[][] = []
    for (let i = 0; i < clues.length; i++) {
      if (choice[i] !== -1) {
        lists.push([])
        continue
      }
      const ok: number[] = []
      cand[i].forEach((cells, j) => {
        if (cells.every((x) => !covered[x])) ok.push(j)
      })
      if (!ok.length) return
      for (const j of ok)
        for (const x of cand[i][j]) {
          coverBy[x]++
          lastBy[x] = i
        }
      lists.push(ok)
      if (best < 0 || ok.length < bestList.length) {
        best = i
        bestList = ok
      }
    }
    if (best < 0) {
      count++
      if (solutions.length < 2) solutions.push(choice.map((j, i) => rects[i][j]))
      return
    }
    // Ô trống mà không ứng viên nào phủ được → bế tắc; ô chỉ một gợi ý phủ được → ưu tiên gợi ý đó
    let forced = -1
    for (let x = 0; x < N; x++) {
      if (covered[x]) continue
      if (!coverBy[x]) return
      if (coverBy[x] === 1 && forced < 0) forced = lastBy[x]
    }
    if (bestList.length > 1 && forced >= 0) {
      best = forced
      bestList = lists[forced]
    }
    for (const j of bestList) {
      const cells = cand[best][j]
      if (!cells.every((x) => !covered[x])) continue
      for (const x of cells) covered[x] = 1
      choice[best] = j
      search()
      choice[best] = -1
      for (const x of cells) covered[x] = 0
      if (count >= cap) return
    }
  }
  search()
  return { count: nodes > budget && count < cap ? cap : count, solutions }
}

/** Chia lưới ngẫu nhiên: lần lượt lấy ô trống đầu tiên, chọn một hình chữ nhật trống bắt đầu từ đó. */
function randomPartition(w: number, h: number, maxArea: number): Rect[] {
  const used = new Uint8Array(w * h)
  const out: Rect[] = []
  for (let i = 0; i < w * h; i++) {
    if (used[i]) continue
    const r = Math.floor(i / w)
    const c = i % w
    const opts: Rect[] = []
    for (let rh = 1; r + rh <= h; rh++) {
      if (used[(r + rh - 1) * w + c]) break
      for (let rw = 1; c + rw <= w && rh * rw <= maxArea; rw++) {
        let free = true
        for (let y = r; y < r + rh && free; y++) if (used[y * w + c + rw - 1]) free = false
        if (!free) break
        opts.push({ r, c, h: rh, w: rw })
      }
    }
    // Ưu tiên hình diện tích ≥ 2; trọng số nghiêng về hình vừa phải
    const big = opts.filter((q) => q.h * q.w >= 2)
    const pool = big.length ? big : opts
    const weights = pool.map((q) => {
      const a = q.h * q.w
      return a <= 2 ? 1 : a <= maxArea / 2 ? 3 : 2
    })
    let x = Math.random() * weights.reduce((s, v) => s + v, 0)
    let q = pool[pool.length - 1]
    for (let j = 0; j < pool.length; j++) {
      x -= weights[j]
      if (x < 0) {
        q = pool[j]
        break
      }
    }
    for (const cell of rectCells(q, w)) used[cell] = 1
    out.push(q)
  }
  return out
}

const randomCellIn = (q: Rect, w: number): number => (q.r + rint(q.h)) * w + q.c + rint(q.w)

function toClues(rects: Rect[], pos: number[]): Clue[] {
  return rects.map((q, i) => ({ cell: pos[i], value: q.h * q.w }))
}

/** Nối hai hình nếu hợp lại vẫn là hình chữ nhật. */
function union(a: Rect, b: Rect): Rect | null {
  if (a.c === b.c && a.w === b.w && (a.r + a.h === b.r || b.r + b.h === a.r))
    return { r: Math.min(a.r, b.r), c: a.c, h: a.h + b.h, w: a.w }
  if (a.r === b.r && a.h === b.h && (a.c + a.w === b.c || b.c + b.w === a.c))
    return { r: a.r, c: Math.min(a.c, b.c), h: a.h, w: a.w + b.w }
  return null
}

function split(q: Rect): [Rect, Rect] | null {
  const opts: [Rect, Rect][] = []
  for (let k = 1; k < q.h; k++) opts.push([{ ...q, h: k }, { ...q, r: q.r + k, h: q.h - k }])
  for (let k = 1; k < q.w; k++) opts.push([{ ...q, w: k }, { ...q, c: q.c + k, w: q.w - k }])
  const good = opts.filter(([a, b]) => a.h * a.w >= 2 && b.h * b.w >= 2)
  return good.length ? good[rint(good.length)] : null
}

/**
 * Sinh đề: chia ngẫu nhiên, đặt số ngẫu nhiên trong mỗi hình, rồi leo đồi quanh chỗ có nghiệm lạ
 * (dời vị trí số, tách hình, gộp hình) — nhận thay đổi khi số nghiệm không tăng — tới khi duy nhất.
 */
export function generateShikaku(w: number, h: number, maxArea: number): ShikakuPuzzle {
  const CAP = 12
  for (;;) {
    let rects = randomPartition(w, h, maxArea)
    let pos = rects.map((q) => randomCellIn(q, w))
    let res = solveShikaku(w, h, toClues(rects, pos), CAP)
    for (let iter = 0; iter < 400 && res.count > 1; iter++) {
      const alt = res.solutions.find((s) => s.some((q, i) => rectKey(q) !== rectKey(rects[i])))
      const diff = alt ? rects.map((_, i) => i).filter((i) => rectKey(alt[i]) !== rectKey(rects[i])) : []
      const i = diff.length ? diff[rint(diff.length)] : rint(rects.length)
      const nr = [...rects]
      const np = [...pos]
      const move = Math.random()
      if (move < 0.5) {
        np[i] = randomCellIn(nr[i], w)
      } else if (move < 0.75) {
        const parts = split(nr[i])
        if (!parts) continue
        nr.splice(i, 1, parts[0], parts[1])
        np.splice(i, 1, randomCellIn(parts[0], w), randomCellIn(parts[1], w))
      } else {
        const others = shuffleInPlace(nr.map((_, j) => j).filter((j) => j !== i))
        const j = others.find((j) => {
          const u = union(nr[i], nr[j])
          return u && u.h * u.w <= maxArea
        })
        if (j === undefined) continue
        const u = union(nr[i], nr[j])!
        const lo = Math.min(i, j)
        const hi = Math.max(i, j)
        nr.splice(hi, 1)
        np.splice(hi, 1)
        nr[lo] = u
        np[lo] = randomCellIn(u, w)
      }
      const next = solveShikaku(w, h, toClues(nr, np), CAP)
      if (next.count >= 1 && next.count <= res.count) {
        rects = nr
        pos = np
        res = next
      }
    }
    if (res.count === 1) {
      // Sắp xếp theo vị trí số cho gọn
      const order = rects.map((_, i) => i).sort((a, b) => pos[a] - pos[b])
      return { w, h, clues: order.map((i) => ({ cell: pos[i], value: rects[i].h * rects[i].w })), solution: order.map((i) => rects[i]) }
    }
  }
}
