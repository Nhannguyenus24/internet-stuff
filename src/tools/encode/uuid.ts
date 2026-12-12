/** Sinh UUID v4 / v7 và đọc thông tin của một UUID bất kỳ (RFC 9562). */

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export const formatUuid = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`

export function uuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  return formatUuid(hex(b))
}

let lastMs = 0
let seq = 0

/**
 * UUID v7: 48 bit mili giây Unix + 74 bit ngẫu nhiên. 12 bit `rand_a` được dùng làm bộ đếm khi nhiều UUID
 * sinh trong cùng một mili giây, nên danh sách tạo ra luôn tăng dần.
 */
export function uuidV7(): string {
  let ms = Date.now()
  if (ms <= lastMs) {
    seq++
    if (seq > 0xfff) {
      lastMs++
      seq = 0
    }
    ms = lastMs
  } else {
    lastMs = ms
    seq = crypto.getRandomValues(new Uint16Array(1))[0] & 0x7ff // nửa dưới để còn chỗ tăng
  }
  const b = crypto.getRandomValues(new Uint8Array(16))
  for (let i = 5; i >= 0; i--) {
    b[i] = ms % 256
    ms = Math.floor(ms / 256)
  }
  b[6] = 0x70 | (seq >> 8)
  b[7] = seq & 0xff
  b[8] = (b[8] & 0x3f) | 0x80
  return formatUuid(hex(b))
}

export interface UuidInfo {
  canonical: string
  version: number
  variant: string
  /** Thời điểm nhúng trong UUID (v1, v6, v7) */
  time?: Date
  /** Ghi chú riêng: nil, max… */
  special?: 'nil' | 'max'
}

const VERSION_NAMES: Record<number, string> = {
  1: 'v1 — time + MAC',
  2: 'v2 — DCE Security',
  3: 'v3 — MD5 name',
  4: 'v4 — random',
  5: 'v5 — SHA-1 name',
  6: 'v6 — reordered time',
  7: 'v7 — Unix time + random',
  8: 'v8 — custom',
}

export const versionName = (v: number) => VERSION_NAMES[v] ?? `v${v}`

/** 100ns từ 1582-10-15 (mốc lịch Gregory) → Date */
const gregorianToDate = (ticks: bigint) => new Date(Number((ticks - 122192928000000000n) / 10000n))

/** Đọc UUID ở mọi dạng hay gặp: có/không gạch, {…}, urn:uuid:…; trả null nếu không hợp lệ. */
export function parseUuid(input: string): UuidInfo | null {
  const h = input
    .trim()
    .replace(/^urn:uuid:/i, '')
    .replace(/^\{(.*)\}$/, '$1')
    .replace(/-/g, '')
    .toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(h)) return null
  const canonical = formatUuid(h)
  if (/^0+$/.test(h)) return { canonical, version: 0, variant: '—', special: 'nil' }
  if (/^f+$/.test(h)) return { canonical, version: 15, variant: '—', special: 'max' }
  const version = parseInt(h[12], 16)
  const v = parseInt(h[16], 16)
  const variant = v < 8 ? 'NCS' : v < 12 ? 'RFC 9562' : v < 14 ? 'Microsoft' : 'Reserved'
  let time: Date | undefined
  if (variant === 'RFC 9562') {
    if (version === 7) time = new Date(parseInt(h.slice(0, 12), 16))
    else if (version === 1) time = gregorianToDate(BigInt(`0x${h.slice(13, 16)}${h.slice(8, 12)}${h.slice(0, 8)}`))
    else if (version === 6) time = gregorianToDate(BigInt(`0x${h.slice(0, 12)}${h.slice(13, 16)}`))
  }
  return { canonical, version, variant, time }
}
