/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32) — đủ tốt để tạo đề, tái lập được khi kiểm thử. */
export type Rand = () => number

export function seededRandom(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function randomSeed(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0]
}

export const randInt = (rand: Rand, n: number) => Math.floor(rand() * n)

export function shuffle<T>(rand: Rand, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rand, i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** Giới hạn số bước tìm kiếm: quá hạn thì bỏ lần thử tạo đề đó (tránh treo máy với đề khó bất thường). */
export class Budget {
  nodes = 0
  readonly limit: number
  constructor(limit: number) {
    this.limit = limit
  }
  /** Đếm thêm một bước; trả về `true` khi đã vượt giới hạn. */
  tick(): boolean {
    return ++this.nodes > this.limit
  }
}
