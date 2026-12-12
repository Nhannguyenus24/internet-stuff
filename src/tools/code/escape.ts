import { t } from '../../i18n/index.ts'

export type EscapeLang = 'html' | 'xml' | 'javascript' | 'java' | 'csharp' | 'json' | 'csv' | 'sql'

export interface EscapeOptions {
  /** Đổi mọi ký tự ngoài ASCII thành \uXXXX (hoặc &#x…; với HTML/XML) */
  nonAscii: boolean
}

export class EscapeError extends Error {}

const hex = (n: number, width: number) => n.toString(16).toUpperCase().padStart(width, '0')

/** \uXXXX cho từng đơn vị UTF-16 — ký tự ngoài BMP (emoji) thành một cặp thay thế, đúng với JS/Java/C#/JSON. */
const unicodeUnits = (ch: string) => {
  let out = ''
  for (let i = 0; i < ch.length; i++) out += `\\u${hex(ch.charCodeAt(i), 4)}`
  return out
}

const isControl = (code: number) => code < 0x20 || (code >= 0x7f && code <= 0x9f)

// ---------- HTML / XML ----------

function escapeMarkup(s: string, apos: string, nonAscii: boolean): string {
  let out = ''
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '&') out += '&amp;'
    else if (ch === '<') out += '&lt;'
    else if (ch === '>') out += '&gt;'
    else if (ch === '"') out += '&quot;'
    else if (ch === "'") out += apos
    else if (nonAscii && code > 0x7e) out += `&#x${hex(code, 1)};`
    else out += ch
  }
  return out
}

const XML_NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function numericEntity(body: string): string | null {
  const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return null
  return String.fromCodePoint(code)
}

let entityDecoder: HTMLTextAreaElement | undefined
const namedCache = new Map<string, string | null>()

/** Tra thực thể có tên của HTML nhờ bộ giải mã của trình duyệt. Chỉ đưa vào đúng "&tên;" nên không có gì để thực thi. */
function htmlNamed(name: string): string | null {
  if (!/^[A-Za-z][A-Za-z0-9]{1,31}$/.test(name)) return null
  let v = namedCache.get(name)
  if (v === undefined) {
    entityDecoder ??= document.createElement('textarea')
    entityDecoder.innerHTML = `&${name};`
    const decoded = entityDecoder.value
    v = decoded === `&${name};` ? null : decoded
    namedCache.set(name, v)
  }
  return v
}

function unescapeMarkup(s: string, html: boolean): string {
  return s.replace(/&(#[xX][0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (whole, body: string) => {
    if (body[0] === '#') return numericEntity(body) ?? whole
    if (html) return htmlNamed(body) ?? whole
    return XML_NAMED[body] ?? whole
  })
}

// ---------- JavaScript / Java / C# ----------

interface CStyle {
  /** ký tự → dãy thoát ngắn */
  short: Record<string, string>
  /** cách viết ký tự điều khiển không có dãy ngắn */
  control: (code: number) => string
}

const JS_STYLE: CStyle = {
  short: { '\\': '\\\\', '"': '\\"', "'": "\\'", '\n': '\\n', '\r': '\\r', '\t': '\\t', '\b': '\\b', '\f': '\\f', '\v': '\\v', '\0': '\\0' },
  control: (c) => (c < 0x100 ? `\\x${hex(c, 2)}` : `\\u${hex(c, 4)}`),
}
const JAVA_STYLE: CStyle = {
  short: { '\\': '\\\\', '"': '\\"', "'": "\\'", '\n': '\\n', '\r': '\\r', '\t': '\\t', '\b': '\\b', '\f': '\\f' },
  control: (c) => `\\u${hex(c, 4)}`,
}
const CSHARP_STYLE: CStyle = {
  short: {
    '\\': '\\\\', '"': '\\"', "'": "\\'", '\n': '\\n', '\r': '\\r', '\t': '\\t', '\b': '\\b', '\f': '\\f', '\v': '\\v',
    '\0': '\\0', '\x07': '\\a',
  },
  control: (c) => `\\u${hex(c, 4)}`,
}

