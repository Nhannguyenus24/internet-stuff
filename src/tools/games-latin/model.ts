/**
 * Mô hình chung cho các câu đố dạng hình vuông Latin (mỗi hàng, mỗi cột có đủ 1…n, không lặp):
 * Calcudoku, Killer Sudoku, Sudoku nhiệt kế, Skyscrapers. Không phụ thuộc React — dùng được trong Web Worker.
 */

export type Kind = 'calcudoku' | 'killer' | 'thermo' | 'skyscrapers'
export type Level = 'easy' | 'medium' | 'hard'

/** '=' ô đơn (cho sẵn số), '?' phép tính bị ẩn (Calcudoku chế độ khó). */
export type Op = '+' | '-' | '×' | '÷' | '='

export interface Cage {
  cells: number[]
  target: number
  op: Op
}

export interface Puzzle {
  kind: Kind
  n: number
  /** Kích thước khối [rộng, cao] — chỉ với sudoku */
  box: [number, number] | null
  /** 0 = ô trống; số > 0 là ô cho sẵn */
  givens: number[]
  solution: number[]
  cages: Cage[]
  /** Ô trong cùng lồng phải khác nhau (Killer); Calcudoku chỉ cấm lặp trong hàng/cột */
  distinctCages: boolean
  /** Ẩn phép tính: người chơi chỉ thấy kết quả */
  hideOps: boolean
  /** Mỗi nhiệt kế là danh sách ô tính từ bầu */
  thermos: number[][]
  /**
   * Gợi ý quanh lưới (Skyscrapers), dài 4n: trên (theo cột), phải (theo hàng), dưới (theo cột), trái (theo hàng).
   * 0 = không có gợi ý.
   */
  clues: number[] | null
  level: Level
}

export type Rng = () => number

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32). */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))

/** Hàng, cột và (nếu có) khối — mỗi nhóm chứa đúng một lần mỗi số 1…n. */
export function buildUnits(n: number, box: [number, number] | null): number[][] {
  const units: number[][] = []
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c))
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c))
  if (box) {
    const [bw, bh] = box
    for (let br = 0; br < n; br += bh)
      for (let bc = 0; bc < n; bc += bw) {
        const u: number[] = []
        for (let r = br; r < br + bh; r++) for (let c = bc; c < bc + bw; c++) u.push(r * n + c)
        units.push(u)
      }
  }
  return units
}

/** Kiểm tra kết quả của lồng: `values` là các số trong lồng (đã điền đủ). */
export function cageSatisfied(op: Op, target: number, values: number[], hidden = false): boolean {
  if (hidden) {
    if (values.length === 1) return values[0] === target
    const ops: Op[] = values.length === 2 ? ['+', '-', '×', '÷'] : ['+', '×']
    return ops.some((o) => cageSatisfied(o, target, values))
  }
  switch (op) {
    case '=':
      return values[0] === target
    case '+':
      return values.reduce((a, b) => a + b, 0) === target
    case '×':
      return values.reduce((a, b) => a * b, 1) === target
    case '-':
      return Math.abs(values[0] - values[1]) === target
    case '÷': {
      const hi = Math.max(values[0], values[1])
      const lo = Math.min(values[0], values[1])
      return hi === target * lo
    }
  }
}

/** Số toà nhà nhìn thấy khi nhìn dọc theo dãy độ cao. */
export function visibleCount(heights: number[]): number {
  let max = 0
  let seen = 0
  for (const h of heights)
    if (h > max) {
      max = h
      seen++
    }
  return seen
}

/** Các ô của dãy nhìn từ gợi ý thứ `k` (0…4n−1), theo thứ tự từ mép vào trong. */
export function clueLine(n: number, k: number): number[] {
  const side = Math.floor(k / n)
  const i = k % n
  const line: number[] = []
  for (let j = 0; j < n; j++) {
    if (side === 0) line.push(j * n + i) // trên, nhìn xuống
    else if (side === 1) line.push(i * n + (n - 1 - j)) // phải, nhìn sang trái
    else if (side === 2) line.push((n - 1 - j) * n + i) // dưới, nhìn lên
    else line.push(i * n + j) // trái, nhìn sang phải
  }
  return line
}

/** Mọi tổ hợp k chữ số khác nhau trong 1…max có tổng `sum` (bộ trợ giúp lồng Killer). */
export function sumCombos(sum: number, k: number, max = 9): number[][] {
  const out: number[][] = []
  const cur: number[] = []
  const rec = (start: number, left: number, need: number) => {
    if (need === 0) {
      if (left === 0) out.push([...cur])
      return
    }
    for (let v = start; v <= max; v++) {
      if (v > left) break
      cur.push(v)
      rec(v + 1, left - v, need - 1)
      cur.pop()
    }
  }
  rec(1, sum, k)
  return out
}
