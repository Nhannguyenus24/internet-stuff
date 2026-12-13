/**
 * Sinh câu đố có DUY NHẤT một lời giải (kiểm tra bằng solver.ts). Chạy trong Web Worker (worker.ts),
 * nhưng thuần TypeScript nên cũng chạy được trong node để kiểm thử.
 */
import { makeRng, randInt, shuffle, type Cage, type Kind, type Level, type Op, type Puzzle, type Rng, visibleCount, clueLine } from './model.ts'
import { randomGrid, solve, type Model, type SolveResult } from './solver.ts'

export interface GenOptions {
  kind: Kind
  n: number
  level: Level
  hideOps?: boolean
  seed?: number
}

const toModel = (p: Puzzle): Model => ({
  n: p.n,
  box: p.box,
  givens: p.givens,
  cages: p.cages,
  distinctCages: p.distinctCages,
  hideOps: p.hideOps,
  thermos: p.thermos,
  clues: p.clues,
})

export const check = (p: Puzzle, maxNodes = 60_000): SolveResult => solve(toModel(p), { limit: 2, maxNodes })

function orthNeighbors(n: number, i: number): number[] {
  const r = Math.floor(i / n)
  const c = i % n
  const out: number[] = []
  if (r > 0) out.push(i - n)
  if (r < n - 1) out.push(i + n)
  if (c > 0) out.push(i - 1)
  if (c < n - 1) out.push(i + 1)
  return out
}

function pickWeighted(weights: Record<number, number>, rng: Rng): number {
  const entries = Object.entries(weights).map(([k, w]) => [Number(k), w] as const)
  let x = rng() * entries.reduce((a, [, w]) => a + w, 0)
  for (const [k, w] of entries) {
    x -= w
    if (x <= 0) return k
  }
  return entries[entries.length - 1][0]
}

/** Chia lưới thành các lồng liền nhau với kích cỡ theo trọng số. */
function partition(n: number, sol: number[], rng: Rng, weights: Record<number, number>, distinct: boolean): number[][] {
  const N = n * n
  const owner = new Int32Array(N).fill(-1)
  const cages: number[][] = []
  const maxSize = Math.max(...Object.keys(weights).map(Number))
  const freeNeighbors = (i: number) => orthNeighbors(n, i).filter((j) => owner[j] < 0).length
  for (;;) {
    const free: number[] = []
    for (let i = 0; i < N; i++) if (owner[i] < 0) free.push(i)
    if (!free.length) break
    // bắt đầu từ ô "kẹt" nhất để ít sót ô lẻ
    shuffle(free, rng)
    let start = free[0]
    let best = 9
    for (const i of free) {
      const f = freeNeighbors(i)
      if (f < best) {
        best = f
        start = i
      }
    }
    const size = pickWeighted(weights, rng)
    const cage = [start]
    owner[start] = cages.length
    while (cage.length < size) {
      const cand: number[] = []
      for (const c of cage)
        for (const j of orthNeighbors(n, c))
          if (owner[j] < 0 && !cand.includes(j) && (!distinct || !cage.some((x) => sol[x] === sol[j]))) cand.push(j)
      if (!cand.length) break
      const j = cand[Math.floor(rng() * cand.length)]
      owner[j] = cages.length
      cage.push(j)
    }
    cages.push(cage)
  }
  // ô lẻ không mong muốn → nhập vào lồng bên cạnh nếu được
  if (!weights[1]) {
    for (let ci = 0; ci < cages.length; ci++) {
      const cg = cages[ci]
      if (cg.length !== 1) continue
      const nb = shuffle(orthNeighbors(n, cg[0]), rng)
      for (const j of nb) {
        const other = cages[owner[j]]
        if (other === cg || other.length >= maxSize + 1) continue
        if (distinct && other.some((x) => sol[x] === sol[cg[0]])) continue
        other.push(cg[0])
        owner[cg[0]] = owner[j]
        cages[ci] = []
        break
      }
    }
  }
  return cages.filter((c) => c.length)
}

function components(n: number, cells: number[]): number[][] {
  const left = new Set(cells)
  const out: number[][] = []
  while (left.size) {
    const first = left.values().next().value as number
    const comp = [first]
    left.delete(first)
    for (let k = 0; k < comp.length; k++)
      for (const j of orthNeighbors(n, comp[k]))
        if (left.has(j)) {
          left.delete(j)
          comp.push(j)
        }
    out.push(comp)
  }
  return out
}

// ---------- Calcudoku ----------

