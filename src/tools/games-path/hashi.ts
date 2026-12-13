/**
 * Hashiwokakero (nối cầu): hình học, bộ giải và bộ tạo đề.
 *
 * Luật: nối các đảo bằng cầu thẳng ngang / dọc; giữa hai đảo có 0, 1 hoặc 2 cầu; cầu không cắt nhau, không đi
 * xuyên qua đảo; số trên đảo = tổng số cầu nối vào đảo đó; mọi đảo phải liền thành một khối.
 *
 * Bộ giải: mỗi cặp đảo nhìn thấy nhau là một biến 0..2 (giữ cận dưới / cận trên). Lan truyền: tổng của từng đảo,
 * cầu cắt nhau, đồ thị các cầu còn có thể có phải liên thông, không được tạo một nhóm đảo "khép kín" tách khỏi
 * phần còn lại. Sau đó quay lui. Mức suy luận (chỉ lan truyền / thêm thử một bước / tìm kiếm đầy đủ) dùng để
 * xếp độ khó.
 *
 * Bộ tạo đề: mọc dần các đảo từ một đảo ban đầu (mỗi đảo mới nối bằng 1–2 cầu vào một đảo cũ, không cắt cầu
 * nào), thêm vài cầu tạo vòng, ghi số rồi giữ đề chỉ khi bộ giải xác nhận có đúng một lời giải.
 */
import { Budget, randInt, type Rand } from './rng.ts'

export interface HashiIsland {
  r: number
  c: number
  n: number
}

export interface HashiLink {
  a: number
  b: number
  horizontal: boolean
}

export interface HashiPuzzle {
  size: number
  islands: HashiIsland[]
  /** Số cầu (0..2) trên từng cặp đảo của `hashiLinks(...)` */
  solution: number[]
}

export type HashiLevel = 'easy' | 'medium' | 'hard'

export interface HashiGeom {
  links: HashiLink[]
  /** Các cặp cắt nhau với mỗi cặp */
  crosses: number[][]
  /** Các cặp nối vào mỗi đảo */
  islandLinks: number[][]
  /** Cặp giữa hai đảo (khoá a*4096+b với a<b) */
  linkIndex: Map<number, number>
}

/** Liệt kê mọi cặp đảo nhìn thấy nhau theo hàng / cột (không có đảo nào chắn giữa). */
export function hashiGeom(size: number, islands: { r: number; c: number }[]): HashiGeom {
  const at = new Int32Array(size * size).fill(-1)
  islands.forEach((p, i) => (at[p.r * size + p.c] = i))
  const links: HashiLink[] = []
  islands.forEach((p, i) => {
    for (let c = p.c + 1; c < size; c++) {
      const j = at[p.r * size + c]
      if (j >= 0) {
        links.push({ a: i, b: j, horizontal: true })
        break
      }
    }
    for (let r = p.r + 1; r < size; r++) {
      const j = at[r * size + p.c]
      if (j >= 0) {
        links.push({ a: i, b: j, horizontal: false })
        break
      }
    }
  })
  const crosses: number[][] = links.map(() => [])
  const islandLinks: number[][] = islands.map(() => [])
  const linkIndex = new Map<number, number>()
  links.forEach((l, k) => {
    islandLinks[l.a].push(k)
    islandLinks[l.b].push(k)
    linkIndex.set(Math.min(l.a, l.b) * 4096 + Math.max(l.a, l.b), k)
  })
  for (let x = 0; x < links.length; x++) {
    const h = links[x]
    if (!h.horizontal) continue
    const row = islands[h.a].r
    const c1 = Math.min(islands[h.a].c, islands[h.b].c)
    const c2 = Math.max(islands[h.a].c, islands[h.b].c)
    for (let y = 0; y < links.length; y++) {
      const v = links[y]
      if (v.horizontal) continue
      const col = islands[v.a].c
      const r1 = Math.min(islands[v.a].r, islands[v.b].r)
      const r2 = Math.max(islands[v.a].r, islands[v.b].r)
      if (c1 < col && col < c2 && r1 < row && row < r2) {
        crosses[x].push(y)
        crosses[y].push(x)
      }
    }
  }
  return { links, crosses, islandLinks, linkIndex }
}

