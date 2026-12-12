/** Phân tích một lệnh curl thành các phần có cấu trúc. Chỉ đọc chuỗi — không bao giờ chạy lệnh hay gửi request. */

import { t } from '../../i18n/index.ts'

export class CurlError extends Error {}

interface Word {
  value: string
  /** Có phần nào nằm trong dấu nháy → không coi là toán tử shell */
  quoted: boolean
}

const ANSI_C: Record<string, string> = {
  n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?',
}

/** Tách từ kiểu shell POSIX: nháy đơn, nháy kép, $'…', dấu \ và nối dòng (\ ^ ` ở cuối dòng). */
export function shellSplit(src: string): Word[] {
  const words: Word[] = []
  let cur: string | null = null
  let quoted = false
  const n = src.length
  let i = 0
  const end = () => {
    if (cur !== null) words.push({ value: cur, quoted })
    cur = null
    quoted = false
  }
  const isNewline = (k: number) => src[k] === '\n' || (src[k] === '\r' && src[k + 1] === '\n')
  const skipNewline = (k: number) => (src[k] === '\r' ? k + 2 : k + 1)

  while (i < n) {
    const c = src[i]
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      end()
      i++
    } else if (c === '#' && cur === null) {
      while (i < n && src[i] !== '\n') i++
    } else if (c === "'") {
      const close = src.indexOf("'", i + 1)
      if (close < 0) throw new CurlError(t("Thiếu dấu nháy đơn ' đóng chuỗi."))
      cur = (cur ?? '') + src.slice(i + 1, close)
      quoted = true
      i = close + 1
    } else if (c === '$' && src[i + 1] === "'") {
      let j = i + 2
      let text = ''
      for (;;) {
        if (j >= n) throw new CurlError(t("Thiếu dấu nháy đơn ' đóng chuỗi $'…'."))
        const d = src[j]
        if (d === "'") break
        if (d !== '\\') {
          text += d
          j++
          continue
        }
        const e = src[j + 1] ?? ''
        if (e === 'x') {
          const m = /^[0-9a-fA-F]{1,2}/.exec(src.slice(j + 2, j + 4))
          text += m ? String.fromCharCode(parseInt(m[0], 16)) : 'x'
          j += 2 + (m ? m[0].length : 0)
        } else if (e === 'u' || e === 'U') {
          const m = new RegExp(`^[0-9a-fA-F]{1,${e === 'u' ? 4 : 8}}`).exec(src.slice(j + 2, j + 10))
          const code = m ? parseInt(m[0], 16) : NaN
          text += m && code <= 0x10ffff ? String.fromCodePoint(code) : e
          j += 2 + (m ? m[0].length : 0)
        } else if (/[0-7]/.test(e)) {
          const m = /^[0-7]{1,3}/.exec(src.slice(j + 1, j + 4))
          text += String.fromCharCode(parseInt(m ? m[0] : '0', 8) & 0xff)
          j += 1 + (m ? m[0].length : 1)
        } else if (ANSI_C[e] !== undefined) {
          text += ANSI_C[e]
          j += 2
        } else {
          text += `\\${e}`
          j += 2
        }
      }
      cur = (cur ?? '') + text
      quoted = true
      i = j + 1
    } else if (c === '"') {
      let j = i + 1
      let text = ''
      for (;;) {
        if (j >= n) throw new CurlError(t('Thiếu dấu nháy kép " đóng chuỗi.'))
        const d = src[j]
        if (d === '"') break
        if (d === '\\' && j + 1 < n) {
          const e = src[j + 1]
          if (e === '"' || e === '\\' || e === '$' || e === '`') {
            text += e
            j += 2
            continue
          }
          if (isNewline(j + 1)) {
            j = skipNewline(j + 1)
            continue
          }
        }
        text += d
        j++
      }
      cur = (cur ?? '') + text
      quoted = true
      i = j + 1
    } else if ((c === '\\' || c === '^' || c === '`') && isNewline(i + 1)) {
      i = skipNewline(i + 1) // nối dòng kiểu bash / cmd / PowerShell
    } else if (c === '\\' && i + 1 < n) {
      cur = (cur ?? '') + src[i + 1]
      quoted = true
      i += 2
    } else {
      cur = (cur ?? '') + c
      i++
    }
  }
  end()
  return words
}

