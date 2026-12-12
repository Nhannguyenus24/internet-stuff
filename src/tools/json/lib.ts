import { t } from '../../i18n/index.ts'

/** Cây cú pháp giữ nguyên văn số/chuỗi gốc → định dạng lại không làm mất độ chính xác của số lớn. */
export type Node =
  | { t: 'obj'; entries: { raw: string; key: string; value: Node }[] }
  | { t: 'arr'; items: Node[] }
  | { t: 'lit'; raw: string }

export interface JsonError {
  message: string
  offset: number
  line: number
  column: number
}

class JsonSyntaxError extends Error {
  offset: number
  constructor(message: string, offset: number) {
    super(message)
    this.offset = offset
  }
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const HEX4 = /^[0-9a-fA-F]{4}$/

function parseAst(text: string): Node {
  let i = 0
  const n = text.length
  const fail = (message: string, at = i): never => {
    throw new JsonSyntaxError(message, Math.min(at, n))
  }
  const ws = () => {
    for (;;) {
      const c = text.charCodeAt(i)
      if (c === 32 || c === 9 || c === 10 || c === 13) i++
      else break
    }
  }
  const string = (): string => {
    const start = i
    i++
    for (;;) {
      if (i >= n) fail(t('Chuỗi chưa được đóng bằng dấu nháy kép "'), start)
      const c = text.charCodeAt(i)
      if (c === 34) {
        i++
        return text.slice(start, i)
      }
      if (c === 92) {
        const next = text[i + 1]
        if (next === 'u') {
          if (!HEX4.test(text.slice(i + 2, i + 6))) fail(t('Sau \\u phải là đúng 4 chữ số hex'))
          i += 6
        } else if (next !== undefined && '"\\/bfnrt'.includes(next)) {
          i += 2
        } else {
          fail(t('Ký tự thoát không hợp lệ: {char}', { char: `\\${next ?? ''}` }))
        }
      } else if (c < 32) {
        fail(t('Chuỗi chứa ký tự xuống dòng/tab chưa được thoát (dùng \\n, \\t)'))
      } else {
        i++
      }
    }
  }
  const value = (): Node => {
    if (i >= n) fail(t('Dữ liệu kết thúc đột ngột — thiếu giá trị'))
    const c = text[i]
    if (c === '{') {
      i++
      ws()
      const entries: { raw: string; key: string; value: Node }[] = []
      if (text[i] === '}') {
        i++
        return { t: 'obj', entries }
      }
      for (;;) {
        if (text[i] !== '"') {
          if (i >= n) fail(t('Thiếu dấu } đóng đối tượng'))
          if (text[i] === '}') fail(t('Dấu phẩy thừa trước dấu }'))
          if (text[i] === "'") fail(t('Tên khoá phải đặt trong nháy kép "…", không dùng nháy đơn'))
          fail(t('Tên khoá phải là chuỗi đặt trong nháy kép "…"'))
        }
        const raw = string()
        ws()
        if (text[i] !== ':') fail(t('Thiếu dấu : sau tên khoá'))
        i++
        ws()
        const v = value()
        entries.push({ raw, key: JSON.parse(raw) as string, value: v })
        ws()
        if (text[i] === ',') {
          i++
          ws()
          continue
        }
        if (text[i] === '}') {
          i++
          return { t: 'obj', entries }
        }
        fail(i >= n ? t('Thiếu dấu } đóng đối tượng') : t('Thiếu dấu , hoặc } sau giá trị'))
      }
    }
    if (c === '[') {
      i++
      ws()
      const items: Node[] = []
      if (text[i] === ']') {
        i++
        return { t: 'arr', items }
      }
      for (;;) {
        if (text[i] === ']') fail(t('Dấu phẩy thừa trước dấu ]'))
        items.push(value())
        ws()
        if (text[i] === ',') {
          i++
          ws()
          continue
        }
        if (text[i] === ']') {
          i++
          return { t: 'arr', items }
        }
        fail(i >= n ? t('Thiếu dấu ] đóng mảng') : t('Thiếu dấu , hoặc ] sau phần tử'))
      }
    }
    if (c === '"') return { t: 'lit', raw: string() }
    if (c === '-' || (c >= '0' && c <= '9')) {
      NUMBER.lastIndex = i
      const m = NUMBER.exec(text)
      if (!m || m.index !== i) fail(t('Số không hợp lệ'))
      const end = i + m![0].length
      const after = text[end]
      if (after !== undefined && after >= '0' && after <= '9') fail(t('Số không được bắt đầu bằng số 0 thừa'))
      if (after === '.') fail(t('Sau dấu chấm thập phân phải có chữ số'), end)
      i = end
      return { t: 'lit', raw: m![0] }
    }
    for (const lit of ['true', 'false', 'null']) {
      if (text.startsWith(lit, i)) {
        i += lit.length
        return { t: 'lit', raw: lit }
      }
    }
    if (c === "'") fail(t('Chuỗi phải dùng nháy kép "…", không dùng nháy đơn'))
    if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) fail(t('JSON không cho phép chú thích'))
    if (c === ']' || c === '}') fail(t('Dấu {char} không khớp với dấu mở nào', { char: c }))
    if (c === ',') fail(t('Thiếu giá trị trước dấu phẩy'))
    if (/^(undefined|NaN|Infinity)/.test(text.slice(i, i + 9))) fail(t('JSON không có undefined, NaN hay Infinity'))
    if (/[A-Za-z_]/.test(c)) fail(t('Chuỗi phải đặt trong nháy kép "…" (chỉ true, false, null được viết trần)'))
    return fail(t('Ký tự không mong đợi: {char}', { char: c }))
  }