/** Lan truyền ràng buộc trên miền [lo, hi] của từng cặp. Sửa tại chỗ; false nếu mâu thuẫn. */
export function propagateHashi(g: HashiGeom, nums: number[], lo: Int8Array, hi: Int8Array): boolean {
  const N = nums.length
  const L = g.links.length
  const parent = new Int32Array(N)
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const sumLo = new Int32Array(N)
  for (let changed = true; changed; ) {
    changed = false
    // tổng của từng đảo
    for (let i = 0; i < N; i++) {
      let sMin = 0
      let sMax = 0
      for (const k of g.islandLinks[i]) {
        sMin += lo[k]
        sMax += hi[k]
      }
      const n = nums[i]
      if (sMin > n || sMax < n) return false
      for (const k of g.islandLinks[i]) {
        const nl = Math.max(lo[k], n - (sMax - hi[k]))
        const nh = Math.min(hi[k], n - (sMin - lo[k]))
        if (nl > nh) return false
        if (nl !== lo[k] || nh !== hi[k]) {
          sMin += nl - lo[k]
          sMax += nh - hi[k]
          lo[k] = nl
          hi[k] = nh
          changed = true
        }
      }
    }
    // cầu cắt nhau
    for (let k = 0; k < L; k++) {
      if (!lo[k]) continue
      for (const x of g.crosses[k]) {
        if (lo[x]) return false
        if (hi[x]) {
          hi[x] = 0
          changed = true
        }
      }
    }
    if (changed) continue
    // các cầu còn có thể có phải nối được mọi đảo
    for (let i = 0; i < N; i++) parent[i] = i
    let groups = N
    for (let k = 0; k < L; k++) {
      if (!hi[k]) continue
      const a = find(g.links[k].a)
      const b = find(g.links[k].b)
      if (a !== b) {
        parent[a] = b
        groups--
      }
    }
    if (groups > 1) return false
    // nhóm đảo đã chắc chắn nối với nhau
    for (let i = 0; i < N; i++) parent[i] = i
    for (let k = 0; k < L; k++) {
      if (!lo[k]) continue
      const a = find(g.links[k].a)
      const b = find(g.links[k].b)
      if (a !== b) parent[a] = b
    }
    sumLo.fill(0)
    for (let k = 0; k < L; k++) {
      sumLo[g.links[k].a] += lo[k]
      sumLo[g.links[k].b] += lo[k]
    }
    // gom: số đảo và số đảo còn thiếu cầu của mỗi nhóm
    const members = new Int32Array(N)
    const hungry = new Int32Array(N)
    for (let i = 0; i < N; i++) {
      const r = find(i)
      members[r]++
      if (sumLo[i] < nums[i]) hungry[r]++
    }
    for (let i = 0; i < N; i++) {
      if (members[i] && members[i] < N && hungry[i] === 0) return false
    }
    // thêm cầu ở mức cao nhất mà làm một nhóm khép kín (đủ cầu hết) tách khỏi phần còn lại → không được
    for (let k = 0; k < L; k++) {
      if (lo[k] === hi[k]) continue
      const { a, b } = g.links[k]
      const ra = find(a)
      const rb = find(b)
      const d = hi[k] - lo[k]
      const size = ra === rb ? members[ra] : members[ra] + members[rb]
      if (size >= N) continue
      // số đảo còn thiếu sau khi thêm d cầu vào cặp này
      let h = ra === rb ? hungry[ra] : hungry[ra] + hungry[rb]
      if (sumLo[a] < nums[a] && sumLo[a] + d >= nums[a]) h--
      if (sumLo[b] < nums[b] && sumLo[b] + d >= nums[b]) h--
      if (h === 0) {
        hi[k]--
        changed = true
      }
    }
  }
  return true
}

