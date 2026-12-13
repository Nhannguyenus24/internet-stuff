/** Đọc header thô của email (RFC 5322): gộp dòng gập, tách Received, Authentication-Results, giải mã =?utf-8?…?=. */

export interface Header {
  name: string
  value: string
}

/** Tách khối header thành danh sách (giữ thứ tự, gộp dòng tiếp nối bắt đầu bằng khoảng trắng). Dừng ở dòng trống đầu tiên sau header. */
export function parseHeaders(raw: string): Header[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const out: Header[] = []
  let started = false
  for (const line of lines) {
    if (line.trim() === '') {
      if (started) break
      continue
    }
    if (/^[ \t]/.test(line) && out.length) {
      out[out.length - 1].value += ` ${line.trim()}`
      continue
    }
    const m = /^([!-9;-~]+):[ \t]?(.*)$/.exec(line)
    if (!m) continue
    started = true
    out.push({ name: m[1], value: m[2].trim() })
  }
  return out
}

export function getAll(headers: Header[], name: string): string[] {
  const n = name.toLowerCase()
  return headers.filter((h) => h.name.toLowerCase() === n).map((h) => h.value)
}

export function getOne(headers: Header[], name: string): string | undefined {
  return getAll(headers, name)[0]
}

// ---------- RFC 2047 ----------

function decodeBytes(bytes: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset.toLowerCase()).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

/** =?charset?B|Q?…?= → chữ thường. Các từ mã hoá đứng liền nhau thì bỏ khoảng trắng giữa chúng. */
export function decodeWords(s: string): string {
  return s
    .replace(/(\?=)\s+(=\?)/g, '$1$2')
    .replace(/=\?([^?*]+)(?:\*[^?]*)?\?([bqBQ])\?([^?]*)\?=/g, (whole, charset: string, enc: string, text: string) => {
      try {
        let bytes: Uint8Array
        if (enc.toUpperCase() === 'B') {
          const bin = atob(text.replace(/\s+/g, ''))
          bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
        } else {
          const arr: number[] = []
          const q = text.replace(/_/g, ' ')
          for (let i = 0; i < q.length; i++) {
            if (q[i] === '=' && /^[0-9a-f]{2}$/i.test(q.slice(i + 1, i + 3))) {
              arr.push(parseInt(q.slice(i + 1, i + 3), 16))
              i += 2
            } else {
              arr.push(q.charCodeAt(i) & 0xff)
            }
          }
          bytes = Uint8Array.from(arr)
        }
        return decodeBytes(bytes, charset)
      } catch {
        return whole
      }
    })
}

// ---------- Địa chỉ ----------

export interface Address {
  name: string
  email: string
}

/** Địa chỉ đầu tiên trong From/Reply-To/Return-Path. */
export function parseAddress(value: string | undefined): Address | null {
  if (!value) return null
  const v = decodeWords(value)
  const angle = /^(.*?)<([^>]*)>/.exec(v)
  if (angle) {
    return { name: angle[1].trim().replace(/^"(.*)"$/, '$1').trim(), email: angle[2].trim().toLowerCase() }
  }
  const bare = /[^\s<>(),;:"]+@[^\s<>(),;:"]+/.exec(v)
  if (bare) {
    const comment = /\(([^)]*)\)/.exec(v)
    return { name: comment?.[1].trim() ?? '', email: bare[0].toLowerCase() }
  }
  if (/^<\s*>$/.test(v.trim())) return { name: '', email: '' }
  return null
}

export function domainOf(email: string): string {
  const at = email.lastIndexOf('@')
  return at >= 0 ? email.slice(at + 1).toLowerCase().replace(/\.$/, '') : ''
}

/** Hai tên miền có cùng "tên miền tổ chức" (so 2 nhãn cuối, 3 nhãn nếu là dạng com.vn, co.uk…). */
export function sameOrg(a: string, b: string): boolean {
  const org = (d: string) => {
    const labels = d.split('.')
    const keep = /\.(com|net|org|edu|gov|ac|co|biz|info|or|ne|go)\.[a-z]{2}$/.test(d) ? 3 : 2
    return labels.slice(-keep).join('.')
  }
  return Boolean(a && b) && org(a) === org(b)
}

// ---------- Ngày giờ ----------

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ZONES: Record<string, number> = {
  UT: 0, UTC: 0, GMT: 0, Z: 0, EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, MDT: -360, PST: -480, PDT: -420,
}

/** Ngày RFC 5322 ("Tue, 3 Dec 2024 10:15:32 +0700 (ICT)") → ms; null nếu không đọc được. */
export function parseMailDate(s: string): number | null {
  const m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*([+-]\d{4}|[A-Za-z]{1,5})?/.exec(s)
  if (!m) {
    const t = Date.parse(s)
    return Number.isNaN(t) ? null : t
  }
  const month = MONTHS.indexOf(m[2].toLowerCase())
  if (month < 0) return null
  let year = Number(m[3])
  if (year < 50) year += 2000
  else if (year < 100) year += 1900
  let offset = 0
  const z = m[7]
  if (z && /^[+-]\d{4}$/.test(z)) {
    const sign = z[0] === '-' ? -1 : 1
    offset = sign * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5)))
  } else if (z && Object.hasOwn(ZONES, z.toUpperCase())) {
    offset = ZONES[z.toUpperCase()]
  }
  const utc = Date.UTC(year, month, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0))
  return utc - offset * 60_000
}

