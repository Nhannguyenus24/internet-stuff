/** ULID (github.com/ulid/spec) và NanoID — sinh bằng crypto.getRandomValues. */

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

let lastTime = -1
let lastRandom: number[] = []

/**
 * ULID đơn điệu: 10 ký tự thời gian (48 bit mili giây) + 16 ký tự ngẫu nhiên (80 bit).
 * Nhiều ULID trong cùng một mili giây thì phần ngẫu nhiên được tăng thêm 1, nên danh sách luôn tăng dần.
 */
export function ulid(time = Date.now()): string {
  let random: number[]
  if (time <= lastTime && lastRandom.length) {
    time = lastTime
    random = [...lastRandom]
    let i = random.length - 1
    while (i >= 0 && random[i] === 31) random[i--] = 0
    if (i < 0) {
      // 2^80 ULID trong một mili giây — gần như không thể; chuyển sang mili giây kế tiếp
      time++
      random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b & 31)
    } else random[i]++
  } else {
    random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b & 31)
  }
  lastTime = time
  lastRandom = random
  let ts = ''
  for (let i = 0, v = time; i < 10; i++, v = Math.floor(v / 32)) ts = CROCKFORD[v % 32] + ts
  return ts + random.map((d) => CROCKFORD[d]).join('')
}

export interface UlidInfo {
  canonical: string
  time: Date
  /** 80 bit ngẫu nhiên, hex */
  randomHex: string
  /** Cùng 128 bit viết dạng UUID */
  uuid: string
}

/** Đọc ULID — chấp nhận chữ thường và các ký tự dễ nhầm (I, L → 1; O → 0) như spec Crockford. */
export function parseUlid(input: string): UlidInfo | null {
  const s = input.trim().toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0')
  if (!/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(s)) return null
  let n = 0n
  for (const ch of s) n = n * 32n + BigInt(CROCKFORD.indexOf(ch))
  const hex = n.toString(16).padStart(32, '0')
  return {
    canonical: s,
    time: new Date(Number(n >> 80n)),
    randomHex: hex.slice(12),
    uuid: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`,
  }
}

export const NANOID_DEFAULT = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'

export const ALPHABETS: { key: string; label: string; chars: string }[] = [
  { key: 'url', label: 'A-Za-z0-9_-', chars: NANOID_DEFAULT },
  { key: 'alnum', label: 'A-Za-z0-9', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789' },
  { key: 'lower', label: 'a-z0-9', chars: 'abcdefghijklmnopqrstuvwxyz0123456789' },
  { key: 'nolook', label: 'nolookalikes', chars: '346789ABCDEFGHJKLMNPQRTUVWXYabcdefghijkmnpqrtwxyz' },
  { key: 'hex', label: '0-9a-f', chars: '0123456789abcdef' },
  { key: 'digits', label: '0-9', chars: '0123456789' },
  { key: 'upper', label: 'A-Z', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
]

/** Danh sách ký tự duy nhất trong bảng chữ (theo code point, giữ thứ tự xuất hiện). */
export const uniqueChars = (alphabet: string) => [...new Set(alphabet)]

/**
 * NanoID với bảng chữ tuỳ ý — giống `customAlphabet` của thư viện nanoid: lấy byte ngẫu nhiên, che bằng
 * mặt nạ 2^k − 1 rồi bỏ các giá trị vượt quá bảng chữ, nên mọi ký tự có xác suất như nhau (không lệch do modulo).
 */
export function nanoid(alphabet: string[], size: number): string {
  const len = alphabet.length
  const mask = (2 << (31 - Math.clz32((len - 1) | 1))) - 1
  const step = Math.min(65536, Math.ceil((1.6 * mask * size) / len))
  let id = ''
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(step))
    for (const b of bytes) {
      const i = b & mask
      if (i < len) {
        id += alphabet[i]
        if (id.length === size) return id
      }
    }
  }
}

/** Số bit ngẫu nhiên của một ID dài `size` trên bảng `alphabetSize` ký tự. */
export const entropyBits = (alphabetSize: number, size: number) => size * Math.log2(alphabetSize)

/** Xác suất có ít nhất một cặp trùng khi sinh `count` ID (xấp xỉ nghịch lý ngày sinh). */
export function collisionProbability(bits: number, count: number): number {
  if (count < 2) return 0
  // k(k-1)/2N, tính bằng log để không tràn số khi N rất lớn
  const lnRatio = Math.log(count) + Math.log(count - 1) - Math.LN2 - bits * Math.LN2
  return -Math.expm1(-Math.exp(lnRatio))
}

/** Số ID cần sinh để xác suất trùng đạt `p` (vd 0.01). */
export const idsForProbability = (bits: number, p: number) => Math.sqrt(2 * Math.log(1 / (1 - p))) * 2 ** (bits / 2)
