/**
 * Star Battle: lưới n×n chia thành n vùng; mỗi hàng, mỗi cột, mỗi vùng có đúng k ngôi sao;
 * hai ngôi sao không được chạm nhau, kể cả chéo.
 * Bộ giải (đếm nghiệm, có giới hạn) + bộ sinh đề có nghiệm duy nhất.
 */
import { rint, shuffleInPlace } from './rand.ts'

export interface StarPuzzle {
  n: number
  /** Số sao mỗi hàng / cột / vùng */
  k: number
  /** Mã vùng của từng ô (n*n phần tử, 0…n-1) */
  regions: number[]
  /** Các ô có sao trong lời giải, tăng dần */
  solution: number[]
}

/** 8 ô xung quanh mỗi ô. */
export function kingNeighbors(n: number): number[][] {
  const out: number[][] = []
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const list: number[] = []
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const rr = r + dr
          const cc = c + dc
          if (rr >= 0 && rr < n && cc >= 0 && cc < n) list.push(rr * n + cc)
        }
      out.push(list)
    }
  return out
}

/** Danh sách đơn vị (hàng, cột, vùng) — mỗi đơn vị là mảng ô. */
export function starUnits(n: number, regions: readonly number[]): number[][] {
  const units: number[][] = []
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c))
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c))
  const reg: number[][] = Array.from({ length: n }, () => [])
  regions.forEach((g, i) => reg[g].push(i))
  units.push(...reg)
  return units
}

export interface SolveResult {
  count: number
  /** Tối đa 2 nghiệm đầu tiên tìm được (mảng ô có sao) */
  solutions: number[][]
}

/**
 * Đếm nghiệm (dừng khi đạt `cap`). Suy luận: đơn vị đủ sao → các ô còn lại trống; số ô còn mở vừa đủ → tất cả là sao;
 * sao → 8 ô xung quanh trống. Còn lại thì rẽ nhánh ở đơn vị ít ô mở nhất.
 */
export function solveStars(n: number, k: number, regions: readonly number[], cap = 2): SolveResult {
  const N = n * n
  const nb = kingNeighbors(n)
  const units = starUnits(n, regions)
  const unitsOf: number[][] = Array.from({ length: N }, () => [])
  units.forEach((u, i) => u.forEach((c) => unitsOf[c].push(i)))
  const solutions: number[][] = []
  let count = 0

  const place = (st: Int8Array, c: number): boolean => {
    if (st[c] === 0) return false
    st[c] = 1
    for (const x of nb[c]) {
      if (st[x] === 1) return false
      st[x] = 0
    }
    return true
  }

  const propagate = (st: Int8Array): boolean => {
    let changed = true
    while (changed) {
      changed = false
      for (const u of units) {
        let stars = 0
        let unk = 0
        for (const c of u) {
          if (st[c] === 1) stars++
          else if (st[c] === -1) unk++
        }
        if (stars > k || stars + unk < k) return false
        if (!unk) continue
        if (stars === k) {
          for (const c of u) if (st[c] === -1) st[c] = 0
          changed = true
        } else if (stars + unk === k) {
          for (const c of u) if (st[c] === -1 && !place(st, c)) return false
          changed = true
        }
      }
    }
    return true
  }

  const search = (st: Int8Array) => {
    if (count >= cap) return
    if (!propagate(st)) return
    let best = -1
    let bestUnk = Infinity
    for (let i = 0; i < units.length; i++) {
      let stars = 0
      let unk = 0
      for (const c of units[i]) {
        if (st[c] === 1) stars++
        else if (st[c] === -1) unk++
      }
      if (unk && stars < k && unk < bestUnk) {
        bestUnk = unk
        best = i
      }
    }
    if (best < 0) {
      // Không còn ô mở nào ở đơn vị thiếu sao → mọi đơn vị đủ k sao (propagate đã kiểm tra)
      count++
      if (solutions.length < 2) {
        const sol: number[] = []
        for (let i = 0; i < N; i++) if (st[i] === 1) sol.push(i)
        solutions.push(sol)
      }
      return
    }
    const cell = units[best].find((c) => st[c] === -1)!
    const a = st.slice()
    if (place(a, cell)) search(a)
    const b = st.slice()
    b[cell] = 0
    search(b)
  }

  search(new Int8Array(N).fill(-1))
  return { count, solutions }
}

/** Một cách đặt sao ngẫu nhiên hợp lệ theo hàng/cột/không chạm nhau (chưa có vùng). */
function randomStars(n: number, k: number): number[] | null {
  const colCount = new Array<number>(n).fill(0)
  const rows: number[][] = []
  const combos: number[][] = []
  const build = (start: number, cur: number[]) => {
    if (cur.length === k) {
      combos.push([...cur])
      return
    }
    for (let c = start; c < n; c++) {
      if (cur.length && c - cur[cur.length - 1] < 2) continue
      cur.push(c)
      build(c + 1, cur)
      cur.pop()
    }
  }
  build(0, [])
  let budget = 20000
  const go = (r: number): boolean => {
    if (r === n) return true
    if (--budget < 0) return false
    const prev = r ? rows[r - 1] : []
    for (const combo of shuffleInPlace([...combos])) {
      if (combo.some((c) => colCount[c] >= k || prev.some((p) => Math.abs(p - c) <= 1))) continue
      combo.forEach((c) => colCount[c]++)
      // Cột còn thiếu sao phải còn đủ hàng (sao trong cùng cột cách nhau ≥ 2 hàng)
      const left = n - r - 1
      const ok = colCount.every((v, c) => k - v <= (combo.includes(c) ? Math.floor(left / 2) : Math.ceil(left / 2)))
      if (ok) {
        rows.push(combo)
        if (go(r + 1)) return true
        rows.pop()
      }
      combo.forEach((c) => colCount[c]--)
    }
    return false
  }
  if (!go(0)) return null
  return rows.flatMap((cols, r) => cols.map((c) => r * n + c)).sort((a, b) => a - b)
}