// ---------- Received ----------

export interface Hop {
  raw: string
  from: string | null
  /** Tên/IP trong ngoặc sau "from" (rDNS + IP thật mà máy nhận thấy) */
  fromDetail: string | null
  ip: string | null
  by: string | null
  with: string | null
  id: string | null
  forFor: string | null
  date: number | null
  dateText: string | null
}

const IP_RE = /\[?((?:\d{1,3}\.){3}\d{1,3}|(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4})\]?/i

/** Bỏ chú thích (…) lồng nhau để đọc từ khoá. Trả về chuỗi đã bỏ. */
function stripComments(s: string): string {
  let out = ''
  let depth = 0
  for (const ch of s) {
    if (ch === '(') depth++
    else if (ch === ')') depth = Math.max(0, depth - 1)
    else if (depth === 0) out += ch
  }
  return out
}

export function parseReceived(raw: string): Hop {
  const semi = raw.lastIndexOf(';')
  const dateText = semi >= 0 ? raw.slice(semi + 1).trim() : null
  const body = semi >= 0 ? raw.slice(0, semi) : raw
  const plain = stripComments(body)
  const word = (key: string) => new RegExp(`(?:^|\\s)${key}\\s+(\\S+)`, 'i').exec(plain)?.[1] ?? null
  const fromDetail = /(?:^|\s)from\s+\S+\s+\(([^)]*(?:\([^)]*\)[^)]*)*)\)/i.exec(body)?.[1] ?? null
  const ipSource = fromDetail ?? (/(?:^|\s)from\s+(\S+)/i.exec(body)?.[1] ?? '')
  const ipMatch = IP_RE.exec(ipSource)
  return {
    raw,
    from: word('from'),
    fromDetail,
    ip: ipMatch && /[.:]/.test(ipMatch[1]) && ipMatch[1].length > 3 ? ipMatch[1] : null,
    by: word('by'),
    with: word('with'),
    id: word('id')?.replace(/;$/, '') ?? null,
    forFor: word('for')?.replace(/^<|>;?$/g, '') ?? null,
    date: dateText ? parseMailDate(dateText) : null,
    dateText,
  }
}

/** Các bước theo thứ tự thời gian (header Received mới nhất nằm trên cùng → đảo ngược). */
export function hops(headers: Header[]): Hop[] {
  return getAll(headers, 'Received').map(parseReceived).reverse()
}

// ---------- Authentication-Results ----------

export interface AuthResult {
  method: string
  result: string
  /** Các thuộc tính kiểu header.from=…, smtp.mailfrom=… */
  props: Record<string, string>
  reason: string | null
}

/** Tách theo ; nằm ngoài ngoặc và ngoặc kép. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = []
  let depth = 0
  let quoted = false
  let cur = ''
  for (const ch of s) {
    if (ch === '"') quoted = !quoted
    else if (!quoted && ch === '(') depth++
    else if (!quoted && ch === ')') depth = Math.max(0, depth - 1)
    if (ch === sep && depth === 0 && !quoted) {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

export function parseAuthResults(value: string): { server: string; results: AuthResult[] } {
  const parts = splitTop(value, ';')
  const server = stripComments(parts[0]).trim().split(/\s+/)[0] ?? ''
  const results: AuthResult[] = []
  for (const part of parts.slice(1)) {
    const reason = /reason\s*=\s*"([^"]*)"/i.exec(part)?.[1] ?? /\(([^)]*)\)/.exec(part)?.[1] ?? null
    const plain = stripComments(part).replace(/reason\s*=\s*"[^"]*"/i, '').trim()
    const m = /^([a-z0-9_-]+)\s*=\s*([a-z0-9_-]+)/i.exec(plain)
    if (!m) continue
    const props: Record<string, string> = {}
    for (const pm of plain.slice(m[0].length).matchAll(/([a-z0-9_-]+\.[a-z0-9_-]+)\s*=\s*("[^"]*"|\S+)/gi)) {
      props[pm[1].toLowerCase()] = pm[2].replace(/^"|"$/g, '')
    }
    results.push({ method: m[1].toLowerCase(), result: m[2].toLowerCase(), props, reason })
  }
  return { server, results }
}

/** Received-SPF: Pass (google.com: domain of … designates … as permitted sender) client-ip=…; */
export function parseReceivedSpf(value: string): { result: string; detail: string } {
  const m = /^\s*(\w+)\s*(?:\((.*?)\))?/.exec(value)
  return { result: (m?.[1] ?? '').toLowerCase(), detail: m?.[2] ?? '' }
}

/** Thẻ tag=value của DKIM-Signature. */
export function parseDkimSignature(value: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of value.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    const k = part.slice(0, eq).trim().toLowerCase()
    if (k && !(k in out)) out[k] = part.slice(eq + 1).replace(/\s+/g, ' ').trim()
  }
  return out
}
