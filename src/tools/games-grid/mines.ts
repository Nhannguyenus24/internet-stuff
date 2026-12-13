/**
 * Dò mìn: hình học bàn (vuông, lục giác, hình xuyến), đặt mìn với lượt đầu an toàn,
 * bộ suy luận logic (luật đơn, luật tập con, liệt kê biên + tổng số mìn) và bộ sinh bàn "không cần đoán".
 */
import { rint, shuffleInPlace } from './rand.ts'

export type Topology = 'square' | 'hex' | 'torus'

/**
 * Ô láng giềng. Lục giác dùng toạ độ "odd-r": hàng lẻ lệch sang phải nửa ô.
 * Hình xuyến: mép trái nối mép phải, mép trên nối mép dưới.
 */
export function buildNeighbors(topo: Topology, w: number, h: number): number[][] {
  const out: number[][] = []
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const set = new Set<number>()
      const add = (rr: number, cc: number) => {
        if (topo === 'torus') {
          rr = (rr + h) % h
          cc = (cc + w) % w
        } else if (rr < 0 || rr >= h || cc < 0 || cc >= w) return
        const i = rr * w + cc
        if (i !== r * w + c) set.add(i)
      }
      if (topo === 'hex') {
        const d = r % 2 ? 0 : -1
        add(r - 1, c + d)
        add(r - 1, c + d + 1)
        add(r, c - 1)
        add(r, c + 1)
        add(r + 1, c + d)
        add(r + 1, c + d + 1)
      } else {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc)
      }
      out.push([...set])
    }
  return out
}

/** Số mìn xung quanh mỗi ô (-1 nếu là mìn). */
export function countNumbers(nb: number[][], mine: Uint8Array): Int8Array {
  const out = new Int8Array(nb.length)
  for (let i = 0; i < nb.length; i++) {
    if (mine[i]) {
      out[i] = -1
      continue
    }
    let k = 0
    for (const x of nb[i]) k += mine[x]
    out[i] = k
  }
  return out
}

/** Đặt mìn ngẫu nhiên, tránh ô bấm đầu (và các ô quanh nó nếu đủ chỗ — để lượt đầu mở ra một vùng). */
export function placeMines(nb: number[][], count: number, first: number): Uint8Array {
  const n = nb.length
  const zone = new Set([first, ...nb[first]])
  const avoid = n - zone.size >= count ? zone : new Set([first])
  const pool: number[] = []
  for (let i = 0; i < n; i++) if (!avoid.has(i)) pool.push(i)
  shuffleInPlace(pool)
  const mine = new Uint8Array(n)
  for (let i = 0; i < Math.min(count, pool.length); i++) mine[pool[i]] = 1
  return mine
}

/** Mở ô và loang qua các ô số 0. Trả về các ô vừa mở. */
export function floodReveal(nb: number[][], numbers: Int8Array, open: Uint8Array, start: number, blocked?: Uint8Array): number[] {
  if (open[start]) return []
  const out: number[] = []
  const stack = [start]
  open[start] = 1
  while (stack.length) {
    const c = stack.pop()!
    out.push(c)
    if (numbers[c] !== 0) continue
    for (const x of nb[c])
      if (!open[x] && !blocked?.[x]) {
        open[x] = 1
        stack.push(x)
      }
  }
  return out
}

export interface Deduction {
  safe: number[]
  mines: number[]
}

interface Constraint {
  cells: number[]
  rem: number
}

/**
 * Từ những gì người chơi thấy (ô đã mở + số của chúng, tổng số mìn), tìm ô chắc chắn an toàn / chắc chắn có mìn.
 * Không dùng vị trí mìn thật. `known` là các ô đã biết chắc có mìn (không lấy cờ của người chơi).
 */
export function deduce(nb: number[][], open: Uint8Array, numbers: Int8Array, totalMines: number, known?: Uint8Array): Deduction {
  const n = nb.length
  const mine = known ? known.slice() : new Uint8Array(n)
  const allMines: number[] = []
  for (let i = 0; i < n; i++) if (mine[i]) allMines.push(i)

  for (;;) {
    const safe = new Set<number>()
    const newMines = new Set<number>()
    const cons = constraints(nb, open, numbers, mine)
    // Luật đơn
    for (const k of cons) {
      if (k.rem === 0) k.cells.forEach((c) => safe.add(c))
      else if (k.rem === k.cells.length) k.cells.forEach((c) => newMines.add(c))
    }
    // Luật tập con: A ⊆ B → B \ A có (B.rem − A.rem) mìn
    if (!safe.size && !newMines.size) {
      const byCell = new Map<number, number[]>()
      cons.forEach((k, i) => k.cells.forEach((c) => byCell.set(c, [...(byCell.get(c) ?? []), i])))
      for (let a = 0; a < cons.length && !safe.size && !newMines.size; a++) {
        const A = cons[a]
        const setA = new Set(A.cells)
        const others = new Set(A.cells.flatMap((c) => byCell.get(c) ?? []))
        for (const b of others) {
          if (b === a) continue
          const B = cons[b]
          if (B.cells.length <= A.cells.length || !A.cells.every((c) => B.cells.includes(c))) continue
          const rest = B.cells.filter((c) => !setA.has(c))
          const m = B.rem - A.rem
          if (m === 0) rest.forEach((c) => safe.add(c))
          else if (m === rest.length) rest.forEach((c) => newMines.add(c))
        }
      }
    }
    if (!safe.size && !newMines.size) {
      const g = globalDeduce(nb, open, mine, cons, totalMines)
      g.safe.forEach((c) => safe.add(c))
      g.mines.forEach((c) => newMines.add(c))
    }
    for (const c of newMines) {
      if (!mine[c]) allMines.push(c)
      mine[c] = 1
    }
    if (safe.size || !newMines.size) return { safe: [...safe], mines: allMines }
  }
}

