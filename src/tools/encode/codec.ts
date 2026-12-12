import { t } from '../../i18n/index.ts'

/** Các hàm mã hoá/giải mã thuần (không phụ thuộc UI) dùng chung trong nhóm. */

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

export const toUrlSafe = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Nhận cả Base64 chuẩn lẫn URL-safe, có hoặc không có dấu "=" đệm, bỏ qua khoảng trắng. */
export function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
  let s = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const bad = /[^A-Za-z0-9+/=]/.exec(s)
  if (bad) throw new Error(t('Ký tự không hợp lệ trong Base64: “{char}”', { char: bad[0] }))
  s = s.replace(/=+$/, '')
  if (s.includes('=')) throw new Error(t('Dấu “=” chỉ được nằm ở cuối chuỗi Base64.'))
  if (s.length % 4 === 1) throw new Error(t('Độ dài chuỗi Base64 không hợp lệ (thiếu hoặc thừa ký tự).'))
  s += '='.repeat((4 - (s.length % 4)) % 4)
  const binary = atob(s)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export const utf8Encode = (text: string) => new TextEncoder().encode(text)

export function utf8Decode(bytes: Uint8Array, what = t('Dữ liệu')): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error(t('{what} giải mã ra không phải văn bản UTF-8 (có thể là dữ liệu nhị phân).', { what }))
  }
}

export function encodeBase64Text(text: string, urlSafe: boolean): string {
  const b64 = bytesToBase64(utf8Encode(text))
  return urlSafe ? toUrlSafe(b64) : b64
}

export const decodeBase64Text = (b64: string) => utf8Decode(base64ToBytes(b64))

/* ---------- HTML entities ---------- */

const BASIC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function encodeHtmlEntities(text: string, allNonAscii: boolean): string {
  let out = ''
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (BASIC[ch]) out += BASIC[ch]
    else if (cp === 0xa0) out += '&nbsp;'
    else if (allNonAscii && cp > 0x7e) out += `&#x${cp.toString(16).toUpperCase()};`
    else out += ch
  }
  return out
}

/** Giải mã mọi entity (có tên lẫn số) bằng bộ phân tích HTML của trình duyệt; <textarea> không chạy script. */
export function decodeHtmlEntities(text: string): string {
  const el = document.createElement('textarea')
  el.innerHTML = text.replace(/</g, '&lt;')
  return el.value
}

/* ---------- Unicode ---------- */

const hex = (n: number, pad: number) => n.toString(16).toUpperCase().padStart(pad, '0')

/** \uXXXX kiểu JavaScript/JSON; ký tự ngoài BMP thành cặp surrogate. */
export function escapeUnicode(text: string, all: boolean): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i)
    out += all || unit > 0x7e || unit < 0x20 ? `\\u${hex(unit, 4)}` : text[i]
  }
  return out
}

export const toCodePoints = (text: string) =>
  [...text].map((ch) => `U+${hex(ch.codePointAt(0)!, 4)}`).join(' ')

export function toHtmlNumeric(text: string, all: boolean): string {
  let out = ''
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    out += all || cp > 0x7e ? `&#x${hex(cp, 1)};` : ch
  }
  return out
}

function fromCodePoint(cp: number, src: string): string {
  if (!Number.isFinite(cp) || cp > 0x10ffff) throw new Error(t('Mã ký tự vượt quá U+10FFFF: {code}', { code: src }))
  return String.fromCodePoint(cp)
}

/** Hiểu \uXXXX, \u{X…}, \xXX, U+XXXX, &#xX…; và &#N…; trộn lẫn với văn bản thường. */
export function decodeUnicode(input: string): string {
  // Danh sách thuần "U+0048 U+0069": khoảng trắng chỉ là dấu phân cách
  const src = /^\s*(U\+[0-9a-f]{1,6}[\s,;]*)+$/i.test(input) ? input.replace(/[\s,;]+/g, '') : input
  return src.replace(
    /\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})|U\+([0-9a-f]{1,6})|&#x([0-9a-f]+);|&#(\d+);/gi,
    (m, braced, unit, byte, uplus, htmlHex, htmlDec) => {
      if (unit) return String.fromCharCode(parseInt(unit, 16))
      if (byte) return String.fromCharCode(parseInt(byte, 16))
      if (htmlDec) return fromCodePoint(Number(htmlDec), m)
      return fromCodePoint(parseInt(braced ?? uplus ?? htmlHex, 16), m)
    },
  )
}

/* ---------- Hex ---------- */

export type HexSeparator = 'none' | 'space' | 'colon' | '0x'

export function textToHex(text: string, sep: HexSeparator, upper: boolean): string {
  const parts = [...utf8Encode(text)].map((b) => {
    const h = b.toString(16).padStart(2, '0')
    return upper ? h.toUpperCase() : h
  })
  if (sep === '0x') return parts.map((p) => `0x${p}`).join(' ')
  return parts.join(sep === 'space' ? ' ' : sep === 'colon' ? ':' : '')
}

export function hexToBytes(input: string): Uint8Array<ArrayBuffer> {
  const s = input.replace(/0x/gi, '').replace(/\\x/gi, '').replace(/[\s:,;-]+/g, '')
  const bad = /[^0-9a-f]/i.exec(s)
  if (bad) throw new Error(t('Ký tự không phải hex: “{char}”', { char: bad[0] }))
  if (s.length % 2 !== 0) throw new Error(t('Số chữ số hex phải chẵn (mỗi byte là 2 chữ số).'))
  const bytes = new Uint8Array(s.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

export const hexToText = (input: string) => utf8Decode(hexToBytes(input))

export const BASES = [
  { id: 'dec', label: t('Thập phân (10)'), radix: 10, prefix: '', digits: /^[0-9]+$/ },
  { id: 'hex', label: t('Thập lục phân (16)'), radix: 16, prefix: '0x', digits: /^[0-9a-f]+$/i },
  { id: 'bin', label: t('Nhị phân (2)'), radix: 2, prefix: '0b', digits: /^[01]+$/ },
  { id: 'oct', label: t('Bát phân (8)'), radix: 8, prefix: '0o', digits: /^[0-7]+$/ },
] as const

export type BaseId = (typeof BASES)[number]['id']

/** Trả null nếu chuỗi không hợp lệ ở hệ đếm đó. Chấp nhận dấu âm, tiền tố 0x/0b/0o, khoảng trắng và "_". */
export function parseInBase(text: string, id: BaseId): bigint | null {
  const base = BASES.find((b) => b.id === id)!
  let s = text.replace(/[\s_]+/g, '')
  const negative = s.startsWith('-')
  if (negative || s.startsWith('+')) s = s.slice(1)
  if (base.prefix && s.toLowerCase().startsWith(base.prefix)) s = s.slice(2)
  if (!base.digits.test(s)) return null
  const value = BigInt((base.prefix || '') + s)
  return negative ? -value : value
}

export function formatInBase(value: bigint, id: BaseId): string {
  const base = BASES.find((b) => b.id === id)!
  const s = value.toString(base.radix)
  return id === 'hex' ? s.toUpperCase() : s
}