/** Tuỳ chọn dài có kèm giá trị. */
const LONG_WITH_VALUE = new Set([
  'request', 'header', 'data', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'json', 'form', 'form-string',
  'user', 'user-agent', 'referer', 'cookie', 'cookie-jar', 'output', 'url', 'proxy', 'proxy-user', 'max-time',
  'connect-timeout', 'retry', 'retry-delay', 'retry-max-time', 'cert', 'key', 'cacert', 'capath', 'range', 'upload-file',
  'resolve', 'connect-to', 'max-redirs', 'oauth2-bearer', 'write-out', 'limit-rate', 'interface', 'request-target',
  'unix-socket', 'ciphers', 'config', 'dump-header', 'aws-sigv4', 'cert-type', 'key-type', 'pass', 'proxy-header',
  'continue-at', 'speed-limit', 'speed-time', 'time-cond', 'max-filesize', 'dns-servers', 'doh-url', 'tls-max',
  'trace', 'trace-ascii', 'stderr', 'netrc-file', 'output-dir', 'variable', 'expand-url', 'url-query', 'rate', 'happy-eyeballs-timeout-ms',
  'keepalive-time', 'local-port', 'pinnedpubkey', 'proto', 'proto-default', 'proto-redir', 'socks5', 'socks5-hostname', 'socks4', 'socks4a',
  'tlsuser', 'tlspassword', 'tls13-ciphers', 'curves', 'engine', 'ftp-port', 'quote', 'mail-from', 'mail-rcpt', 'telnet-option', 'tftp-blksize',
  'alt-svc', 'hsts', 'etag-compare', 'etag-save', 'create-file-mode', 'delegation', 'krb', 'login-options', 'noproxy', 'preproxy', 'sasl-authzid', 'service-name',
])

const SHORT_WITH_VALUE: Record<string, string> = {
  X: 'request', H: 'header', d: 'data', F: 'form', u: 'user', A: 'user-agent', e: 'referer', b: 'cookie', c: 'cookie-jar',
  o: 'output', x: 'proxy', m: 'max-time', T: 'upload-file', r: 'range', w: 'write-out', K: 'config', D: 'dump-header',
  E: 'cert', C: 'continue-at', Y: 'speed-limit', y: 'speed-time', z: 'time-cond', t: 'telnet-option', U: 'proxy-user',
  P: 'ftp-port', Q: 'quote', h: 'help',
}

const SHORT_FLAGS: Record<string, string> = {
  L: 'location', k: 'insecure', I: 'head', G: 'get', s: 'silent', S: 'show-error', v: 'verbose', i: 'include', f: 'fail',
  O: 'remote-name', J: 'remote-header-name', N: 'no-buffer', g: 'globoff', '4': 'ipv4', '6': 'ipv6', n: 'netrc',
  q: 'disable', '#': 'progress-bar', '0': 'http1.0', Z: 'parallel', l: 'list-only', a: 'append', B: 'use-ascii',
  j: 'junk-session-cookies', p: 'proxytunnel', R: 'remote-time', M: 'manual', V: 'version', '1': 'tlsv1', '2': 'sslv2', '3': 'sslv3',
}

const FLAG_MEANING: Record<string, string> = {
  location: t('Tự đi theo chuyển hướng (3xx)'),
  insecure: t('Bỏ qua kiểm tra chứng chỉ TLS — không an toàn'),
  head: t('Chỉ lấy header (phương thức HEAD)'),
  get: t('Gửi dữ liệu -d qua chuỗi truy vấn với GET'),
  silent: t('Không in tiến trình'),
  'show-error': t('Vẫn in lỗi khi ở chế độ im lặng'),
  verbose: t('In chi tiết quá trình kết nối'),
  include: t('In cả header của phản hồi'),
  fail: t('Thoát với mã lỗi khi HTTP ≥ 400'),
  compressed: t('Yêu cầu phản hồi nén (gzip, br…) và tự giải nén'),
  'remote-name': t('Lưu ra file theo tên trên máy chủ'),
  http2: t('Dùng HTTP/2'),
  'http1.1': t('Dùng HTTP/1.1'),
  http3: t('Dùng HTTP/3'),
  'no-buffer': t('Không đệm đầu ra'),
  globoff: t('Tắt cú pháp {} [] trong URL'),
}

export interface CurlOption {
  /** Tên dài, không có -- */
  name: string
  value?: string
}

export interface ParsedCurl {
  urls: string[]
  method: string
  methodExplicit: boolean
  headers: { name: string; value: string }[]
  /** Các mẩu dữ liệu (-d, --data-…, --json) theo thứ tự xuất hiện */
  data: { option: string; value: string }[]
  form: string[]
  user?: string
  flags: { name: string; meaning?: string }[]
  /** Tuỳ chọn có giá trị không thuộc các nhóm trên (output, proxy, max-time…) */
  others: CurlOption[]
  /** Toàn bộ tuỳ chọn theo thứ tự, để dựng lại lệnh */
  ordered: CurlOption[]
  warnings: string[]
}