function escapeCStyle(s: string, style: CStyle, nonAscii: boolean): string {
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const code = s.charCodeAt(i)
    const short = style.short[ch]
    if (short !== undefined) {
      // "\0" ngay trước chữ số sẽ bị đọc thành số bát phân → viết dạng dài
      out += ch === '\0' && /[0-9]/.test(s[i + 1] ?? '') ? style.control(0) : short
    } else if (isControl(code) || code === 0x2028 || code === 0x2029) out += style.control(code)
    else if (nonAscii && code > 0x7e) out += unicodeUnits(ch)
    else out += ch
  }
  return out
}

const SIMPLE_UNESCAPE: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '\\': '\\', '"': '"', "'": "'" }

function unescapeCStyle(s: string, lang: 'javascript' | 'java' | 'csharp'): string {
  let out = ''
  let i = 0
  const fail = (what: string): never => {
    throw new EscapeError(t('Dãy thoát không hợp lệ ở vị trí {position}: {what}', { position: i + 1, what }))
  }
  const readHex = (from: number, min: number, max: number): [number, number] => {
    let j = from
    while (j < s.length && j - from < max && /[0-9a-fA-F]/.test(s[j])) j++
    if (j - from < min) fail(s.slice(i, Math.min(s.length, from + max)))
    return [parseInt(s.slice(from, j), 16), j]
  }
  while (i < s.length) {
    const ch = s[i]
    if (ch !== '\\') {
      out += ch
      i++
      continue
    }
    const next = s[i + 1]
    if (next === undefined) fail(t('dấu \\ đứng cuối chuỗi'))
    if (SIMPLE_UNESCAPE[next] !== undefined) {
      out += SIMPLE_UNESCAPE[next]
      i += 2
    } else if (next === 'u') {
      if (lang === 'javascript' && s[i + 2] === '{') {
        const close = s.indexOf('}', i + 3)
        const body = close < 0 ? '' : s.slice(i + 3, close)
        const code = /^[0-9a-fA-F]{1,6}$/.test(body) ? parseInt(body, 16) : NaN
        if (!(code <= 0x10ffff)) fail(s.slice(i, i + 10))
        out += String.fromCodePoint(code)
        i = close + 1
      } else {
        let from = i + 2
        if (lang === 'java') while (s[from] === 'u') from++ // Java cho phép \uuuu0041
        const [code, end] = readHex(from, 4, 4)
        out += String.fromCharCode(code)
        i = end
      }
    } else if (next === 'x' && lang !== 'java') {
      const [code, end] = lang === 'csharp' ? readHex(i + 2, 1, 4) : readHex(i + 2, 2, 2)
      out += String.fromCharCode(code)
      i = end
    } else if (next === 'U' && lang === 'csharp') {
      const [code, end] = readHex(i + 2, 8, 8)
      if (code > 0x10ffff) fail(s.slice(i, i + 10))
      out += String.fromCodePoint(code)
      i = end
    } else if (next === 'v' && lang !== 'java') {
      out += '\v'
      i += 2
    } else if (next === 'a' && lang === 'csharp') {
      out += '\x07'
      i += 2
    } else if (next === 's' && lang === 'java') {
      out += ' '
      i += 2
    } else if (next === '0' && (lang === 'csharp' || (lang === 'javascript' && !/[0-7]/.test(s[i + 2] ?? '')))) {
      out += '\0'
      i += 2
    } else if (/[0-7]/.test(next) && lang !== 'csharp') {
      // bát phân: Java \0–\377; JavaScript kiểu cũ cũng vậy
      let j = i + 1
      const maxLen = next <= '3' ? 3 : 2
      while (j < s.length && j - (i + 1) < maxLen && /[0-7]/.test(s[j])) j++
      out += String.fromCharCode(parseInt(s.slice(i + 1, j), 8))
      i = j
    } else if (next === '\n' && lang === 'javascript') {
      i += 2 // nối dòng
    } else if (lang === 'javascript') {
      out += next // JS: \c với c bất kỳ là chính c
      i += 2
    } else {
      fail(`\\${next}`)
    }
  }
  return out
}