function lookaheadHashi(g: HashiGeom, nums: number[], lo: Int8Array, hi: Int8Array): boolean {
  for (let progress = true; progress; ) {
    progress = false
    for (let k = 0; k < g.links.length; k++) {
      if (lo[k] === hi[k]) continue
      for (let v = lo[k]; v <= hi[k]; v++) {
        const l2 = lo.slice()
        const h2 = hi.slice()
        l2[k] = v
        h2[k] = v
        if (propagateHashi(g, nums, l2, h2)) continue
        // giá trị v dẫn tới mâu thuẫn: thu hẹp miền (chỉ cắt được ở hai đầu)
        if (v === lo[k]) lo[k]++
        else if (v === hi[k]) hi[k]--
        else continue
        if (!propagateHashi(g, nums, lo, hi)) return false
        progress = true
        break
      }
    }
  }
  return true
}

/** Giải được chỉ bằng suy luận ở mức `level` (0 = lan truyền, 1 = thêm thử một bước)? */
export function hashiSolvableBy(g: HashiGeom, nums: number[], level: 0 | 1): boolean {
  const lo = new Int8Array(g.links.length)
  const hi = new Int8Array(g.links.length).fill(2)
  if (!propagateHashi(g, nums, lo, hi)) return false
  if (level === 1 && !lookaheadHashi(g, nums, lo, hi)) return false
  for (let k = 0; k < lo.length; k++) if (lo[k] !== hi[k]) return false
  return true
}

class Abort extends Error {}

export interface HashiSolveResult {
  count: number
  solution: number[] | null
  aborted: boolean
}

export function solveHashi(g: HashiGeom, nums: number[], limit = 2, budget = new Budget(100_000)): HashiSolveResult {
  let count = 0
  let solution: number[] | null = null
  const rec = (lo: Int8Array, hi: Int8Array): void => {
    if (budget.tick()) throw new Abort()
    if (!propagateHashi(g, nums, lo, hi)) return
    let pick = -1
    let bestScore = Infinity
    for (let k = 0; k < lo.length; k++) {
      if (lo[k] === hi[k]) continue
      // miền hẹp trước; cùng miền thì chọn cặp có đảo ít lựa chọn
      const { a, b } = g.links[k]
      const score = (hi[k] - lo[k]) * 100 + Math.min(g.islandLinks[a].length, g.islandLinks[b].length)
      if (score < bestScore) {
        bestScore = score
        pick = k
      }
    }
    if (pick < 0) {
      // propagateHashi đã bảo đảm tổng đúng, không cắt nhau và liền một khối
      count++
      solution ??= Array.from(lo)
      return
    }
    for (let v = hi[pick]; v >= lo[pick]; v--) {
      const l2 = lo.slice()
      const h2 = hi.slice()
      l2[pick] = v
      h2[pick] = v
      rec(l2, h2)
      if (count >= limit) return
    }
  }
  try {
    rec(new Int8Array(g.links.length), new Int8Array(g.links.length).fill(2))
  } catch (e) {
    if (e instanceof Abort) return { count, solution, aborted: true }
    throw e
  }
  return { count, solution, aborted: false }
}

const DIRS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const

const DENSITY: Record<HashiLevel, number> = { easy: 0.17, medium: 0.21, hard: 0.24 }