const DATA_OPTIONS = new Set(['data', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'json'])

export function parseCurl(src: string): ParsedCurl {
  let words = shellSplit(src.trim())
  const warnings: string[] = []
  if (words[0]?.value === '$' && !words[0].quoted) words = words.slice(1) // dấu nhắc lệnh dán kèm
  if (words.length === 0) throw new CurlError(t('Chưa có lệnh nào.'))
  if (!/(^|[\\/])curl(\.exe)?$/i.test(words[0].value)) {
    throw new CurlError(t('Lệnh phải bắt đầu bằng "curl".'))
  }
  const stop = words.findIndex((w, idx) => idx > 0 && !w.quoted && /^(\||\|\||&&|;|>|>>|2>&1|&)$/.test(w.value))
  if (stop > 0) {
    warnings.push(t('Phần từ "{word}" trở đi là lệnh shell khác (ống dẫn / chuyển hướng) — đã bỏ qua.', { word: words[stop].value }))
    words = words.slice(0, stop)
  }

  const ordered: CurlOption[] = []
  const urls: string[] = []
  let k = 1
  let optionsEnded = false
  const takeValue = (name: string): string => {
    const w = words[k++]
    if (!w) throw new CurlError(t('Tuỳ chọn --{name} thiếu giá trị.', { name }))
    return w.value
  }

  while (k < words.length) {
    const { value: w, quoted } = words[k++]
    if (optionsEnded || !w.startsWith('-') || w === '-' || (quoted && !/^-{1,2}[A-Za-z#0-9]/.test(w))) {
      urls.push(w)
      ordered.push({ name: 'url', value: w })
      continue
    }
    if (w === '--') {
      optionsEnded = true
      continue
    }
    if (w.startsWith('--')) {
      const eq = w.indexOf('=')
      const name = (eq > 0 ? w.slice(2, eq) : w.slice(2)).toLowerCase()
      if (LONG_WITH_VALUE.has(name)) {
        const value = eq > 0 ? w.slice(eq + 1) : takeValue(name)
        if (name === 'url') urls.push(value)
        ordered.push({ name, value })
      } else {
        if (eq > 0) warnings.push(t('Không rõ tuỳ chọn {option} — giữ nguyên như một cờ.', { option: w }))
        ordered.push({ name: eq > 0 ? w.slice(2) : name })
      }
      continue
    }
    // cụm tuỳ chọn ngắn: -sSL, -XPOST, -H 'a: b'
    for (let c = 1; c < w.length; c++) {
      const ch = w[c]
      const withValue = SHORT_WITH_VALUE[ch]
      if (withValue) {
        const rest = w.slice(c + 1)
        ordered.push({ name: withValue, value: rest !== '' ? rest : takeValue(withValue) })
        break
      }
      const flag = SHORT_FLAGS[ch]
      if (flag) ordered.push({ name: flag })
      else {
        warnings.push(t('Không rõ tuỳ chọn ngắn -{flag}.', { flag: ch }))
        ordered.push({ name: `-${ch}` })
      }
    }
  }

  const headers: ParsedCurl['headers'] = []
  const data: ParsedCurl['data'] = []
  const form: string[] = []
  const flags: ParsedCurl['flags'] = []
  const others: CurlOption[] = []
  let explicit: string | undefined
  let user: string | undefined

  for (const o of ordered) {
    if (o.value === undefined) {
      flags.push({ name: o.name, meaning: FLAG_MEANING[o.name] })
    } else if (o.name === 'url') {
      // đã gom
    } else if (o.name === 'request') {
      explicit = o.value.toUpperCase()
    } else if (o.name === 'header') {
      const idx = o.value.indexOf(':')
      if (idx > 0) headers.push({ name: o.value.slice(0, idx).trim(), value: o.value.slice(idx + 1).trim() })
      else headers.push({ name: o.value.replace(/;$/, '').trim(), value: '' })
    } else if (DATA_OPTIONS.has(o.name)) {
      data.push({ option: o.name, value: o.value })
    } else if (o.name === 'form' || o.name === 'form-string') {
      form.push(o.value)
    } else if (o.name === 'user') {
      user = o.value
    } else if (o.name === 'user-agent') {
      headers.push({ name: 'User-Agent', value: o.value })
    } else if (o.name === 'referer') {
      headers.push({ name: 'Referer', value: o.value })
    } else if (o.name === 'cookie' && !/^[^=;]+$/.test(o.value)) {
      headers.push({ name: 'Cookie', value: o.value })
    } else if (o.name === 'oauth2-bearer') {
      headers.push({ name: 'Authorization', value: `Bearer ${o.value}` })
    } else {
      others.push(o)
    }
  }

  const has = (name: string) => flags.some((f) => f.name === name)
  if (data.some((d) => d.option === 'json')) {
    if (!headers.some((h) => h.name.toLowerCase() === 'content-type')) headers.push({ name: 'Content-Type', value: 'application/json' })
    if (!headers.some((h) => h.name.toLowerCase() === 'accept')) headers.push({ name: 'Accept', value: 'application/json' })
  }
  const method =
    explicit ??
    (has('head')
      ? 'HEAD'
      : has('get')
        ? 'GET'
        : data.length > 0 || form.length > 0
          ? 'POST'
          : others.some((o) => o.name === 'upload-file')
            ? 'PUT'
            : 'GET')

  if (urls.length === 0) warnings.push(t('Không thấy URL trong lệnh.'))
  if (has('insecure')) warnings.push(t('Lệnh có -k / --insecure: bỏ qua kiểm tra chứng chỉ TLS.'))
  if (data.some((d) => d.option !== 'data-raw' && d.option !== 'data-urlencode' && d.value.startsWith('@'))) {
    warnings.push(t('Dữ liệu bắt đầu bằng @ nghĩa là curl sẽ đọc nội dung từ file đó.'))
  }

  return { urls, method, methodExplicit: explicit !== undefined, headers, data, form, user, flags, others, ordered, warnings }
}

const SAFE_WORD = /^[A-Za-z0-9_\-.,:/@%+=]+$/

/** Bọc một đối số trong nháy đơn kiểu shell POSIX. */
export function shellQuote(s: string): string {
  if (s !== '' && SAFE_WORD.test(s)) return s
  return `'${s.replace(/'/g, `'\\''`)}'`
}

/** Dựng lại lệnh nhiều dòng, mỗi tuỳ chọn một dòng, dùng tên dài cho dễ đọc. */
export function formatCurl(p: ParsedCurl): string {
  const rank = (o: CurlOption) =>
    o.name === 'request' ? 0 : o.name === 'url' ? 1 : o.name === 'header' ? 2 : o.name === 'user' ? 3 : DATA_OPTIONS.has(o.name) || o.name.startsWith('form') ? 4 : o.value !== undefined ? 5 : 6
  const sorted = p.ordered.map((o, i) => ({ o, i })).sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
  const parts = sorted.map(({ o }) => {
    if (o.name === 'url') return shellQuote(o.value ?? '')
    const flag = o.name.startsWith('-') ? o.name : `--${o.name}`
    return o.value === undefined ? flag : `${flag} ${shellQuote(o.value)}`
  })
  return ['curl', ...parts].join(' \\\n  ')
}

export interface BodyView {
  contentType: string
  /** Thân request sau khi ghép các mẩu -d bằng & như curl làm */
  raw: string
  /** JSON đã làm đẹp, nếu thân là JSON */
  json?: string
  /** Cặp khoá/giá trị đã giải mã, nếu thân là form urlencoded */
  fields?: [string, string][]
}

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '))
  } catch {
    return s
  }
}

export function describeBody(p: ParsedCurl): BodyView | null {
  if (p.data.length === 0) return null
  const declared = p.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value
  const isJsonOpt = p.data.some((d) => d.option === 'json')
  const raw = p.data.map((d) => d.value).join(isJsonOpt ? '' : '&')
  const contentType = declared ?? (isJsonOpt ? 'application/json' : 'application/x-www-form-urlencoded')
  const view: BodyView = { contentType, raw }
  const trimmed = raw.trim()
  if (/^[[{"]/.test(trimmed) || /json/i.test(contentType)) {
    try {
      view.json = JSON.stringify(JSON.parse(trimmed), null, 2)
      return view
    } catch {
      // không phải JSON hợp lệ → thử dạng form
    }
  }
  if (/x-www-form-urlencoded/i.test(contentType) && /^[^=&\s]+=/.test(trimmed)) {
    view.fields = trimmed.split('&').map((pair): [string, string] => {
      const eq = pair.indexOf('=')
      return eq < 0 ? [safeDecode(pair), ''] : [safeDecode(pair.slice(0, eq)), safeDecode(pair.slice(eq + 1))]
    })
  }
  return view
}

export interface UrlView {
  href: string
  origin: string
  path: string
  query: [string, string][]
  /** curl tự thêm http:// khi URL không có giao thức */
  assumedScheme: boolean
}

export function describeUrl(raw: string): UrlView | null {
  const assumedScheme = !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)
  try {
    const u = new URL(assumedScheme ? `http://${raw}` : raw)
    return { href: u.href, origin: u.origin, path: u.pathname, query: [...u.searchParams.entries()], assumedScheme }
  } catch {
    return null
  }
}