// ---------- JSON ----------

function escapeJson(s: string, nonAscii: boolean): string {
  const body = JSON.stringify(s).slice(1, -1)
  if (!nonAscii) return body
  let out = ''
  for (let i = 0; i < body.length; i++) out += body.charCodeAt(i) > 0x7e ? unicodeUnits(body[i]) : body[i]
  return out
}

function unescapeJson(s: string): string {
  const trimmed = s.trim()
  const quoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"') && !trimmed.endsWith('\\"')
  // Xuống dòng thật trong ô nhập không hợp lệ trong chuỗi JSON → coi như người dùng dán nhiều dòng
  const body = (quoted ? trimmed.slice(1, -1) : s).replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t')
  try {
    const v: unknown = JSON.parse(`"${body}"`)
    if (typeof v !== 'string') throw new Error(t('không phải chuỗi'))
    return v
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new EscapeError(t('Không phải nội dung chuỗi JSON hợp lệ ({message}). Dấu " và \\ phải được thoát.', { message: msg }))
  }
}

// ---------- CSV ----------

function escapeCsv(s: string): string {
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function unescapeCsv(s: string): string {
  if (!s.startsWith('"')) {
    if (s.includes('"')) throw new EscapeError(t('Ô CSV chứa dấu " thì cả ô phải nằm trong cặp nháy kép.'))
    return s
  }
  if (s.length < 2 || !s.endsWith('"')) throw new EscapeError(t('Ô CSV mở bằng " nhưng không đóng bằng ".'))
  const body = s.slice(1, -1)
  if (/(^|[^"])"(?:"")*([^"]|$)/.test(body)) throw new EscapeError(t('Dấu " bên trong ô phải được viết đôi thành "".'))
  return body.replace(/""/g, '"')
}

// ---------- SQL ----------

const hasLoneQuote = (s: string) => /(^|[^'])'(?:'')*([^']|$)/.test(s)

function unescapeSql(s: string): string {
  // Ưu tiên hiểu cả chuỗi là nội dung đã thoát; nếu không hợp lệ mới thử coi cặp nháy ngoài cùng là dấu bao chuỗi
  if (!hasLoneQuote(s)) return s.replace(/''/g, "'")
  const inner = s.length >= 2 && s.startsWith("'") && s.endsWith("'") ? s.slice(1, -1) : null
  if (inner === null || hasLoneQuote(inner)) throw new EscapeError(t("Dấu ' bên trong chuỗi SQL phải được viết đôi thành ''."))
  return inner.replace(/''/g, "'")
}

// ---------- API ----------

export function escapeText(s: string, lang: EscapeLang, o: EscapeOptions): string {
  switch (lang) {
    case 'html':
      return escapeMarkup(s, '&#39;', o.nonAscii)
    case 'xml':
      return escapeMarkup(s, '&apos;', o.nonAscii)
    case 'javascript':
      return escapeCStyle(s, JS_STYLE, o.nonAscii)
    case 'java':
      return escapeCStyle(s, JAVA_STYLE, o.nonAscii)
    case 'csharp':
      return escapeCStyle(s, CSHARP_STYLE, o.nonAscii)
    case 'json':
      return escapeJson(s, o.nonAscii)
    case 'csv':
      return escapeCsv(s)
    case 'sql':
      return s.replace(/'/g, "''")
  }
}

export function unescapeText(s: string, lang: EscapeLang): string {
  switch (lang) {
    case 'html':
      return unescapeMarkup(s, true)
    case 'xml':
      return unescapeMarkup(s, false)
    case 'javascript':
    case 'java':
    case 'csharp':
      return unescapeCStyle(s, lang)
    case 'json':
      return unescapeJson(s)
    case 'csv':
      return unescapeCsv(s)
    case 'sql':
      return unescapeSql(s)
  }
}
