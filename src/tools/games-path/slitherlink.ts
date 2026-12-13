/**
 * Slitherlink (vẽ vòng khép kín): hình học cạnh, bộ giải và bộ tạo đề.
 *
 * Luật: nối các chấm bằng đoạn ngang / dọc thành MỘT vòng khép kín, không tự cắt, không rẽ nhánh; số trong ô cho
 * biết có bao nhiêu cạnh của ô đó nằm trên vòng.
 *
 * Bộ giải: lan truyền luật cục bộ (số trong ô, bậc của chấm = 0 hoặc 2, không khép vòng sớm) rồi quay lui.
 * Ba mức suy luận dùng để xếp độ khó: chỉ luật cục bộ; luật cục bộ + thử một cạnh (giả sử rồi thấy mâu thuẫn);
 * tìm kiếm đầy đủ.
 *
 * Bộ tạo đề: mọc một vùng ô ngẫu nhiên liền khối, không lỗ, không chạm chéo — biên của vùng là vòng lời giải;
 * ghi đủ số cho mọi ô rồi bỏ dần từng số theo thứ tự ngẫu nhiên, chỉ bỏ khi đề vẫn giải được ở mức suy luận
 * của độ khó đã chọn (mức khó: chỉ cần còn đúng một lời giải).
 */
import { Budget, randInt, shuffle, type Rand } from './rng.ts'

export const UNKNOWN = 0
export const LINE = 1
export const CROSS = 2

export interface SlitherGeom {
  rows: number
  cols: number
  /** Số cạnh ngang = (rows+1)·cols; cạnh dọc đánh số tiếp theo */
  nH: number
  edges: number
  verts: number
  /** Bốn cạnh của mỗi ô: trên, dưới, trái, phải */
  cellEdges: number[][]
  vertEdges: number[][]
  edgeVerts: [number, number][]
  /** Các ô (1 hoặc 2) giáp mỗi cạnh */
  edgeCells: number[][]
}

const geomCache = new Map<string, SlitherGeom>()

export function slitherGeom(rows: number, cols: number): SlitherGeom {
  const key = `${rows}x${cols}`
  const hit = geomCache.get(key)
  if (hit) return hit
  const nH = (rows + 1) * cols
  const edges = nH + rows * (cols + 1)
  const verts = (rows + 1) * (cols + 1)
  const hEdge = (r: number, c: number) => r * cols + c
  const vEdge = (r: number, c: number) => nH + r * (cols + 1) + c
  const vert = (r: number, c: number) => r * (cols + 1) + c
  const cellEdges: number[][] = []
  const edgeCells: number[][] = Array.from({ length: edges }, () => [])
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const list = [hEdge(r, c), hEdge(r + 1, c), vEdge(r, c), vEdge(r, c + 1)]
      cellEdges.push(list)
      for (const e of list) edgeCells[e].push(r * cols + c)
    }
  }
  const edgeVerts: [number, number][] = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) edgeVerts.push([vert(r, c), vert(r, c + 1)])
  for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) edgeVerts.push([vert(r, c), vert(r + 1, c)])
  const vertEdges: number[][] = Array.from({ length: verts }, () => [])
  edgeVerts.forEach(([a, b], e) => {
    vertEdges[a].push(e)
    vertEdges[b].push(e)
  })
  const g = { rows, cols, nH, edges, verts, cellEdges, vertEdges, edgeVerts, edgeCells }
  geomCache.set(key, g)
  return g
}

export interface SlitherPuzzle {
  rows: number
  cols: number
  /** Số trong từng ô, -1 = không có số */
  clues: number[]
  /** Lời giải: 1 nếu cạnh nằm trên vòng */
  solution: number[]
}

export type SlitherLevel = 'easy' | 'medium' | 'hard'

/**
 * Lan truyền luật cục bộ tới khi không còn gì mới. Sửa `st` tại chỗ; trả về false nếu gặp mâu thuẫn.
 */
