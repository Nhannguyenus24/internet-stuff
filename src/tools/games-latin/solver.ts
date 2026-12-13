/**
 * Bộ giải ràng buộc chung: miền giá trị của mỗi ô là một mặt nạ bit (bit v = còn khả năng điền v).
 * Lan truyền: ô đơn / số ẩn duy nhất trong hàng-cột-khối, liệt kê lồng (tổng, tích, hiệu, thương),
 * cận trên-dưới theo nhiệt kế, liệt kê dãy theo gợi ý Skyscrapers. Rồi tìm kiếm quay lui chọn ô ít khả năng nhất.
 * Dùng để kiểm tra lời giải duy nhất khi sinh câu đố và để sinh lưới đáp án ngẫu nhiên.
 */
import { buildUnits, clueLine, shuffle, visibleCount, type Cage, type Op, type Rng } from './model.ts'

export interface Model {
  n: number
  box: [number, number] | null
  givens: number[]
  cages: Cage[]
  distinctCages: boolean
  hideOps: boolean
  thermos: number[][]
  clues: number[] | null
}

export interface SolveResult {
  /** Số lời giải tìm được (dừng ở `limit`); -1 = hết ngân sách trước khi kết luận */
  count: number
  solution: number[] | null
  /** Lời giải thứ hai (nếu có) — giúp bộ sinh biết ô nào còn mơ hồ */
  second: number[] | null
  /** Số lần phải đoán (nhánh) — 0 nghĩa là giải được chỉ bằng suy luận */
  guesses: number
}

const popcount = (x: number) => {
  let c = 0
  while (x) {
    x &= x - 1
    c++
  }
  return c
}
const lowBit = (x: number) => 31 - Math.clz32(x & -x)
const highBit = (x: number) => 31 - Math.clz32(x)

interface CageInfo {
  idx: number
  cells: number[]
  target: number
  op: Op
  hidden: boolean
  /** Với mỗi vị trí i: các vị trí j < i phải khác giá trị */
  mustDiffer: number[][]
}

interface LineInfo {
  cells: number[]
  front: number
  back: number
}