const orth = (n: number, i: number): number[] => {
  const r = Math.floor(i / n)
  const c = i % n
  const out: number[] = []
  if (r > 0) out.push(i - n)
  if (r < n - 1) out.push(i + n)
  if (c > 0) out.push(i - 1)
  if (c < n - 1) out.push(i + 1)
  return out
}

/** Loang ngẫu nhiên từ các hạt giống cho tới khi phủ kín lưới. */
function grow(n: number, seeds: number[]): number[] {
  const reg = new Array<number>(n * n).fill(-1)
  const frontier: [number, number][] = []
  seeds.forEach((s, g) => {
    reg[s] = g
    for (const x of orth(n, s)) frontier.push([x, g])
  })
  while (frontier.length) {
    const i = rint(frontier.length)
    const [cell, g] = frontier[i]
    frontier[i] = frontier[frontier.length - 1]
    frontier.pop()
    if (reg[cell] !== -1) continue
    reg[cell] = g
    for (const x of orth(n, cell)) if (reg[x] === -1) frontier.push([x, g])
  }
  return reg
}

/** Ghép 2n vùng nhỏ thành n cặp kề nhau (ghép cặp hoàn hảo, quay lui ngẫu nhiên). */
function pairUp(count: number, adj: Set<number>[]): number[] | null {
  const mate = new Array<number>(count).fill(-1)
  let budget = 50000
  const go = (): boolean => {
    if (--budget < 0) return false
    // Vùng chưa ghép có ít lựa chọn nhất
    let best = -1
    let bestOpts: number[] = []
    for (let g = 0; g < count; g++) {
      if (mate[g] !== -1) continue
      const opts = [...adj[g]].filter((h) => mate[h] === -1)
      if (best < 0 || opts.length < bestOpts.length) {
        best = g
        bestOpts = opts
      }
    }
    if (best < 0) return true
    for (const h of shuffleInPlace(bestOpts)) {
      mate[best] = h
      mate[h] = best
      if (go()) return true
      mate[best] = -1
      mate[h] = -1
    }
    return false
  }
  return go() ? mate : null
}

function initialRegions(n: number, k: number, stars: number[]): number[] | null {
  if (k === 1) return grow(n, stars)
  const small = grow(n, stars)
  const adj: Set<number>[] = Array.from({ length: stars.length }, () => new Set())
  for (let i = 0; i < n * n; i++)
    for (const x of orth(n, i)) if (small[x] !== small[i]) adj[small[i]].add(small[x])
  const mate = pairUp(stars.length, adj)
  if (!mate) return null
  const id = new Array<number>(stars.length).fill(-1)
  let next = 0
  for (let g = 0; g < stars.length; g++) {
    if (id[g] !== -1) continue
    id[g] = next
    id[mate[g]] = next
    next++
  }
  return small.map((g) => id[g])
}

function connectedWithout(n: number, reg: number[], g: number, removed: number): boolean {
  const cells: number[] = []
  for (let i = 0; i < reg.length; i++) if (reg[i] === g && i !== removed) cells.push(i)
  if (!cells.length) return false
  const seen = new Set<number>([cells[0]])
  const stack = [cells[0]]
  while (stack.length) {
    const c = stack.pop()!
    for (const x of orth(n, c)) if (x !== removed && reg[x] === g && !seen.has(x)) {
      seen.add(x)
      stack.push(x)
    }
  }
  return seen.size === cells.length
}

/**
 * Sinh đề: đặt sao ngẫu nhiên → vùng loang quanh sao → leo đồi: chuyển từng ô biên sang vùng bên cạnh
 * (giữ nguyên số sao mỗi vùng và tính liền mạch), nhận thay đổi nếu số nghiệm không tăng, tới khi còn đúng 1 nghiệm.
 */
export function generateStarBattle(n: number, k: number): StarPuzzle {
  const CAP = 12
  const minSize = k === 1 ? 2 : 4
  for (;;) {
    const stars = randomStars(n, k)
    if (!stars) continue
    const reg = initialRegions(n, k, stars)
    if (!reg) continue
    const isStar = new Set(stars)
    let res = solveStars(n, k, reg, CAP)
    const size = new Array<number>(n).fill(0)
    reg.forEach((g) => size[g]++)
    for (let iter = 0; iter < 1500 && res.count > 1; iter++) {
      // Ô khác nhau giữa lời giải dự định và một nghiệm lạ: ưu tiên sửa quanh đó
      const alt = res.solutions.find((s) => s.some((c) => !isStar.has(c))) ?? res.solutions[1]
      const diff = alt.filter((c) => !isStar.has(c))
      let cell: number
      if (diff.length && Math.random() < 0.75) {
        const d = diff[rint(diff.length)]
        const near = [d, ...kingNeighbors(n)[d]].filter((x) => !isStar.has(x))
        cell = near[rint(near.length)]
      } else cell = rint(n * n)
      if (isStar.has(cell)) continue
      const from = reg[cell]
      const targets = [...new Set(orth(n, cell).map((x) => reg[x]).filter((g) => g !== from))]
      if (!targets.length || size[from] - 1 < minSize) continue
      if (!connectedWithout(n, reg, from, cell)) continue
      const to = targets[rint(targets.length)]
      reg[cell] = to
      const next = solveStars(n, k, reg, CAP)
      if (next.count >= 1 && next.count <= res.count) {
        res = next
        size[from]--
        size[to]++
      } else reg[cell] = from
    }
    if (res.count === 1) return { n, k, regions: reg, solution: stars }
  }
}