export function propagate(g: SlitherGeom, clues: ArrayLike<number>, st: Int8Array): boolean {
  const parent = new Int32Array(g.verts)
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  for (let changed = true; changed; ) {
    changed = false
    const set = (e: number, v: number): boolean => {
      if (st[e] === v) return true
      if (st[e] !== UNKNOWN) return false
      st[e] = v
      changed = true
      return true
    }
    // số trong ô
    for (let cell = 0; cell < clues.length; cell++) {
      const k = clues[cell]
      if (k < 0) continue
      let lines = 0
      let unk = 0
      for (const e of g.cellEdges[cell]) {
        if (st[e] === LINE) lines++
        else if (st[e] === UNKNOWN) unk++
      }
      if (lines > k || lines + unk < k) return false
      if (unk && (lines === k || lines + unk === k)) {
        const v = lines === k ? CROSS : LINE
        for (const e of g.cellEdges[cell]) if (st[e] === UNKNOWN) set(e, v)
      }
    }
    // bậc của chấm
    for (let v = 0; v < g.verts; v++) {
      let lines = 0
      let unk = 0
      let last = -1
      for (const e of g.vertEdges[v]) {
        if (st[e] === LINE) lines++
        else if (st[e] === UNKNOWN) {
          unk++
          last = e
        }
      }
      if (lines > 2) return false
      if (lines === 1 && unk === 0) return false
      if (!unk) continue
      if (lines === 2) {
        for (const e of g.vertEdges[v]) if (st[e] === UNKNOWN) set(e, CROSS)
      } else if (lines === 1 && unk === 1) set(last, LINE)
      else if (lines === 0 && unk === 1) set(last, CROSS)
    }
    // không khép vòng sớm
    for (let v = 0; v < g.verts; v++) parent[v] = v
    let totalLines = 0
    const size = new Int32Array(g.verts) // số cạnh trong mỗi thành phần (ở gốc)
    let cycle = -1
    for (let e = 0; e < g.edges; e++) {
      if (st[e] !== LINE) continue
      totalLines++
      const a = find(g.edgeVerts[e][0])
      const b = find(g.edgeVerts[e][1])
      if (a === b) {
        size[a]++
        cycle = a
      } else {
        parent[a] = b
        size[b] += size[a] + 1
      }
    }
    if (cycle >= 0) {
      // đã có một vòng: nó phải chứa mọi đoạn, phần còn lại đều là ×
      if (size[find(cycle)] !== totalLines) return false
      for (let e = 0; e < g.edges; e++) if (st[e] === UNKNOWN) set(e, CROSS)
      continue
    }
    for (let e = 0; e < g.edges; e++) {
      if (st[e] !== UNKNOWN) continue
      const [a, b] = g.edgeVerts[e]
      const ra = find(a)
      if (ra !== find(b)) continue
      // nối cạnh này sẽ khép vòng: chỉ được nếu vòng chứa mọi đoạn và mọi số đều khớp
      let ok = size[ra] === totalLines
      if (ok) {
        for (let cell = 0; cell < clues.length && ok; cell++) {
          const k = clues[cell]
          if (k < 0) continue
          let lines = 0
          for (const x of g.cellEdges[cell]) if (st[x] === LINE || x === e) lines++
          if (lines !== k) ok = false
        }
      }
      if (!ok) set(e, CROSS)
    }
  }
  return true
}

/** Kiểm tra trạng thái đã quyết hết là một lời giải hợp lệ (một vòng duy nhất, khớp mọi số). */
export function isSolved(g: SlitherGeom, clues: ArrayLike<number>, lines: ArrayLike<number>): boolean {
  const deg = new Int32Array(g.verts)
  let total = 0
  let start = -1
  for (let e = 0; e < g.edges; e++) {
    if (lines[e] !== LINE) continue
    total++
    deg[g.edgeVerts[e][0]]++
    deg[g.edgeVerts[e][1]]++
    start = e
  }
  if (!total) return false
  for (let v = 0; v < g.verts; v++) if (deg[v] !== 0 && deg[v] !== 2) return false
  for (let cell = 0; cell < clues.length; cell++) {
    if (clues[cell] < 0) continue
    let k = 0
    for (const e of g.cellEdges[cell]) if (lines[e] === LINE) k++
    if (k !== clues[cell]) return false
  }
  // đi dọc vòng từ một cạnh: phải đi qua đủ mọi đoạn mới quay về (tức chỉ có một vòng)
  let walked = 1
  let prev = start
  let v = g.edgeVerts[start][1]
  for (;;) {
    const next = g.vertEdges[v].find((e) => e !== prev && lines[e] === LINE)!
    if (next === start) break
    walked++
    v = g.edgeVerts[next][0] === v ? g.edgeVerts[next][1] : g.edgeVerts[next][0]
    prev = next
  }
  return walked === total
}

