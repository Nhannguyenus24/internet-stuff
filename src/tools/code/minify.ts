import { XMLValidator } from 'fast-xml-parser'
import { t } from '../../i18n/index.ts'
import { tokenizeHtml, type HtmlToken } from './htmlTokens.ts'

export type MinifyLang = 'javascript' | 'css' | 'html' | 'xml' | 'json'

export interface MinifyOptions {
  /** JS: đổi tên biến cục bộ cho ngắn */
  mangle: boolean
  /** HTML/XML: bỏ chú thích */
  removeComments: boolean
}

export class MinifyError extends Error {
  line?: number
  column?: number
  constructor(message: string, line?: number, column?: number) {
    super(message)
    this.line = line
    this.column = column
  }
}

// ---------- JavaScript ----------

async function minifyJs(src: string, o: MinifyOptions): Promise<string> {
  const { minify } = await import('terser')
  try {
    const result = await minify(src, {
      compress: true,
      mangle: o.mangle,
      module: /^\s*(import\s|export\s)/m.test(src),
      format: { comments: false },
    })
    return result.code ?? ''
  } catch (e) {
    const err = e as { message?: string; line?: number; col?: number }
    throw new MinifyError(err.message ?? String(e), err.line, err.col !== undefined ? err.col + 1 : undefined)
  }
}

// ---------- CSS ----------

async function minifyCss(src: string): Promise<string> {
  const { minify } = await import('csso')
  try {
    return minify(src).css
  } catch (e) {
    const err = e as { message?: string; line?: number; column?: number }
    throw new MinifyError(err.message ?? String(e), err.line, err.column)
  }
}

// ---------- HTML ----------

/**
 * Thẻ mà khoảng trắng ngay cạnh nó không ảnh hưởng hiển thị. Cố ý KHÔNG có li/dt/dd và các thẻ nội dòng:
 * nhiều trang dùng display:inline-block cho chúng, khi đó khoảng trắng giữa hai thẻ là có nghĩa.
 */
const BLOCK = new Set([
  'html', 'head', 'body',
  'div', 'p', 'ul', 'ol', 'dl', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col',
  'section', 'article', 'aside', 'header', 'footer', 'nav', 'main', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'br',
  'blockquote', 'pre', 'form', 'fieldset', 'legend', 'figure', 'figcaption', 'address', 'details', 'summary',
  'option', 'optgroup',
])

/**
 * Thẻ không hiển thị gì. Chúng có thể nằm giữa dòng chữ ("a <script>…</script> b"), nên chỉ được bỏ khoảng trắng
 * ở MỘT phía (phía trước thẻ) — bỏ cả hai phía sẽ dính "a" với "b".
 */
const INVISIBLE = new Set(['title', 'meta', 'link', 'base', 'script', 'style', 'noscript', 'template'])

const WS = /[ \t\n\r\f]+/g

/** Gộp khoảng trắng giữa các thuộc tính, không đụng vào bên trong dấu nháy. */
function squeezeTag(tag: string): string {
  let out = ''
  let quote = ''
  let pendingSpace = false
  for (const c of tag) {
    if (quote) {
      out += c
      if (c === quote) quote = ''
      continue
    }
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f') {
      pendingSpace = true
      continue
    }
    if (pendingSpace) {
      // không cần khoảng trắng trước '>' ; giữ trước '/' để `a=b />` không thành `a=b/>` (đổi nghĩa giá trị không nháy)
      if (c !== '>') out += ' '
      pendingSpace = false
    }
    if (c === '"' || c === "'") quote = c
    out += c
  }
  return out
}