function calcOp(cells: number[], sol: number[], level: Level, rng: Rng): Cage {
  const vals = cells.map((c) => sol[c])
  if (cells.length === 1) return { cells, op: '=', target: vals[0] }
  if (cells.length === 2) {
    const hi = Math.max(...vals)
    const lo = Math.min(...vals)
    const opts: [Op, number][] = [['-', 3], ['+', level === 'easy' ? 3 : 1.5], ['×', level === 'easy' ? 0.5 : 1.5]]
    if (hi % lo === 0 && hi !== lo) opts.push(['÷', 5])
    let x = rng() * opts.reduce((a, [, w]) => a + w, 0)
    let op: Op = '-'
    for (const [o, w] of opts) {
      x -= w
      if (x <= 0) {
        op = o
        break
      }
    }
    const target = op === '-' ? hi - lo : op === '÷' ? hi / lo : op === '+' ? hi + lo : hi * lo
    return { cells, op, target }
  }
  const prod = vals.reduce((a, b) => a * b, 1)
  const mul = rng() < (level === 'easy' ? 0.3 : 0.5) && prod <= 5000
  return { cells, op: mul ? '×' : '+', target: mul ? prod : vals.reduce((a, b) => a + b, 0) }
}

const CALC_WEIGHTS: Record<Level, Record<number, number>> = {
  easy: { 1: 0.6, 2: 5, 3: 2 },
  medium: { 1: 0.3, 2: 4, 3: 3, 4: 1 },
  hard: { 1: 0.15, 2: 3, 3: 3, 4: 2, 5: 0.6 },
}

function calcudoku(o: GenOptions, rng: Rng, deadline: number): Puzzle {
  const { n, level } = o
  const hideOps = !!o.hideOps
  const sol = randomGrid(n, null, rng)
  const base = (cages: Cage[]): Puzzle => ({
    kind: 'calcudoku', n, box: null, givens: new Array(n * n).fill(0), solution: sol, cages,
    distinctCages: false, hideOps, thermos: [], clues: null, level,
  })
  let p = base([])
  for (let attempt = 0; ; attempt++) {
    p = base(partition(n, sol, rng, CALC_WEIGHTS[level], false).map((c) => calcOp(c, sol, level, rng)))
    const r = check(p)
    if (r.count === 1 && (level !== 'easy' || hideOps || r.guesses === 0)) return p
    if (Date.now() > deadline || attempt > 60) break
  }
  // Hết thời gian: tách dần ô còn mơ hồ thành ô cho sẵn cho tới khi duy nhất
  for (let guard = 0; guard < n * n; guard++) {
    const r = check(p, 400_000)
    if (r.count === 1 && (level !== 'easy' || hideOps || r.guesses === 0)) return p
    let cell: number
    if (r.count >= 2 && r.solution && r.second) {
      const diff = r.solution.map((v, i) => (v !== r.second![i] ? i : -1)).filter((i) => i >= 0)
      cell = diff[Math.floor(rng() * diff.length)]
    } else {
      const multi = p.cages.filter((c) => c.cells.length > 1)
      const cg = multi[Math.floor(rng() * multi.length)]
      cell = cg.cells[Math.floor(rng() * cg.cells.length)]
    }
    const idx = p.cages.findIndex((c) => c.cells.includes(cell))
    const rest = p.cages[idx].cells.filter((c) => c !== cell)
    const cages = p.cages.filter((_, i) => i !== idx)
    cages.push({ cells: [cell], op: '=', target: sol[cell] })
    for (const comp of components(n, rest)) cages.push(calcOp(comp, sol, level, rng))
    p = base(cages)
  }
  return p
}

// ---------- Killer Sudoku ----------

const KILLER_WEIGHTS: Record<Level, Record<number, number>> = {
  easy: { 2: 5, 3: 3, 4: 1 },
  medium: { 2: 3, 3: 4, 4: 2, 5: 0.6 },
  hard: { 2: 2, 3: 4, 4: 3, 5: 1.5, 6: 0.6 },
}

