import { t } from '../../i18n/index.ts'

/** Chuyển đổi byte ↔ hex / Base64 / Base64URL / Base32 / UTF-8 dùng chung cho nhóm công cụ mật mã. */

export type Bytes = Uint8Array<ArrayBuffer>

export const utf8 = (text: string): Bytes => new TextEncoder().encode(text)

export const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

export function fromHex(input: string): Bytes {
  const s = input.replace(/^0x/i, '').replace(/[\s:-]+/g, '')
  const bad = /[^0-9a-f]/i.exec(s)
  if (bad) throw new Error(t('Ký tự không hợp lệ trong chuỗi hex: “{char}”', { char: bad[0] }))
  if (s.length % 2) throw new Error(t('Chuỗi hex phải có số ký tự chẵn.'))
  const out = new Uint8Array(s.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16)
  return out
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export const toBase64Url = (bytes: Uint8Array) => toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Nhận cả Base64 chuẩn lẫn URL-safe, có hoặc không có "=" đệm, bỏ qua khoảng trắng. */
export function fromBase64(input: string): Bytes {
  let s = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const bad = /[^A-Za-z0-9+/=]/.exec(s)
  if (bad) throw new Error(t('Ký tự không hợp lệ trong Base64: “{char}”', { char: bad[0] }))
  s = s.replace(/=+$/, '')
  if (s.includes('=') || s.length % 4 === 1) throw new Error(t('Chuỗi Base64 không hợp lệ.'))
  s += '='.repeat((4 - (s.length % 4)) % 4)
  const binary = atob(s)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** Base32 theo RFC 4648 (bảng chữ dùng cho khoá 2FA), không đệm "=". */
export function toBase32(bytes: Uint8Array): string {
  let out = ''
  let bits = 0
  let value = 0
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

/** Đọc Base32 — không phân biệt hoa thường, bỏ qua khoảng trắng, gạch ngang và "=" đệm. */
export function fromBase32(input: string): Bytes {
  const s = input.toUpperCase().replace(/[\s=-]+/g, '')
  const out: number[] = []
  let bits = 0
  let value = 0
  for (const ch of s) {
    const v = B32.indexOf(ch)
    if (v < 0) throw new Error(t('Ký tự không hợp lệ trong Base32: “{char}” (chỉ dùng A–Z và 2–7).', { char: ch }))
    value = ((value << 5) | v) & 0xffff
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

export function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}

/** So sánh không rò rỉ thời gian (độ dài khác nhau thì trả false ngay). */
export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export type KeyEncoding = 'text' | 'hex' | 'base64'

/** Đọc khoá / dữ liệu theo cách nhập người dùng chọn. */
export function decodeInput(value: string, encoding: KeyEncoding): Bytes {
  if (encoding === 'hex') return fromHex(value)
  if (encoding === 'base64') return fromBase64(value)
  return utf8(value)
}

/** Bọc DER thành PEM, mỗi dòng 64 ký tự. */
export function toPem(der: Uint8Array, label: string): string {
  const b64 = toBase64(der).replace(/.{1,64}/g, '$&\n')
  return `-----BEGIN ${label}-----\n${b64}-----END ${label}-----\n`
}
