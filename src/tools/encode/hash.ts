/** Băm MD5, SHA-1, SHA-2 và HMAC. SHA dùng Web Crypto; MD5 không có trong Web Crypto nên tự cài đặt. */

export type HashAlgo = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'

export const HASH_ALGOS: HashAlgo[] = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)

/** MD5 theo RFC 1321. */
export function md5(data: Uint8Array): Uint8Array {
  const len = data.length
  const padded = new Uint8Array(((len + 8) >>> 6) * 64 + 64)
  padded.set(data)
  padded[len] = 0x80
  const view = new DataView(padded.buffer)
  const bits = len * 8
  view.setUint32(padded.length - 8, bits >>> 0, true)
  view.setUint32(padded.length - 4, Math.floor(bits / 2 ** 32), true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476
  const M = new Uint32Array(16)
  for (let off = 0; off < padded.length; off += 64) {
    for (let j = 0; j < 16; j++) M[j] = view.getUint32(off + j * 4, true)
    let a = a0
    let b = b0
    let c = c0
    let d = d0
    for (let i = 0; i < 64; i++) {
      let f: number
      let g: number
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }
      const tmp = d
      d = c
      c = b
      const x = (a + f + K[i] + M[g]) >>> 0
      b = (b + ((x << S[i]) | (x >>> (32 - S[i])))) >>> 0
      a = tmp
    }
    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }
  const out = new Uint8Array(16)
  const ov = new DataView(out.buffer)
  ;[a0, b0, c0, d0].forEach((v, i) => ov.setUint32(i * 4, v, true))
  return out
}

function hmacMd5(key: Uint8Array, data: Uint8Array): Uint8Array {
  const block = 64
  let k = key.length > block ? md5(key) : key
  const padded = new Uint8Array(block)
  padded.set(k)
  k = padded
  const inner = new Uint8Array(block + data.length)
  const outer = new Uint8Array(block + 16)
  for (let i = 0; i < block; i++) {
    inner[i] = k[i] ^ 0x36
    outer[i] = k[i] ^ 0x5c
  }
  inner.set(data, block)
  outer.set(md5(inner), block)
  return md5(outer)
}

const buf = (u: Uint8Array) => u as Uint8Array<ArrayBuffer>

/** Băm `data`; có `key` (kể cả chuỗi rỗng khi `hmac` bật) thì tính HMAC. */
export async function digest(algo: HashAlgo, data: Uint8Array, key?: Uint8Array): Promise<Uint8Array> {
  if (algo === 'MD5') return key ? hmacMd5(key, data) : md5(data)
  if (key) {
    // Web Crypto không nhận khoá HMAC rỗng → đệm thành một byte 0 (tương đương theo định nghĩa HMAC)
    const raw = key.length === 0 ? new Uint8Array(1) : key
    const k = await crypto.subtle.importKey('raw', buf(raw), { name: 'HMAC', hash: algo }, false, ['sign'])
    return new Uint8Array(await crypto.subtle.sign('HMAC', k, buf(data)))
  }
  return new Uint8Array(await crypto.subtle.digest(algo, buf(data)))
}

export const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}