function constraints(nb: number[][], open: Uint8Array, numbers: Int8Array, mine: Uint8Array): Constraint[] {
  const out: Constraint[] = []
  for (let i = 0; i < nb.length; i++) {
    if (!open[i] || numbers[i] <= 0) continue
    const cells: number[] = []
    let rem = numbers[i]
    for (const x of nb[i]) {
      if (open[x]) continue
      if (mine[x]) rem--
      else cells.push(x)
    }
    if (cells.length) out.push({ cells: cells.sort((a, b) => a - b), rem })
  }
  return out
}

/** Liệt kê nghiệm của từng nhóm ô biên rồi kết hợp với tổng số mìn còn lại. */
function globalDeduce(nb: number[][], open: Uint8Array, mine: Uint8Array, cons: Constraint[], totalMines: number): Deduction {
  const n = nb.length
  const frontier = new Set(cons.flatMap((k) => k.cells))
  let interior = 0
  let remaining = totalMines
  for (let i = 0; i < n; i++) {
    if (mine[i]) remaining--
    else if (!open[i] && !frontier.has(i)) interior++
  }
  // Tách nhóm: hai ô cùng một ràng buộc thì cùng nhóm
  const parent = new Map<number, number>()
  const find = (x: number): number => {
    let p = parent.get(x)!
    while (p !== x) {
      parent.set(x, parent.get(p)!)
      x = p
      p = parent.get(x)!
    }
    return x
  }
  frontier.forEach((c) => parent.set(c, c))
  for (const k of cons) for (let i = 1; i < k.cells.length; i++) parent.set(find(k.cells[i]), find(k.cells[0]))
  const groups = new Map<number, number[]>()
  frontier.forEach((c) => {
    const root = find(c)
    groups.set(root, [...(groups.get(root) ?? []), c])
  })

  interface Comp {
    cells: number[]
    /** theo số mìn m: ô nào có thể là mìn / có thể an toàn */
    byM: Map<number, { canMine: Uint8Array; canSafe: Uint8Array }>
    exact: boolean
  }
  const comps: Comp[] = []
  for (const cells of groups.values()) comps.push(enumerate(cells, cons))

  // Tổng số mìn đạt được bởi các nhóm khác (quy hoạch động trên tập tổng)
  const sumsOf = (skip: number): Set<number> => {
    let sums = new Set([0])
    comps.forEach((cp, i) => {
      if (i === skip) return
      const next = new Set<number>()
      for (const s of sums) for (const m of cp.byM.keys()) if (s + m <= remaining) next.add(s + m)
      sums = next
    })
    return sums
  }
  const fits = (s: number) => remaining - s >= 0 && remaining - s <= interior

  const safe: number[] = []
  const mines: number[] = []
  comps.forEach((cp, i) => {
    if (!cp.exact) return
    const others = [...sumsOf(i)]
    const canMine = new Uint8Array(cp.cells.length)
    const canSafe = new Uint8Array(cp.cells.length)
    for (const [m, v] of cp.byM) {
      if (!others.some((s) => fits(s + m))) continue
      for (let j = 0; j < cp.cells.length; j++) {
        canMine[j] |= v.canMine[j]
        canSafe[j] |= v.canSafe[j]
      }
    }
    cp.cells.forEach((c, j) => {
      if (!canMine[j] && canSafe[j]) safe.push(c)
      else if (!canSafe[j] && canMine[j]) mines.push(c)
    })
  })
  if (interior > 0 && comps.every((cp) => cp.exact)) {
    const totals = [...sumsOf(-1)].filter(fits).map((s) => remaining - s)
    if (totals.length) {
      const all = Math.min(...totals) === interior
      const none = Math.max(...totals) === 0
      if (all || none)
        for (let i = 0; i < n; i++) if (!open[i] && !mine[i] && !frontier.has(i)) (none ? safe : mines).push(i)
    }
  }
  return { safe, mines }

  function enumerate(cells: number[], all: Constraint[]): Comp {
    const set = new Set(cells)
    const ks = all.filter((k) => set.has(k.cells[0]))
    // Thứ tự duyệt: theo ràng buộc để cắt tỉa sớm
    const order: number[] = []
    const seen = new Set<number>()
    for (const k of ks) for (const c of k.cells) if (!seen.has(c)) {
      seen.add(c)
      order.push(c)
    }
    const idx = new Map(order.map((c, i) => [c, i]))
    const kOf: number[][] = order.map(() => [])
    ks.forEach((k, j) => k.cells.forEach((c) => kOf[idx.get(c)!].push(j)))
    const placed = new Array<number>(ks.length).fill(0)
    const left = ks.map((k) => k.cells.length)
    const val = new Uint8Array(order.length)
    const byM = new Map<number, { canMine: Uint8Array; canSafe: Uint8Array }>()
    let nodes = 0
    const LIMIT = 300000
    let m = 0
    const rec = (i: number) => {
      if (++nodes > LIMIT) return
      if (i === order.length) {
        let e = byM.get(m)
        if (!e) {
          e = { canMine: new Uint8Array(order.length), canSafe: new Uint8Array(order.length) }
          byM.set(m, e)
        }
        for (let j = 0; j < order.length; j++) {
          if (val[j]) e.canMine[j] = 1
          else e.canSafe[j] = 1
        }
        return
      }
      for (const v of [0, 1]) {
        let ok = true
        for (const j of kOf[i]) {
          const p = placed[j] + v
          const l = left[j] - 1
          if (p > ks[j].rem || p + l < ks[j].rem) ok = false
        }
        if (!ok) continue
        val[i] = v
        m += v
        for (const j of kOf[i]) {
          placed[j] += v
          left[j]--
        }
        rec(i + 1)
        for (const j of kOf[i]) {
          placed[j] -= v
          left[j]++
        }
        m -= v
        val[i] = 0
      }
    }
    rec(0)
    const exact = nodes <= LIMIT
    if (!exact) {
      // Quá lớn: coi như mọi số mìn đều có thể, không suy ra gì
      byM.clear()
      for (let k = 0; k <= order.length; k++)
        byM.set(k, { canMine: new Uint8Array(order.length).fill(1), canSafe: new Uint8Array(order.length).fill(1) })
    }
    return { cells: order, byM, exact }
  }
}