/** Một lần thử dựng đảo + cầu ngẫu nhiên. */
function randomLayout(size: number, level: HashiLevel, rand: Rand): { islands: HashiIsland[]; bridges: Map<number, number> } {
  const n = size * size
  const island = new Int32Array(n).fill(-1)
  /** 1 = có cầu ngang đi qua, 2 = cầu dọc */
  const span = new Uint8Array(n)
  const pos: { r: number; c: number }[] = []
  const bridges = new Map<number, number>()
  const key = (a: number, b: number) => Math.min(a, b) * 4096 + Math.max(a, b)
  const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < size && c < size
  const touchesIsland = (r: number, c: number) =>
    DIRS.some(([dr, dc]) => inside(r + dr, c + dc) && island[(r + dr) * size + c + dc] >= 0)
  const add = (r: number, c: number) => {
    island[r * size + c] = pos.length
    pos.push({ r, c })
  }
  const lay = (i: number, j: number, count: number) => {
    const a = pos[i]
    const b = pos[j]
    const horizontal = a.r === b.r
    if (horizontal) for (let c = Math.min(a.c, b.c) + 1; c < Math.max(a.c, b.c); c++) span[a.r * size + c] = 1
    else for (let r = Math.min(a.r, b.r) + 1; r < Math.max(a.r, b.r); r++) span[r * size + a.c] = 2
    bridges.set(key(i, j), count)
  }
  const bridgeCount = () => (rand() < (level === 'easy' ? 0.45 : 0.35) ? 2 : 1)
  add(1 + randInt(rand, size - 2), 1 + randInt(rand, size - 2))
  const target = Math.round(n * DENSITY[level])
  const maxLen = Math.max(3, Math.round(size * 0.6))
  for (let tries = 0; pos.length < target && tries < n * 40; tries++) {
    const i = randInt(rand, pos.length)
    const [dr, dc] = DIRS[randInt(rand, 4)]
    const want = 2 + randInt(rand, maxLen - 1)
    const { r, c } = pos[i]
    let ok = true
    for (let s = 1; s < want; s++) {
      const rr = r + dr * s
      const cc = c + dc * s
      if (!inside(rr, cc) || island[rr * size + cc] >= 0 || span[rr * size + cc]) {
        ok = false
        break
      }
    }
    const rr = r + dr * want
    const cc = c + dc * want
    if (!ok || !inside(rr, cc) || island[rr * size + cc] >= 0 || span[rr * size + cc] || touchesIsland(rr, cc)) continue
    add(rr, cc)
    lay(i, pos.length - 1, bridgeCount())
  }
  // thêm vài cầu giữa các đảo đã nhìn thấy nhau để tạo vòng
  const geom = hashiGeom(size, pos)
  for (const l of geom.links) {
    if (bridges.has(key(l.a, l.b)) || rand() > 0.3) continue
    const a = pos[l.a]
    const b = pos[l.b]
    let free = true
    if (l.horizontal) for (let c = Math.min(a.c, b.c) + 1; c < Math.max(a.c, b.c) && free; c++) free = !span[a.r * size + c]
    else for (let r = Math.min(a.r, b.r) + 1; r < Math.max(a.r, b.r) && free; r++) free = !span[r * size + a.c]
    if (free) lay(l.a, l.b, bridgeCount())
  }
  const islands = pos.map((p) => ({ ...p, n: 0 }))
  for (const [k, v] of bridges) {
    islands[Math.floor(k / 4096)].n += v
    islands[k % 4096].n += v
  }
  return { islands, bridges }
}

/** Tạo một đề có đúng một lời giải. */
export function generateHashi(size: number, level: HashiLevel, rand: Rand): HashiPuzzle {
  let fallback: HashiPuzzle | null = null
  for (let attempt = 0; ; attempt++) {
    const { islands, bridges } = randomLayout(size, level, rand)
    if (islands.length < Math.round(size * size * DENSITY[level] * 0.7)) continue
    const g = hashiGeom(size, islands)
    const nums = islands.map((p) => p.n)
    const solution = g.links.map((l) => bridges.get(Math.min(l.a, l.b) * 4096 + Math.max(l.a, l.b)) ?? 0)
    const basic = hashiSolvableBy(g, nums, 0)
    let fits: boolean
    if (level === 'easy') fits = basic
    else {
      const res = solveHashi(g, nums, 2, new Budget(20_000))
      if (res.aborted || res.count !== 1) continue
      const look = basic || hashiSolvableBy(g, nums, 1)
      fits = level === 'medium' ? look && !basic : !look
      fallback ??= { size, islands, solution }
    }
    if (fits) return { size, islands, solution }
    // không gặp đúng mức sau nhiều lần thì nhận đề duy nhất gần nhất
    if (attempt > 300 && fallback) return fallback
  }
}