const isConditional = (comment: string) => /^<!--\[if\s|^<!--<!\[endif\]|<!\[endif\]-->$/.test(comment)

/** `side`: token đứng trước ('before') hay sau ('after') đoạn văn bản đang xét. */
function isBoundary(tok: HtmlToken | undefined, side: 'before' | 'after'): boolean {
  if (!tok) return true // đầu / cuối tài liệu
  if (tok.type === 'decl') return true
  if (tok.type === 'tag') return BLOCK.has(tok.name ?? '') || (side === 'after' && INVISIBLE.has(tok.name ?? ''))
  return false
}

function minifyHtml(src: string, o: MinifyOptions): string {
  let tokens = tokenizeHtml(src)
  if (o.removeComments) {
    const kept: HtmlToken[] = []
    for (const tok of tokens) {
      if (tok.type === 'comment' && !isConditional(tok.text) && !tok.unterminated) continue
      const prev = kept[kept.length - 1]
      // hai đoạn văn bản dính nhau sau khi bỏ chú thích ở giữa → gộp lại để xử lý khoảng trắng một lần
      if (tok.type === 'text' && prev?.type === 'text') kept[kept.length - 1] = { ...prev, end: tok.end, text: prev.text + tok.text }
      else kept.push(tok)
    }
    tokens = kept
  }
  let out = ''
  tokens.forEach((tok, idx) => {
    if (tok.type === 'tag') {
      out += tok.unterminated ? tok.text : squeezeTag(tok.text)
    } else if (tok.type === 'text') {
      let text = tok.text.replace(WS, ' ')
      if (text.startsWith(' ') && isBoundary(tokens[idx - 1], 'before')) text = text.slice(1)
      if (text.endsWith(' ') && isBoundary(tokens[idx + 1], 'after')) text = text.slice(0, -1)
      out += text
    } else {
      out += tok.text // raw (script/style/pre/textarea), cdata, doctype, chú thích điều kiện: giữ nguyên từng ký tự
    }
  })
  return out
}

// ---------- XML ----------

function minifyXml(src: string, o: MinifyOptions): string {
  const check = XMLValidator.validate(src)
  if (check !== true) throw new MinifyError(t('XML không hợp lệ: {message}', { message: check.err.msg }), check.err.line, check.err.col)
  let out = ''
  let i = 0
  const n = src.length
  while (i < n) {
    if (src.startsWith('<!--', i)) {
      const close = src.indexOf('-->', i + 4)
      const end = close < 0 ? n : close + 3
      if (!o.removeComments) out += src.slice(i, end)
      i = end
    } else if (src.startsWith('<![CDATA[', i)) {
      const close = src.indexOf(']]>', i + 9)
      const end = close < 0 ? n : close + 3
      out += src.slice(i, end)
      i = end
    } else if (src.startsWith('<?', i)) {
      const close = src.indexOf('?>', i + 2)
      const end = close < 0 ? n : close + 2
      out += src.slice(i, end)
      i = end
    } else if (src.startsWith('<!', i)) {
      // DOCTYPE có thể chứa [ … ] với các dấu '>' bên trong
      let depth = 0
      let end = i
      for (; end < n; end++) {
        if (src[end] === '[') depth++
        else if (src[end] === ']') depth--
        else if (src[end] === '>' && depth <= 0) break
      }
      out += src.slice(i, end + 1)
      i = end + 1
    } else if (src[i] === '<') {
      let quote = ''
      let end = i + 1
      for (; end < n; end++) {
        const c = src[end]
        if (quote) {
          if (c === quote) quote = ''
        } else if (c === '"' || c === "'") quote = c
        else if (c === '>') break
      }
      out += squeezeTag(src.slice(i, end + 1)).replace(/ \/>$/, '/>')
      i = end + 1
    } else {
      const next = src.indexOf('<', i)
      const end = next < 0 ? n : next
      const text = src.slice(i, end)
      // chỉ bỏ đoạn toàn khoảng trắng giữa các thẻ; văn bản có nội dung giữ nguyên
      if (text.trim() !== '') out += text
      i = end
    }
  }
  return out
}

// ---------- JSON ----------

/** Trả về vị trí ký tự đầu tiên làm JSON sai cú pháp, hoặc -1 nếu hợp lệ. Bộ quét nhỏ, chỉ để định vị lỗi. */
function jsonErrorOffset(src: string): number {
  let i = 0
  const n = src.length
  const ws = () => {
    while (i < n && (src[i] === ' ' || src[i] === '\n' || src[i] === '\r' || src[i] === '\t')) i++
  }
  const fail = (at: number) => {
    throw at
  }
  const value = (depth: number): void => {
    if (depth > 2000) fail(i)
    ws()
    const c = src[i]
    if (c === '{' || c === '[') {
      const close = c === '{' ? '}' : ']'
      i++
      ws()
      if (src[i] === close) {
        i++
        return
      }
      for (;;) {
        if (c === '{') {
          ws()
          if (src[i] !== '"') fail(i)
          str()
          ws()
          if (src[i] !== ':') fail(i)
          i++
        }
        value(depth + 1)
        ws()
        if (src[i] === ',') {
          i++
          continue
        }
        if (src[i] === close) {
          i++
          return
        }
        fail(i)
      }
    } else if (c === '"') {
      str()
    } else {
      const m = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(src.slice(i, i + 400))
      if (!m) fail(i)
      else i += m[0].length
    }
  }
  const str = () => {
    i++
    for (;;) {
      if (i >= n) fail(n)
      const c = src[i]
      if (c === '"') {
        i++
        return
      }
      if (c < ' ') fail(i)
      if (c === '\\') {
        const e = src[i + 1]
        if (e === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) fail(i)
          i += 6
        } else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2
        else fail(i)
      } else i++
    }
  }
  try {
    value(0)
    ws()
    return i < n ? i : -1
  } catch (at) {
    return typeof at === 'number' ? at : 0
  }
}

function minifyJson(src: string): string {
  try {
    JSON.parse(src)
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).replace(/, "[\s\S]*" is not valid JSON$/, '').replace(/ in JSON at position \d+.*$/, '')
    const offset = jsonErrorOffset(src)
    if (offset >= 0) {
      const before = src.slice(0, offset)
      throw new MinifyError(t('JSON không hợp lệ: {message}', { message: msg }), before.split('\n').length, offset - before.lastIndexOf('\n'))
    }
    throw new MinifyError(t('JSON không hợp lệ: {message}', { message: msg }))
  }
  // Bỏ khoảng trắng ngoài chuỗi ở mức ký tự để số lớn / số thập phân giữ nguyên từng chữ số
  let out = ''
  let inString = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inString) {
      out += c
      if (c === '\\') out += src[++i] ?? ''
      else if (c === '"') inString = false
    } else if (c === '"') {
      inString = true
      out += c
    } else if (c !== ' ' && c !== '\n' && c !== '\r' && c !== '\t') {
      out += c
    }
  }
  return out
}

export async function minifyCode(src: string, lang: MinifyLang, o: MinifyOptions): Promise<string> {
  switch (lang) {
    case 'javascript':
      return minifyJs(src, o)
    case 'css':
      return minifyCss(src)
    case 'html':
      return minifyHtml(src, o)
    case 'xml':
      return minifyXml(src, o)
    case 'json':
      return minifyJson(src)
  }
}