export function solve(m: Model, opts: { limit?: number; rng?: Rng; maxNodes?: number } = {}): SolveResult {
  const { n, givens } = m
  const limit = opts.limit ?? 2
  const maxNodes = opts.maxNodes ?? 200_000
  const rng = opts.rng
  const N = n * n
  const full = ((1 << (n + 1)) - 1) & ~1
  const units = buildUnits(n, m.box)
  const peers: number[][] = Array.from({ length: N }, () => [])
  {
    const sets = Array.from({ length: N }, () => new Set<number>())
    for (const u of units) for (const a of u) for (const b of u) if (a !== b) sets[a].add(b)
    sets.forEach((s, i) => (peers[i] = [...s]))
  }

  const unitOf: number[][] = Array.from({ length: N }, () => [])
  units.forEach((u, ui) => u.forEach((c) => unitOf[c].push(ui)))
  const shareUnit = (a: number, b: number) => unitOf[a].some((u) => unitOf[b].includes(u))
  const info = (idx: number, cells: number[], target: number, op: Op, hidden: boolean, distinct: boolean): CageInfo => ({
    idx,
    cells,
    target,
    op,
    hidden,
    mustDiffer: cells.map((a, i) =>
      cells
        .slice(0, i)
        .map((_, j) => j)
        .filter((j) => distinct || shareUnit(cells[j], a)),
    ),
  })
  const cages: CageInfo[] = m.cages.map((cg, idx) => info(idx, cg.cells, cg.target, cg.op, m.hideOps && cg.cells.length > 1, m.distinctCages))
  if (m.cages.length) addInniesOuties()

  /**
   * Quy tắc "45" (innies / outies): một vùng gồm k hàng (cột, khối) có tổng k·n(n+1)/2 và tích (n!)^k.
   * Trừ đi các lồng nằm trọn trong vùng → các ô còn lại có tổng/tích biết trước; tương tự với phần thò ra ngoài.
   * Mỗi ràng buộc suy ra được thêm vào như một lồng ảo (khác nhau khi chung hàng/cột/khối).
   */
  function addInniesOuties() {
    const cageOf = new Int32Array(N).fill(-1)
    m.cages.forEach((cg, i) => cg.cells.forEach((c) => (cageOf[c] = i)))
    if (cageOf.some((x) => x < 0)) return
    const regions: number[][] = []
    const span = (f: (a: number, b: number) => number) => {
      for (let len = 1; len <= Math.min(3, n - 1); len++)
        for (let s0 = 0; s0 + len <= n; s0++) {
          const cells: number[] = []
          for (let a = s0; a < s0 + len; a++) for (let b = 0; b < n; b++) cells.push(f(a, b))
          regions.push(cells)
        }
    }
    span((r, c) => r * n + c)
    span((c, r) => r * n + c)
    if (m.box) units.slice(2 * n).forEach((u) => regions.push(u))
    let fact = 1
    for (let v = 2; v <= n; v++) fact *= v
    const known = (cg: Cage, op: '+' | '×') => cg.op === '=' || (!m.hideOps && cg.op === op)
    const seen = new Set<string>()
    for (const reg of regions) {
      const inReg = new Set(reg)
      const k = reg.length / n
      const touched = [...new Set(reg.map((c) => cageOf[c]))].map((i) => m.cages[i])
      const inside = touched.filter((cg) => cg.cells.every((c) => inReg.has(c)))
      const innerCells = reg.filter((c) => !inside.some((cg) => cg.cells.includes(c)))
      const outerCells = touched.flatMap((cg) => cg.cells.filter((c) => !inReg.has(c)))
      for (const op of ['+', '×'] as const) {
        const total = op === '+' ? (k * n * (n + 1)) / 2 : fact ** k
        const add = (cells: number[], target: number) => {
          if (cells.length < 1 || cells.length > 6 || !Number.isInteger(target) || target <= 0) return
          const key = `${op}:${[...cells].sort((a, b) => a - b).join(',')}`
          if (seen.has(key)) return
          seen.add(key)
          cages.push(info(cages.length, cells, target, cells.length === 1 ? '=' : op, false, false))
        }
        if (inside.every((cg) => known(cg, op))) {
          const part = inside.reduce((a, cg) => (op === '+' ? a + cg.target : a * cg.target), op === '+' ? 0 : 1)
          add(innerCells, op === '+' ? total - part : total / part)
        }
        if (touched.every((cg) => known(cg, op))) {
          const all = touched.reduce((a, cg) => (op === '+' ? a + cg.target : a * cg.target), op === '+' ? 0 : 1)
          add(outerCells, op === '+' ? all - total : all / total)
        }
      }
    }
  }

  const lines: LineInfo[] = []
  if (m.clues) {
    for (let k = 0; k < 2 * n; k++) {
      // k < n: cột k (trên ↔ dưới); k ≥ n: hàng k−n (phải ↔ trái) — ghép hai gợi ý cùng một dãy
      const a = k < n ? k : n + (k - n)
      const b = k < n ? 2 * n + k : 3 * n + (k - n)
      const front = m.clues[a]
      const back = m.clues[b]
      if (front || back) lines.push({ cells: clueLine(n, a), front, back })
    }
  }

  const memo = new Map<string, number[] | null>()
  const memoGet = (key: string) => memo.get(key)
  const memoSet = (key: string, v: number[] | null) => {
    if (memo.size > 200_000) memo.clear()
    memo.set(key, v)
  }

  /** Các giá trị còn khả thi cho từng ô của lồng, hoặc null nếu lồng vô nghiệm. */
  function cageSupport(cg: CageInfo, dom: Uint16Array): number[] | null {
    const k = cg.cells.length
    const ds = cg.cells.map((c) => dom[c])
    const key = `c${cg.idx}:${ds.join(',')}`
    const hit = memoGet(key)
    if (hit !== undefined) return hit
    const sup = new Array<number>(k).fill(0)
    const vals = new Array<number>(k).fill(0)
    // cận cho phép cộng: tổng min / max các ô còn lại
    const sufMin = new Array<number>(k + 1).fill(0)
    const sufMax = new Array<number>(k + 1).fill(0)
    for (let i = k - 1; i >= 0; i--) {
      sufMin[i] = sufMin[i + 1] + lowBit(ds[i])
      sufMax[i] = sufMax[i + 1] + highBit(ds[i])
    }
    const t = cg.target
    const ops: Op[] = cg.hidden ? (k === 2 ? ['+', '-', '×', '÷'] : ['+', '×']) : [cg.op]
    const canSum = ops.includes('+')
    const canMul = ops.includes('×')
    const onlySumMul = !ops.includes('-') && !ops.includes('÷') && cg.op !== '='
    let done = false
    const rec = (i: number, sum: number, prod: number) => {
      if (done) return
      if (i === k) {
        let ok = false
        for (const o of ops) {
          if (o === '+' && sum === t) ok = true
          else if (o === '×' && prod === t) ok = true
          else if (o === '-' && Math.abs(vals[0] - vals[1]) === t) ok = true
          else if (o === '÷' && (vals[0] === vals[1] * t || vals[1] === vals[0] * t)) ok = true
          else if (o === '=' && vals[0] === t) ok = true
          if (ok) break
        }
        if (!ok) return
        let all = true
        for (let j = 0; j < k; j++) {
          sup[j] |= 1 << vals[j]
          if (sup[j] !== ds[j]) all = false
        }
        if (all) done = true
        return
      }
      if (onlySumMul) {
        const sumOk = canSum && sum + sufMin[i] <= t && sum + sufMax[i] >= t
        const mulOk = canMul && t % prod === 0
        if (!sumOk && !mulOk) return
      }
      let d = ds[i]
      while (d) {
        const v = lowBit(d)
        d &= d - 1
        let clash = false
        for (const j of cg.mustDiffer[i])
          if (vals[j] === v) {
            clash = true
            break
          }
        if (clash) continue
        vals[i] = v
        rec(i + 1, sum + v, prod * v)
      }
    }
    rec(0, 0, 1)
    const res = sup.some((s) => s === 0) ? null : sup
    memoSet(key, res)
    return res
  }

  /** Liệt kê các hoán vị của dãy khớp gợi ý hai đầu, trả về các giá trị khả thi từng vị trí. */
  function lineSupport(li: number, dom: Uint16Array): number[] | null {
    const L = lines[li]
    const ds = L.cells.map((c) => dom[c])
    const key = `l${li}:${ds.join(',')}`
    const hit = memoGet(key)
    if (hit !== undefined) return hit
    const sup = new Array<number>(n).fill(0)
    const vals = new Array<number>(n).fill(0)
    let done = false
    const rec = (i: number, used: number, max: number, seen: number) => {
      if (done) return
      if (L.front) {
        if (seen > L.front) return
        // còn bao nhiêu số lớn hơn max chưa dùng — số toà nhà nhìn thấy thêm tối đa
        const higher = popcount(full & ~used & ~((1 << (max + 1)) - 1))
        if (seen + higher < L.front) return
      }
      if (i === n) {
        if (L.back && visibleCount([...vals].reverse()) !== L.back) return
        let all = true
        for (let j = 0; j < n; j++) {
          sup[j] |= 1 << vals[j]
          if (sup[j] !== ds[j]) all = false
        }
        if (all) done = true
        return
      }
      let d = ds[i] & ~used
      while (d) {
        const v = lowBit(d)
        d &= d - 1
        vals[i] = v
        rec(i + 1, used | (1 << v), Math.max(max, v), v > max ? seen + 1 : seen)
      }
    }
    rec(0, 0, 0, 0)
    const res = sup.some((s) => s === 0) ? null : sup
    memoSet(key, res)
    return res
  }

  function propagate(dom: Uint16Array): boolean {
    let changed = true
    while (changed) {
      changed = false
      // ô đã chốt → loại khỏi các ô cùng hàng/cột/khối
      for (let i = 0; i < N; i++) {
        const d = dom[i]
        if (d === 0) return false
        if ((d & (d - 1)) === 0) {
          for (const p of peers[i])
            if (dom[p] & d) {
              dom[p] &= ~d
              if (dom[p] === 0) return false
              changed = true
            }
        }
      }
      // số chỉ còn một chỗ trong nhóm
      for (const u of units) {
        for (let v = 1; v <= n; v++) {
          const bit = 1 << v
          let where = -1
          let cnt = 0
          for (const c of u)
            if (dom[c] & bit) {
              cnt++
              where = c
              if (cnt > 1) break
            }
          if (cnt === 0) return false
          if (cnt === 1 && dom[where] !== bit) {
            dom[where] = bit
            changed = true
          }
        }
      }
      if (changed) continue
      // nhiệt kế: tăng ngặt từ bầu
      for (const th of m.thermos) {
        for (let i = 1; i < th.length; i++) {
          const lo = lowBit(dom[th[i - 1]])
          const mask = dom[th[i]] & ~((1 << (lo + 1)) - 1)
          if (mask !== dom[th[i]]) {
            if (!mask) return false
            dom[th[i]] = mask
            changed = true
          }
        }
        for (let i = th.length - 2; i >= 0; i--) {
          const hi = highBit(dom[th[i + 1]])
          const mask = dom[th[i]] & ((1 << hi) - 1)
          if (mask !== dom[th[i]]) {
            if (!mask) return false
            dom[th[i]] = mask
            changed = true
          }
        }
      }
      if (changed) continue
      for (const cg of cages) {
        const sup = cageSupport(cg, dom)
        if (!sup) return false
        cg.cells.forEach((c, j) => {
          if (sup[j] !== dom[c]) {
            dom[c] = sup[j]
            changed = true
          }
        })
      }
      if (changed) continue
      for (let li = 0; li < lines.length; li++) {
        const sup = lineSupport(li, dom)
        if (!sup) return false
        lines[li].cells.forEach((c, j) => {
          if (sup[j] !== dom[c]) {
            dom[c] = sup[j]
            changed = true
          }
        })
      }
    }
    return true
  }

  const dom = new Uint16Array(N).fill(full)
  for (let i = 0; i < N; i++) if (givens[i]) dom[i] = 1 << givens[i]

  let count = 0
  let nodes = 0
  let guesses = 0
  let aborted = false
  let solution: number[] | null = null
  let second: number[] | null = null

  const toValues = (d: Uint16Array) => Array.from(d, (x) => lowBit(x))

  function search(d: Uint16Array) {
    if (count >= limit || aborted) return
    if (++nodes > maxNodes) {
      aborted = true
      return
    }
    if (!propagate(d)) return
    let best = -1
    let bestCount = 99
    for (let i = 0; i < N; i++) {
      const c = popcount(d[i])
      if (c > 1 && c < bestCount) {
        bestCount = c
        best = i
        if (c === 2) break
      }
    }
    if (best < 0) {
      count++
      if (!solution) solution = toValues(d)
      else if (!second) second = toValues(d)
      return
    }
    const vs: number[] = []
    for (let x = d[best]; x; x &= x - 1) vs.push(lowBit(x))
    if (rng) shuffle(vs, rng)
    guesses++
    for (const v of vs) {
      const next = d.slice()
      next[best] = 1 << v
      search(next)
      if (count >= limit || aborted) return
    }
  }

  search(dom)
  return { count: aborted && count < limit ? -1 : count, solution, second, guesses }
}

/** Lưới Latin / sudoku đầy đủ ngẫu nhiên. */
export function randomGrid(n: number, box: [number, number] | null, rng: Rng): number[] {
  for (;;) {
    const res = solve(
      { n, box, givens: new Array(n * n).fill(0), cages: [], distinctCages: false, hideOps: false, thermos: [], clues: null },
      { limit: 1, rng, maxNodes: 20_000 },
    )
    if (res.solution) return res.solution
  }
}