function killer(o: GenOptions, rng: Rng, deadline: number): Puzzle {
  const n = 9
  const { level } = o
  const sol = randomGrid(n, [3, 3], rng)
  const make = (cells: number[][], givens: number[]): Puzzle => ({
    kind: 'killer', n, box: [3, 3], givens, solution: sol,
    cages: cells.map((c) => ({ cells: c, op: '+', target: c.reduce((a, x) => a + sol[x], 0) })),
    distinctCages: true, hideOps: false, thermos: [], clues: null, level,
  })
  const empty = new Array(n * n).fill(0)
  const ok = (r: SolveResult) => r.count === 1 && (level !== 'easy' || r.guesses === 0)
  let cells = partition(n, sol, rng, KILLER_WEIGHTS[level], true)
  for (let attempt = 0; attempt < 30 && Date.now() < deadline - 2000; attempt++) {
    const r = check(make(cells, empty), 8_000)
    if (ok(r)) return make(cells, empty)
    cells = partition(n, sol, rng, KILLER_WEIGHTS[level], true)
  }
  // Sửa cục bộ: chẻ đôi lồng chứa ô còn mơ hồ (lồng nhỏ hơn → ít tổ hợp hơn) cho tới khi duy nhất
  for (let guard = 0; guard < 60 && Date.now() < deadline + 4000; guard++) {
    const r = check(make(cells, empty), 40_000)
    if (ok(r)) return make(cells, empty)
    let ci: number
    if (r.count >= 2 && r.solution && r.second) {
      const diff = r.solution.map((v, i) => (v !== r.second![i] ? i : -1)).filter((i) => i >= 0)
      const sizeOf = (d: number) => cells.find((c) => c.includes(d))!.length
      // ưu tiên chẻ lồng ≥ 3 ô để khỏi sinh ra quá nhiều ô lẻ
      const big = diff.filter((d) => sizeOf(d) > 2)
      const multi = big.length ? big : diff.filter((d) => sizeOf(d) > 1)
      if (!multi.length) break
      const d = multi[Math.floor(rng() * multi.length)]
      ci = cells.findIndex((c) => c.includes(d))
    } else {
      const big = Math.max(...cells.map((c) => c.length))
      if (big < 2) break
      const cand = cells.map((c, i) => (c.length === big ? i : -1)).filter((i) => i >= 0)
      ci = cand[Math.floor(rng() * cand.length)]
    }
    cells = [...cells.slice(0, ci), ...splitCage(n, cells[ci], rng), ...cells.slice(ci + 1)]
  }
  return addGivensUntil(make(cells, empty), rng, level === 'easy')
}

/** Chẻ một lồng thành các mảnh liền nhau: nửa lan từ một ô ngẫu nhiên, phần còn lại tách theo thành phần liên thông. */
function splitCage(n: number, cage: number[], rng: Rng): number[][] {
  const start = cage[Math.floor(rng() * cage.length)]
  const half = Math.max(1, Math.floor(cage.length / 2))
  const part = [start]
  const inCage = new Set(cage)
  while (part.length < half) {
    const cand = part.flatMap((c) => orthNeighbors(n, c)).filter((j) => inCage.has(j) && !part.includes(j))
    if (!cand.length) break
    part.push(cand[Math.floor(rng() * cand.length)])
  }
  return [part, ...components(n, cage.filter((c) => !part.includes(c)))]
}

/** Thêm ô cho sẵn (ưu tiên ô hai lời giải khác nhau) cho tới khi duy nhất (và không cần đoán, nếu yêu cầu). */
function addGivensUntil(p: Puzzle, rng: Rng, noGuess: boolean): Puzzle {
  const givens = [...p.givens]
  for (let guard = 0; guard < p.n * p.n; guard++) {
    const q = { ...p, givens: [...givens] }
    const r = check(q, 400_000)
    if (r.count === 1 && (!noGuess || r.guesses === 0)) return q
    let cand: number[]
    if (r.count >= 2 && r.solution && r.second) cand = r.solution.map((v, i) => (v !== r.second![i] ? i : -1)).filter((i) => i >= 0)
    else cand = givens.map((g, i) => (g ? -1 : i)).filter((i) => i >= 0)
    const cell = cand[Math.floor(rng() * cand.length)]
    givens[cell] = p.solution[cell]
  }
  return { ...p, givens: [...p.solution] }
}

/** Bỏ bớt ô cho sẵn theo thứ tự ngẫu nhiên, giữ duy nhất; dừng khi còn `keep` ô. */
function removeGivens(p: Puzzle, rng: Rng, keep: number, noGuess: boolean, deadline: number): Puzzle {
  const givens = [...p.givens]
  let count = givens.filter(Boolean).length
  for (const i of shuffle(givens.map((_, i) => i).filter((i) => givens[i]), rng)) {
    if (count <= keep || Date.now() > deadline) break
    const v = givens[i]
    givens[i] = 0
    const r = check({ ...p, givens })
    if (r.count === 1 && (!noGuess || r.guesses === 0)) count--
    else givens[i] = v
  }
  return { ...p, givens }
}