  ws()
  if (i >= n) fail(t('Chưa có nội dung JSON'))
  const root = value()
  ws()
  if (i < n) fail(t('Còn ký tự thừa sau khi JSON đã kết thúc'))
  return root
}

export function lineColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1
  let last = -1
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) {
    line++
    last = i
  }
  return { line, column: offset - last }
}

export type ParseResult =
  | { ok: true; ast: Node }
  | { ok: false; error: JsonError }

export function parse(text: string): ParseResult {
  try {
    return { ok: true, ast: parseAst(text) }
  } catch (e) {
    if (e instanceof JsonSyntaxError) {
      return { ok: false, error: { message: e.message, offset: e.offset, ...lineColumn(text, e.offset) } }
    }
    const message = e instanceof RangeError ? t('JSON lồng nhau quá sâu, không xử lý được') : String(e)
    return { ok: false, error: { message, offset: 0, line: 1, column: 1 } }
  }
}

/** Parse ra giá trị JS thường (dùng cho Diff, JSON → TypeScript). */
export function parseValue(text: string): { ok: true; value: unknown } | { ok: false; error: JsonError } {
  const r = parse(text)
  if (!r.ok) return r
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    return { ok: false, error: { message: String(e), offset: 0, line: 1, column: 1 } }
  }
}

/** indent = '' → thu gọn một dòng */
export function print(node: Node, indent: string, sortKeys: boolean): string {
  const out: string[] = []
  const pretty = indent !== ''
  const walk = (nd: Node, pad: string) => {
    if (nd.t === 'lit') {
      out.push(nd.raw)
      return
    }
    const inner = pad + indent
    if (nd.t === 'arr') {
      if (nd.items.length === 0) {
        out.push('[]')
        return
      }
      out.push('[')
      nd.items.forEach((item, idx) => {
        if (idx > 0) out.push(',')
        if (pretty) out.push('\n', inner)
        walk(item, inner)
      })
      if (pretty) out.push('\n', pad)
      out.push(']')
      return
    }
    if (nd.entries.length === 0) {
      out.push('{}')
      return
    }
    const entries = sortKeys
      ? [...nd.entries].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      : nd.entries
    out.push('{')
    entries.forEach((e, idx) => {
      if (idx > 0) out.push(',')
      if (pretty) out.push('\n', inner)
      out.push(e.raw, pretty ? ': ' : ':')
      walk(e.value, inner)
    })
    if (pretty) out.push('\n', pad)
    out.push('}')
  }
  walk(node, '')
  return out.join('')
}

export interface Stats {
  rootType: string
  keys: number
  items: number
  depth: number
  /** Đường dẫn các khoá bị lặp trong cùng một đối tượng */
  duplicates: string[]
}

export function pathKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`
}

export function stats(root: Node): Stats {
  const s: Stats = { rootType: typeName(root), keys: 0, items: 0, depth: 0, duplicates: [] }
  const walk = (nd: Node, depth: number, path: string) => {
    if (nd.t === 'lit') return
    if (depth > s.depth) s.depth = depth
    if (nd.t === 'arr') {
      s.items += nd.items.length
      nd.items.forEach((item, i) => walk(item, depth + 1, `${path}[${i}]`))
      return
    }
    s.keys += nd.entries.length
    const seen = new Set<string>()
    for (const e of nd.entries) {
      const p = path + pathKey(e.key)
      if (seen.has(e.key) && s.duplicates.length < 20) s.duplicates.push(p)
      seen.add(e.key)
      walk(e.value, depth + 1, p)
    }
  }
  walk(root, 1, '$')
  return s
}

function typeName(nd: Node): string {
  if (nd.t === 'obj') return t('đối tượng')
  if (nd.t === 'arr') return t('mảng')
  if (nd.raw[0] === '"') return t('chuỗi')
  if (nd.raw === 'true' || nd.raw === 'false') return 'boolean'
  if (nd.raw === 'null') return 'null'
  return t('số')
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length
}

export const SAMPLE = `{
  "id": 1024,
  "name": "Nguyễn Văn A",
  "active": true,
  "email": null,
  "tags": ["admin", "editor"],
  "address": { "city": "Hà Nội", "zip": "100000" },
  "orders": [
    { "id": 1, "total": 250000.5, "items": [{ "sku": "A-1", "qty": 2 }] },
    { "id": 2, "total": 99000, "items": [], "note": "Giao giờ hành chính" }
  ]
}`