/** Mô phỏng người chơi chỉ đi bằng logic từ ô đầu tiên. Trả về true nếu mở được hết ô an toàn. */
export function solvableByLogic(nb: number[][], mine: Uint8Array, first: number, totalMines: number): { solved: boolean; open: Uint8Array } {
  const n = nb.length
  const numbers = countNumbers(nb, mine)
  const open = new Uint8Array(n)
  floodReveal(nb, numbers, open, first)
  let known = new Uint8Array(n)
  let opened = open.reduce((s, v) => s + v, 0)
  while (opened < n - totalMines) {
    const d = deduce(nb, open, numbers, totalMines, known)
    if (!d.safe.length) break
    known = new Uint8Array(n)
    d.mines.forEach((c) => (known[c] = 1))
    for (const c of d.safe) {
      if (mine[c]) throw new Error('logic error: deduced safe cell is a mine')
      opened += floodReveal(nb, numbers, open, c).length
    }
  }
  return { solved: opened === n - totalMines, open }
}

/**
 * Bàn "không cần đoán": đặt mìn ngẫu nhiên, mô phỏng giải; khi bế tắc thì dời một quả mìn ở biên đang kẹt
 * vào vùng chưa ai chạm tới rồi thử lại. Trả về null nếu không tạo được (bàn quá dày mìn).
 */
export function generateNoGuess(topo: Topology, w: number, h: number, count: number, first: number, timeLimitMs = 8000): Uint8Array | null {
  const nb = buildNeighbors(topo, w, h)
  const n = w * h
  const zone = new Set([first, ...nb[first]])
  const start = Date.now()
  while (Date.now() - start < timeLimitMs) {
    const mine = placeMines(nb, count, first)
    for (let step = 0; step < 4 * count + 50 && Date.now() - start < timeLimitMs; step++) {
      const { solved, open } = solvableByLogic(nb, mine, first, count)
      if (solved) return mine
      // Ô chưa mở kề vùng đã mở (biên) và ô chưa mở xa vùng đã mở (bên trong)
      const edge: number[] = []
      const inner: number[] = []
      for (let i = 0; i < n; i++) {
        if (open[i]) continue
        if (nb[i].some((x) => open[x])) {
          if (mine[i]) edge.push(i)
        } else if (!mine[i] && !zone.has(i)) inner.push(i)
      }
      if (!edge.length || !inner.length) break
      const from = edge[rint(edge.length)]
      const to = inner[rint(inner.length)]
      mine[from] = 0
      mine[to] = 1
    }
  }
  return null
}