// ---------- Sudoku nhiệt kế ----------

const THERMO_COUNT: Record<number, Record<Level, number>> = {
  9: { easy: 7, medium: 9, hard: 11 },
  6: { easy: 4, medium: 5, hard: 6 },
}
const THERMO_KEEP: Record<number, Record<Level, number>> = {
  9: { easy: 30, medium: 22, hard: 0 },
  6: { easy: 14, medium: 9, hard: 0 },
}

function thermometers(n: number, sol: number[], count: number, rng: Rng): number[][] {
  const used = new Uint8Array(n * n)
  const segs = new Set<string>()
  const seg = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)
  const out: number[][] = []
  const maxLen = n === 9 ? 7 : 5
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const free = []
    for (let i = 0; i < n * n; i++) if (!used[i] && sol[i] <= n - 2) free.push(i)
    if (!free.length) break
    const start = free[Math.floor(rng() * free.length)]
    const path = [start]
    const want = randInt(rng, 3, maxLen)
    while (path.length < want) {
      const cur = path[path.length - 1]
      const r = Math.floor(cur / n)
      const c = cur % n
      const cand: number[] = []
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const rr = r + dr
          const cc = c + dc
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue
          const j = rr * n + cc
          if (used[j] || path.includes(j) || sol[j] <= sol[cur]) continue
          // không cho hai ống chéo cắt nhau
          if (dr && dc && segs.has(seg(r * n + cc, rr * n + c))) continue
          // bước nhỏ giúp nhiệt kế dài hơn
          const weight = sol[j] - sol[cur] <= 2 ? 3 : 1
          for (let w = 0; w < weight; w++) cand.push(j)
        }
      if (!cand.length) break
      const j = cand[Math.floor(rng() * cand.length)]
      segs.add(seg(cur, j))
      path.push(j)
    }
    if (path.length < 3) continue
    path.forEach((i) => (used[i] = 1))
    out.push(path)
  }
  return out
}

function thermo(o: GenOptions, rng: Rng, deadline: number): Puzzle {
  const n = o.n === 6 ? 6 : 9
  const box: [number, number] = n === 9 ? [3, 3] : [3, 2]
  const sol = randomGrid(n, box, rng)
  const p: Puzzle = {
    kind: 'thermo', n, box, givens: [...sol], solution: sol, cages: [], distinctCages: false, hideOps: false,
    thermos: thermometers(n, sol, THERMO_COUNT[n][o.level], rng), clues: null, level: o.level,
  }
  return removeGivens(p, rng, THERMO_KEEP[n][o.level], o.level === 'easy', deadline)
}

// ---------- Skyscrapers ----------

const SKY_KEEP: Record<Level, number> = { easy: 0.75, medium: 0.5, hard: 0 }

function skyscrapers(o: GenOptions, rng: Rng, deadline: number): Puzzle {
  const n = o.n
  const sol = randomGrid(n, null, rng)
  const clues = Array.from({ length: 4 * n }, (_, k) => visibleCount(clueLine(n, k).map((i) => sol[i])))
  let p: Puzzle = {
    kind: 'skyscrapers', n, box: null, givens: new Array(n * n).fill(0), solution: sol, cages: [],
    distinctCages: false, hideOps: false, thermos: [], clues, level: o.level,
  }
  p = addGivensUntil(p, rng, o.level === 'easy')
  const keep = Math.ceil(SKY_KEEP[o.level] * 4 * n)
  const cl = [...clues]
  let count = cl.length
  for (const k of shuffle(cl.map((_, k) => k), rng)) {
    if (count <= keep || Date.now() > deadline) break
    const v = cl[k]
    cl[k] = 0
    const r = check({ ...p, clues: cl })
    if (r.count === 1 && (o.level !== 'easy' || r.guesses === 0)) count--
    else cl[k] = v
  }
  // bỏ các ô cho sẵn đã thành thừa
  return removeGivens({ ...p, clues: cl }, rng, 0, o.level === 'easy', deadline + 2000)
}

export function generate(o: GenOptions, budgetMs = 6000): Puzzle {
  const seed = o.seed ?? Math.floor(Math.random() * 2 ** 32)
  const rng = makeRng(seed)
  const deadline = Date.now() + budgetMs
  switch (o.kind) {
    case 'calcudoku':
      return calcudoku(o, rng, deadline)
    case 'killer':
      return killer(o, rng, deadline)
    case 'thermo':
      return thermo(o, rng, deadline)
    case 'skyscrapers':
      return skyscrapers(o, rng, deadline)
  }
}