/** Thử từng cạnh chưa biết: giả sử là đoạn (hoặc ×) mà lan truyền ra mâu thuẫn thì cạnh đó phải là giá trị kia. */
function lookahead(g: SlitherGeom, clues: ArrayLike<number>, st: Int8Array): boolean {
  for (let progress = true; progress; ) {
    progress = false
    for (let e = 0; e < g.edges; e++) {
      if (st[e] !== UNKNOWN) continue
      for (const v of [LINE, CROSS]) {
        const t = st.slice()
        t[e] = v
        if (!propagate(g, clues, t)) {
          st[e] = v === LINE ? CROSS : LINE
          if (!propagate(g, clues, st)) return false
          progress = true
          break
        }
      }
    }
  }
  return true
}

/** Giải được chỉ bằng suy luận ở mức `level` (0 = luật cục bộ, 1 = thêm thử một cạnh)? */
export function solvableBy(g: SlitherGeom, clues: ArrayLike<number>, level: 0 | 1): boolean {
  const st = new Int8Array(g.edges)
  if (!propagate(g, clues, st)) return false
  if (level === 1 && !lookahead(g, clues, st)) return false
  return !st.includes(UNKNOWN) && isSolved(g, clues, st)
}

class Abort extends Error {}

export interface SlitherSolveResult {
  count: number
  solution: Int8Array | null
  aborted: boolean
}

/** Đếm lời giải (dừng khi đạt `limit`). */
export function solveSlither(
  g: SlitherGeom,
  clues: ArrayLike<number>,
  limit = 2,
  budget = new Budget(200_000),
): SlitherSolveResult {
  let count = 0
  let solution: Int8Array | null = null
  const rec = (st: Int8Array): void => {
    if (budget.tick()) throw new Abort()
    if (!propagate(g, clues, st)) return
    // chọn cạnh: ưu tiên cạnh nối tiếp một đầu đoạn đang dở
    let pick = -1
    for (let v = 0; v < g.verts && pick < 0; v++) {
      let lines = 0
      let unk = -1
      for (const e of g.vertEdges[v]) {
        if (st[e] === LINE) lines++
        else if (st[e] === UNKNOWN) unk = e
      }
      if (lines === 1 && unk >= 0) pick = unk
    }
    if (pick < 0) {
      // cạnh của ô có số, sau đó tới bất kỳ cạnh nào
      for (let cell = 0; cell < clues.length && pick < 0; cell++) {
        if (clues[cell] < 0) continue
        for (const e of g.cellEdges[cell]) {
          if (st[e] === UNKNOWN) {
            pick = e
            break
          }
        }
      }
    }
    if (pick < 0) pick = st.indexOf(UNKNOWN)
    if (pick < 0) {
      if (isSolved(g, clues, st)) {
        count++
        solution ??= st.slice()
      }
      return
    }
    for (const v of [LINE, CROSS]) {
      const t = st.slice()
      t[pick] = v
      rec(t)
      if (count >= limit) return
    }
  }
  try {
    rec(new Int8Array(g.edges))
  } catch (e) {
    if (e instanceof Abort) return { count, solution, aborted: true }
    throw e
  }
  return { count, solution, aborted: false }
}

