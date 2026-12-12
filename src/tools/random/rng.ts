/**
 * Số ngẫu nhiên an toàn (crypto.getRandomValues) và KHÔNG thiên lệch:
 * mọi phép "lấy số trong khoảng" dùng lấy mẫu loại bỏ (rejection sampling) thay vì phép chia lấy dư.
 */

const TWO_32 = 2 ** 32
const TWO_53 = 2 ** 53

/** Số nguyên 53 bit ngẫu nhiên trong [0, 2^53). */
function random53(): number {
  const buf = new Uint32Array(2)
  crypto.getRandomValues(buf)
  return (buf[0] >>> 11) * TWO_32 + buf[1]
}

/** Số nguyên ngẫu nhiên đều trong [0, n), với 1 ≤ n ≤ 2^53. */
export function randomBelow(n: number): number {
  if (!Number.isSafeInteger(n) && n !== TWO_53) throw new RangeError('n phải là số nguyên an toàn')
  if (n < 1) throw new RangeError('n phải ≥ 1')
  if (n === 1) return 0
  if (n <= TWO_32) {
    // nhanh: một số 32 bit, bỏ phần dư cuối để không thiên lệch
    const limit = TWO_32 - (TWO_32 % n)
    const buf = new Uint32Array(1)
    for (;;) {
      crypto.getRandomValues(buf)
      if (buf[0] < limit) return buf[0] % n
    }
  }
  const limit = TWO_53 - (TWO_53 % n)
  for (;;) {
    const x = random53()
    if (x < limit) return x % n
  }
}

/** Số nguyên ngẫu nhiên đều trong [min, max] (cả hai đầu). */
export function randomInt(min: number, max: number): number {
  return min + randomBelow(max - min + 1)
}

/** Số thực ngẫu nhiên đều trong [0, 1) với độ phân giải 53 bit. */
export function randomFloat(): number {
  return random53() / TWO_53
}

/** Xáo trộn Fisher–Yates, trả về mảng mới. */
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * `count` số nguyên KHÁC NHAU trong [min, max]. Dùng Fisher–Yates "ảo" trên một Map,
 * nên khoảng rất lớn (vd 1…10^12) vẫn nhanh và không tốn bộ nhớ.
 */
export function uniqueInts(min: number, max: number, count: number): number[] {
  const size = max - min + 1
  if (count > size) throw new RangeError('count > size')
  const swapped = new Map<number, number>()
  const out: number[] = []
  for (let i = 0; i < count; i++) {
    const j = i + randomBelow(size - i)
    const vj = swapped.get(j) ?? j
    const vi = swapped.get(i) ?? i
    swapped.set(j, vi)
    out.push(min + vj)
  }
  return out
}
