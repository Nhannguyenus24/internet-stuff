/** Bộ tách token HTML tối giản, dùng chung cho trình rút gọn và trình kiểm tra. Không thực thi gì cả. */

export interface HtmlAttr {
  name: string
  value: string | null
}

export interface HtmlToken {
  type: 'comment' | 'cdata' | 'decl' | 'tag' | 'text' | 'raw'
  start: number
  end: number
  text: string
  /** Tên thẻ viết thường (type = 'tag'), hoặc tên phần tử chứa (type = 'raw') */
  name?: string
  close?: boolean
  selfClosing?: boolean
  attrs?: HtmlAttr[]
  /** Chú thích / thẻ / phần tử thô không có phần kết thúc */
  unterminated?: boolean
}

/** Nội dung bên trong các thẻ này là văn bản thô, không được đụng vào. */
export const RAW_ELEMENTS = new Set(['script', 'style', 'pre', 'textarea'])

export const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
])

const ATTR_RE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

function parseAttrs(inner: string): HtmlAttr[] {
  const attrs: HtmlAttr[] = []
  ATTR_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = ATTR_RE.exec(inner))) {
    attrs.push({ name: m[1].toLowerCase(), value: m[2] ?? m[3] ?? m[4] ?? null })
  }
  return attrs
}

/** Vị trí dấu '>' kết thúc thẻ bắt đầu tại `from`, bỏ qua '>' nằm trong giá trị có nháy. -1 nếu không có. */
function tagEnd(src: string, from: number): number {
  let quote = ''
  for (let i = from + 1; i < src.length; i++) {
    const c = src[i]
    if (quote) {
      if (c === quote) quote = ''
    } else if (c === '"' || c === "'") {
      quote = c
    } else if (c === '>') {
      return i
    }
  }
  return -1
}

export function tokenizeHtml(src: string): HtmlToken[] {
  const tokens: HtmlToken[] = []
  const n = src.length
  let i = 0
  let textStart = 0

  const flushText = (end: number) => {
    if (end > textStart) tokens.push({ type: 'text', start: textStart, end, text: src.slice(textStart, end) })
  }
  const push = (t: HtmlToken) => {
    tokens.push(t)
    i = t.end
    textStart = i
  }

  while (i < n) {
    if (src[i] !== '<') {
      i++
      continue
    }
    if (src.startsWith('<!--', i)) {
      flushText(i)
      const close = src.indexOf('-->', i + 4)
      const end = close < 0 ? n : close + 3
      push({ type: 'comment', start: i, end, text: src.slice(i, end), unterminated: close < 0 })
      continue
    }
    if (src.startsWith('<![CDATA[', i)) {
      flushText(i)
      const close = src.indexOf(']]>', i + 9)
      const end = close < 0 ? n : close + 3
      push({ type: 'cdata', start: i, end, text: src.slice(i, end), unterminated: close < 0 })
      continue
    }
    const next = src[i + 1] ?? ''
    if (next === '!' || next === '?') {
      flushText(i)
      const close = src.indexOf('>', i + 2)
      const end = close < 0 ? n : close + 1
      push({ type: 'decl', start: i, end, text: src.slice(i, end), unterminated: close < 0 })
      continue
    }
    const m = /^<(\/?)([a-zA-Z][^\s/>]*)/.exec(src.slice(i, i + 80))
    if (!m) {
      i++ // dấu '<' lẻ trong văn bản
      continue
    }
    flushText(i)
    const close = tagEnd(src, i)
    if (close < 0) {
      push({ type: 'tag', start: i, end: n, text: src.slice(i), name: m[2].toLowerCase(), close: m[1] === '/', unterminated: true })
      continue
    }
    const text = src.slice(i, close + 1)
    const name = m[2].toLowerCase()
    const isClose = m[1] === '/'
    const inner = text.slice(m[0].length, -1)
    const selfClosing = /\/\s*$/.test(inner)
    push({
      type: 'tag',
      start: i,
      end: close + 1,
      text,
      name,
      close: isClose,
      selfClosing,
      attrs: isClose ? [] : parseAttrs(selfClosing ? inner.replace(/\/\s*$/, '') : inner),
    })
    if (!isClose && !selfClosing && RAW_ELEMENTS.has(name)) {
      // <pre> có thể chứa thẻ con, nhưng ta coi cả khối là thô để giữ nguyên từng khoảng trắng
      const re = new RegExp(`</${name}(?=[\\s/>])`, 'i')
      const found = re.exec(src.slice(i))
      const end = found ? i + found.index : n
      if (end > i || !found) {
        tokens.push({ type: 'raw', start: i, end, text: src.slice(i, end), name, unterminated: !found })
      }
      i = end
      textStart = i
    }
  }
  flushText(n)
  return tokens
}

/** Đổi vị trí ký tự → dòng/cột (đếm từ 1). */
export function lineIndex(src: string): (offset: number) => { line: number; column: number } {
  const starts = [0]
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1)
  return (offset) => {
    let lo = 0
    let hi = starts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (starts[mid] <= offset) lo = mid
      else hi = mid - 1
    }
    return { line: lo + 1, column: offset - starts[lo] + 1 }
  }
}