/** Mọc vùng ô ngẫu nhiên: liền khối, phần bên ngoài cũng liền (không lỗ), không có hai ô chỉ chạm chéo. */
function randomRegion(rows: number, cols: number, rand: Rand): Uint8Array {
  const n = rows * cols
  const inside = new Uint8Array(n)
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= rows || c >= cols ? 0 : inside[r * cols + c])
  const target = Math.round(n * (0.45 + rand() * 0.15))
  inside[randInt(rand, n)] = 1
  let count = 1
  const outsideConnected = () => {
    // BFS các ô ngoài, bắt đầu từ mọi ô ngoài sát mép bảng
    const seen = new Uint8Array(n)
    const queue: number[] = []
    let outside = 0
    for (let i = 0; i < n; i++) {
      if (inside[i]) continue
      outside++
      const r = Math.floor(i / cols)
      const c = i % cols
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
        seen[i] = 1
        queue.push(i)
      }
    }
    let reached = queue.length
    while (queue.length) {
      const i = queue.pop()!
      const r = Math.floor(i / cols)
      const c = i % cols
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr
        const cc = c + dc
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue
        const j = rr * cols + cc
        if (!inside[j] && !seen[j]) {
          seen[j] = 1
          reached++
          queue.push(j)
        }
      }
    }
    return reached === outside
  }
  const checkerboard = (r: number, c: number) => {
    // bốn khối 2×2 chứa ô (r, c)
    for (const [r0, c0] of [[r - 1, c - 1], [r - 1, c], [r, c - 1], [r, c]]) {
      const a = at(r0, c0)
      const b = at(r0, c0 + 1)
      const d = at(r0 + 1, c0)
      const e = at(r0 + 1, c0 + 1)
      if (a === e && b === d && a !== b) return true
    }
    return false
  }
  let stuck = 0
  while (count < target && stuck < 2000) {
    const cands: number[] = []
    for (let i = 0; i < n; i++) {
      if (inside[i]) continue
      const r = Math.floor(i / cols)
      const c = i % cols
      const k = at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)
      // ô chỉ có 1 cạnh giáp vùng được ưu tiên (thêm 2 lần) để vòng ngoằn ngoèo hơn
      if (k === 1) cands.push(i, i)
      else if (k > 1) cands.push(i)
    }
    if (!cands.length) break
    const i = cands[randInt(rand, cands.length)]
    inside[i] = 1
    if (checkerboard(Math.floor(i / cols), i % cols) || !outsideConnected()) {
      inside[i] = 0
      stuck++
      continue
    }
    count++
  }
  return inside
}

function loopFromRegion(g: SlitherGeom, inside: Uint8Array): number[] {
  const sol = new Array<number>(g.edges).fill(0)
  for (let e = 0; e < g.edges; e++) {
    const cells = g.edgeCells[e]
    const a = inside[cells[0]]
    const b = cells.length > 1 ? inside[cells[1]] : 0
    if (a !== b) sol[e] = 1
  }
  return sol
}

/** Tạo một đề có đúng một lời giải. */
export function generateSlither(size: number, level: SlitherLevel, rand: Rand): SlitherPuzzle {
  const rows = size
  const cols = size
  const g = slitherGeom(rows, cols)
  for (;;) {
    const inside = randomRegion(rows, cols, rand)
    const solution = loopFromRegion(g, inside)
    const clues = g.cellEdges.map((es) => es.reduce((s, e) => s + solution[e], 0))
    const ok = (cl: number[]): boolean => {
      if (level === 'easy') return solvableBy(g, cl, 0)
      if (level === 'medium') return solvableBy(g, cl, 1)
      const res = solveSlither(g, cl, 2, new Budget(10_000))
      return !res.aborted && res.count === 1
    }
    if (!ok(clues)) continue
    const order = shuffle(rand, [...clues.keys()])
    // đề dễ giữ lại khoảng một nửa số để dễ bắt đầu
    const keepAtLeast = level === 'easy' ? Math.round(rows * cols * 0.5) : 0
    let remaining = clues.length
    for (const i of order) {
      if (remaining <= keepAtLeast) break
      const k = clues[i]
      clues[i] = -1
      if (ok(clues)) remaining--
      else clues[i] = k
    }
    return { rows, cols, clues, solution }
  }
}
