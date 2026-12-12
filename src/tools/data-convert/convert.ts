/**
 * Lõi chuyển đổi dữ liệu: nguồn → giá trị JS → đích.
 * Thuần logic (không đụng DOM) để kiểm thử được dưới Node.
 */
import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser'
import { parseAllDocuments, stringify as yamlStringify } from 'yaml'
import { detectDelimiter, parseCsv, toCsv } from './csv.ts'
import { t } from '../../i18n/index.ts'

export type FormatId = 'json' | 'xml' | 'yaml' | 'csv' | 'tsv' | 'html' | 'string'

export interface FormatInfo {
  id: FormatId
  label: string
  ext: string
  mime: string
  /** Đuôi/MIME cho nút mở file */
  accept: string
}

export const FORMATS: Record<FormatId, FormatInfo> = {
  json: { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json', accept: '.json,application/json,text/plain' },
  xml: { id: 'xml', label: 'XML', ext: 'xml', mime: 'application/xml', accept: '.xml,text/xml,application/xml,text/plain' },
  yaml: { id: 'yaml', label: 'YAML', ext: 'yaml', mime: 'application/yaml', accept: '.yaml,.yml,text/plain' },
  csv: { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv', accept: '.csv,text/csv,text/plain' },
  tsv: { id: 'tsv', label: 'TSV', ext: 'tsv', mime: 'text/tab-separated-values', accept: '.tsv,.tab,.txt,text/plain' },
  html: { id: 'html', label: t('Bảng HTML'), ext: 'html', mime: 'text/html', accept: '.html' },
  string: { id: 'string', label: t('Chuỗi (string)'), ext: 'txt', mime: 'text/plain', accept: '.txt,text/plain' },
}

export const SOURCES: FormatId[] = ['json', 'xml', 'yaml', 'csv', 'tsv', 'string']

/** Các đích hợp lý cho từng nguồn — đây là ma trận cặp được hỗ trợ. */
export const TARGETS: Record<FormatId, FormatId[]> = {
  json: ['xml', 'yaml', 'csv', 'tsv', 'html', 'string'],
  xml: ['json', 'yaml', 'csv', 'tsv', 'html', 'string'],
  yaml: ['json', 'xml', 'csv', 'tsv', 'html', 'string'],
  csv: ['json', 'xml', 'yaml', 'tsv', 'html'],
  tsv: ['json', 'xml', 'yaml', 'csv', 'html'],
  string: ['json', 'xml'],
  html: [],
}

export const isSource = (v: string | null | undefined): v is FormatId =>
  !!v && (SOURCES as string[]).includes(v)
export const isTargetOf = (from: FormatId, v: string | null | undefined): v is FormatId =>
  !!v && (TARGETS[from] as string[]).includes(v)

export interface ConvertOptions {
  /** Thụt lề cho JSON / XML / YAML / HTML: số dấu cách, hoặc 'tab' (YAML dùng 2 khi chọn tab) */
  indent: 2 | 4 | 'tab'
  /** Dấu phân cách khi ĐỌC CSV; 'auto' = tự đoán */
  csvInDelimiter: 'auto' | ',' | ';' | '\t' | '|'
  /** Dấu phân cách khi GHI CSV */
  csvOutDelimiter: ',' | ';' | '|'
  /** Bảng (CSV/TSV/HTML) có dòng tiêu đề */
  headerRow: boolean
  /** Ghi bảng: trải dữ liệu lồng nhau thành cột "a.b.c"; tắt → ô chứa JSON */
  flatten: boolean
  /** Đọc bảng: cột "a.b.c" dựng lại thành đối tượng lồng nhau */
  unflatten: boolean
  /** Đọc bảng / XML: tự nhận số, true/false */
  detectTypes: boolean
  /** Đọc XML: giữ thuộc tính (khoá "@_tên") hay bỏ qua */
  xmlAttributes: boolean
  /** Ghi XML: tên thẻ gốc và thẻ của từng phần tử mảng */
  xmlRoot: string
  xmlItem: string
  /** Ghi string: nén JSON thành một dòng trước khi bọc */
  stringMinify: boolean
}

export const DEFAULT_OPTIONS: ConvertOptions = {
  indent: 2,
  csvInDelimiter: 'auto',
  csvOutDelimiter: ',',
  headerRow: true,
  flatten: true,
  unflatten: true,
  detectTypes: true,
  xmlAttributes: true,
  xmlRoot: 'root',
  xmlItem: 'item',
  stringMinify: true,
}

const ATTR = '@_'
const TEXT = '#text'

type Dict = Record<string, unknown>
const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)

// ───────────────────────────── Đọc ─────────────────────────────

function lineCol(text: string, pos: number): { line: number; col: number } {
  const before = text.slice(0, pos)
  const line = before.split('\n').length
  const col = pos - before.lastIndexOf('\n')
  return { line, col }
}

export function parseJson(input: string): unknown {
  try {
    return JSON.parse(input)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    const m = /position (\d+)/.exec(msg)
    // Bỏ phần "(line x column y)" tiếng Anh của V8 vì đã có vị trí tiếng Việt
    const short = msg.replace(/\s*\(line \d+ column \d+\)/, '').replace(/ in JSON at position \d+| at position \d+/, '')
    throw new Error(
      m
        ? t('JSON không hợp lệ (dòng {line}, cột {col}): {message}', { ...lineCol(input, Number(m[1])), message: short })
        : t('JSON không hợp lệ: {message}', { message: short }),
      { cause: e },
    )
  }
}

export function parseYaml(input: string): unknown {
  const docs = parseAllDocuments(input)
  for (const doc of docs) {
    const err = doc.errors[0]
    if (err) {
      const pos = err.linePos?.[0]
      const message = err.message.split('\n')[0]
      throw new Error(
        pos
          ? t('YAML không hợp lệ (dòng {line}, cột {col}): {message}', { line: pos.line, col: pos.col, message })
          : t('YAML không hợp lệ: {message}', { message }),
      )
    }
  }
  if (docs.length === 0) return null
  // Nhiều tài liệu ngăn bởi "---" → thành một mảng
  return docs.length === 1 ? docs[0].toJS() : docs.map((d) => d.toJS())
}

export function validateXml(input: string): void {
  const valid = XMLValidator.validate(input)
  if (valid !== true) {
    const { msg, line, col } = valid.err
    throw new Error(t('XML không hợp lệ (dòng {line}, cột {col}): {message}', { line, col, message: msg }))
  }
}

export function parseXml(input: string, o: Pick<ConvertOptions, 'detectTypes' | 'xmlAttributes'>): unknown {
  validateXml(input)
  const parser = new XMLParser({
    ignoreAttributes: !o.xmlAttributes,
    attributeNamePrefix: ATTR,
    textNodeName: TEXT,
    parseTagValue: o.detectTypes,
    parseAttributeValue: o.detectTypes,
    ignoreDeclaration: true,
    ignorePiTags: true,
  })
  const value = parser.parse(input) as unknown
  if (isDict(value) && Object.keys(value).length === 0) throw new Error(t('XML không có phần tử nào.'))
  return value
}

/** Chỉ coi là số khi đổi qua lại không mất thông tin (giữ "0123", số điện thoại, số quá dài…). */
function typed(cell: string): unknown {
  if (cell === 'true') return true
  if (cell === 'false') return false
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(cell) && cell.replace(/\D/g, '').length <= 15) return Number(cell)
  return cell
}

function setPath(target: Dict, path: string, value: unknown) {
  const parts = path.split('.')
  if (parts.some((p) => p === '' || p === '__proto__' || p === 'constructor' || p === 'prototype')) {
    // Tên cột lạ (rỗng giữa các dấu chấm, hoặc khoá nguy hiểm) → giữ nguyên làm một khoá phẳng
    Object.defineProperty(target, path, { value, enumerable: true, writable: true, configurable: true })
    return
  }
  let node: Dict | unknown[] = target
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i]
    const last = i === parts.length - 1
    const nextIsIndex = !last && /^\d+$/.test(parts[i + 1])
    const slot = (node as Dict)[key]
    if (last) {
      ;(node as Dict)[key] = value
    } else if (typeof slot === 'object' && slot !== null) {
      node = slot as Dict | unknown[]
    } else {
      const created: Dict | unknown[] = nextIsIndex ? [] : {}
      ;(node as Dict)[key] = created
      node = created
    }
  }
}

/** Bảng (mảng dòng) → giá trị JS: có tiêu đề → mảng đối tượng; không → mảng của mảng. */
export function rowsToValue(
  rows: string[][],
  o: Pick<ConvertOptions, 'headerRow' | 'unflatten' | 'detectTypes'>,
): unknown {
  const conv = (c: string) => (o.detectTypes ? typed(c) : c)
  // Bỏ các dòng trống hoàn toàn (thường là dòng cuối file)
  const data = rows.filter((r) => r.some((c) => c !== ''))
  if (!o.headerRow) return data.map((r) => r.map(conv))
  if (data.length === 0) return []
  const seen = new Map<string, number>()
  const header = data[0].map((h, i) => {
    const base = h.trim() || `cot_${i + 1}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return n === 0 ? base : `${base}_${n + 1}`
  })
  return data.slice(1).map((r) => {
    const obj: Dict = {}
    header.forEach((h, i) => {
      const v = conv(r[i] ?? '')
      if (o.unflatten && h.includes('.')) {
        // Ô trống ở cột lồng nhau = dòng này không có giá trị đó (vd mảng ngắn hơn) → bỏ qua
        if (v !== '') setPath(obj, h, v)
      } else Object.defineProperty(obj, h, { value: v, enumerable: true, writable: true, configurable: true })
    })
    return obj
  })
}

/** Giải một chuỗi kiểu literal ("a\n\"b\"") về văn bản gốc. Có hay không có cặp ngoặc kép đều nhận. */
export function unescapeString(input: string): string {
  const s = input.trim()
  if (s === '') return ''
  const quoted = s.length >= 2 && s.startsWith('"') && s.endsWith('"')
  try {
    const out: unknown = JSON.parse(quoted ? s : `"${s.replace(/\r?\n/g, '\\n')}"`)
    if (typeof out !== 'string') throw new Error(t('không phải chuỗi'))
    return out
  } catch (e) {
    // Không có ngoặc kép bao ngoài và không giải được → coi như văn bản chưa hề bị thoát
    if (!quoted) return s
    throw new Error(
      t('Chuỗi không hợp lệ: {message}. Kiểm tra các ký tự thoát (\\n, \\", \\\\…).', {
        message: e instanceof Error ? e.message : String(e),
      }),
      { cause: e },
    )
  }
}

// ───────────────────────────── Ghi ─────────────────────────────

const indentUnit = (i: ConvertOptions['indent']) => (i === 'tab' ? '\t' : ' '.repeat(i))

export function toJson(value: unknown, indent: ConvertOptions['indent']): string {
  return JSON.stringify(value ?? null, null, indentUnit(indent))
}

export function toYaml(value: unknown, indent: ConvertOptions['indent']): string {
  return yamlStringify(value, { indent: indent === 'tab' ? 2 : indent, lineWidth: 0 })
}

/** Tên thẻ XML hợp lệ: thay ký tự cấm bằng "_", thêm "_" nếu bắt đầu bằng số/dấu. */
export function xmlName(name: string): string {
  let n = name.trim().replace(/[^\p{L}\p{N}_.\-:]/gu, '_')
  if (n === '' || !/^[\p{L}_]/u.test(n)) n = `_${n}`
  if (/^xml/i.test(n)) n = `_${n}`
  return n
}

/** Chuẩn hoá giá trị cho XMLBuilder: sửa tên khoá, mảng lồng mảng → bọc trong thẻ item, null → rỗng. */
function xmlReady(value: unknown, item: string): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => (Array.isArray(v) ? { [item]: xmlReady(v, item) } : xmlReady(v, item)))
  }
  if (isDict(value)) {
    const out: Dict = {}
    for (const [k, v] of Object.entries(value)) {
      const key = k === TEXT ? TEXT : k.startsWith(ATTR) ? ATTR + xmlName(k.slice(ATTR.length)) : xmlName(k)
      const ready = k.startsWith(ATTR) && typeof v === 'object' && v !== null ? JSON.stringify(v) : xmlReady(v, item)
      Object.defineProperty(out, key, { value: ready, enumerable: true, writable: true, configurable: true })
    }
    return out
  }
  if (value === null || value === undefined) return ''
  return value
}

export function toXml(value: unknown, o: Pick<ConvertOptions, 'indent' | 'xmlRoot' | 'xmlItem'>): string {
  const root = xmlName(o.xmlRoot || 'root')
  const item = xmlName(o.xmlItem || 'item')
  // XML cần đúng một phần tử gốc: đối tượng có đúng một khoá (không phải mảng) thì dùng luôn khoá đó
  let rooted: unknown
  if (isDict(value)) {
    const keys = Object.keys(value)
    const single = keys.length === 1 && !keys[0].startsWith(ATTR) && keys[0] !== TEXT && !Array.isArray(value[keys[0]])
    rooted = single ? value : { [root]: value }
  } else if (Array.isArray(value)) {
    rooted = { [root]: { [item]: value } }
  } else {
    rooted = { [root]: value }
  }
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: ATTR,
    textNodeName: TEXT,
    format: true,
    indentBy: indentUnit(o.indent),
    suppressEmptyNode: true,
    suppressBooleanAttributes: false,
  })
  const body = String(builder.build(xmlReady(rooted, item))).trimEnd()
  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`
}

/** Tìm "danh sách bản ghi" trong một giá trị bất kỳ: đi xuyên các đối tượng chỉ có một khoá (thẻ gốc XML…). */
export function findRecords(value: unknown): unknown[] {
  let v = value
  for (let depth = 0; depth < 8; depth++) {
    if (Array.isArray(v)) return v
    if (!isDict(v)) break
    const keys = Object.keys(v).filter((k) => !k.startsWith(ATTR) && k !== TEXT)
    if (keys.length !== 1) break
    const inner = v[keys[0]]
    if (Array.isArray(inner)) return inner
    if (!isDict(inner)) break
    v = inner
  }
  return v === null || v === undefined ? [] : [v]
}

const cellOf = (v: unknown): string =>
  v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)

function flattenInto(out: Map<string, string>, prefix: string, v: unknown) {
  if (typeof v === 'object' && v !== null) {
    // Thuộc tính XML ("@_id") đứng trước các thẻ con cho bảng dễ đọc
    const entries = Array.isArray(v)
      ? v.map((x, i) => [String(i), x] as const)
      : Object.entries(v).sort((a, b) => Number(b[0].startsWith(ATTR)) - Number(a[0].startsWith(ATTR)))
    if (entries.length === 0) out.set(prefix, Array.isArray(v) ? '[]' : '{}')
    for (const [k, x] of entries) flattenInto(out, prefix ? `${prefix}.${k}` : k, x)
  } else {
    out.set(prefix, cellOf(v))
  }
}

/** Giá trị JS → bảng. Cột là hợp các khoá theo thứ tự xuất hiện đầu tiên. */
export function valueToRows(value: unknown, o: Pick<ConvertOptions, 'headerRow' | 'flatten'>): string[][] {
  const records = findRecords(value)
  // Mảng của mảng → đã là bảng
  if (records.length > 0 && records.every(Array.isArray)) {
    return (records as unknown[][]).map((r) => r.map(cellOf))
  }
  const header: string[] = []
  const index = new Map<string, number>()
  const lines = records.map((rec) => {
    const cells = new Map<string, string>()
    if (isDict(rec)) {
      if (o.flatten) flattenInto(cells, '', rec)
      else for (const [k, v] of Object.entries(rec)) cells.set(k, cellOf(v))
    } else {
      cells.set('value', cellOf(rec))
    }
    for (const k of cells.keys()) {
      if (!index.has(k)) {
        index.set(k, header.length)
        header.push(k)
      }
    }
    return cells
  })
  const rows = lines.map((cells) => header.map((h) => cells.get(h) ?? ''))
  return o.headerRow ? [header, ...rows] : rows
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Bảng → mã HTML <table> sạch (ô đã escape; xuống dòng trong ô thành <br>). */
export function rowsToHtml(rows: string[][], o: Pick<ConvertOptions, 'headerRow' | 'indent'>): string {
  const pad = indentUnit(o.indent)
  const cell = (tag: string, c: string) => `${pad.repeat(3)}<${tag}>${escapeHtml(c).replace(/\r?\n/g, '<br>')}</${tag}>`
  const width = Math.max(0, ...rows.map((r) => r.length))
  const tr = (r: string[], tag: string) =>
    [`${pad.repeat(2)}<tr>`, ...Array.from({ length: width }, (_, i) => cell(tag, r[i] ?? '')), `${pad.repeat(2)}</tr>`].join('\n')
  const out = ['<table>']
  const body = o.headerRow ? rows.slice(1) : rows
  if (o.headerRow && rows.length > 0) out.push(`${pad}<thead>`, tr(rows[0], 'th'), `${pad}</thead>`)
  out.push(`${pad}<tbody>`, ...body.map((r) => tr(r, 'td')), `${pad}</tbody>`, '</table>')
  return out.join('\n') + '\n'
}

/** Văn bản → chuỗi literal có ngoặc kép, mọi ký tự đặc biệt đã thoát. */
export const escapeString = (text: string) => JSON.stringify(text)

// ───────────────────────────── Ghép lại ─────────────────────────────

function readRows(input: string, from: 'csv' | 'tsv', o: ConvertOptions): string[][] {
  const delimiter = from === 'tsv' ? '\t' : o.csvInDelimiter === 'auto' ? detectDelimiter(input) : o.csvInDelimiter
  return parseCsv(input, delimiter)
}

function readValue(input: string, from: FormatId, o: ConvertOptions): unknown {
  switch (from) {
    case 'json':
      return parseJson(input)
    case 'yaml':
      return parseYaml(input)
    case 'xml':
      return parseXml(input, o)
    case 'csv':
    case 'tsv':
      return rowsToValue(readRows(input, from, o), o)
    default:
      throw new Error(t('Định dạng nguồn không hỗ trợ.'))
  }
}

export function convert(input: string, from: FormatId, to: FormatId, options: Partial<ConvertOptions> = {}): string {
  const o = { ...DEFAULT_OPTIONS, ...options }
  if (!TARGETS[from].includes(to)) {
    throw new Error(t('Chưa hỗ trợ chuyển {from} sang {to}.', { from: FORMATS[from].label, to: FORMATS[to].label }))
  }
  if (input.trim() === '') return ''

  // Chuỗi literal → văn bản gốc, rồi kiểm tra & làm đẹp theo đích
  if (from === 'string') {
    const text = unescapeString(input)
    if (to === 'json') return toJson(parseJson(text), o.indent)
    validateXml(text)
    return text
  }

  if (to === 'string') {
    if (from === 'json') {
      const value = parseJson(input)
      return escapeString(o.stringMinify ? JSON.stringify(value) : input.trim())
    }
    if (from === 'xml') validateXml(input)
    else parseYaml(input)
    return escapeString(input.replace(/\r\n/g, '\n').trimEnd())
  }

  // Bảng → bảng: đi thẳng qua các dòng, không ép kiểu, không mất cột
  const tabularFrom = from === 'csv' || from === 'tsv'
  const tabularTo = to === 'csv' || to === 'tsv' || to === 'html'
  const rows = tabularTo
    ? tabularFrom
      ? readRows(input, from, o).filter((r) => r.some((c) => c !== ''))
      : valueToRows(readValue(input, from, o), o)
    : null

  if (rows) {
    if (to === 'html') return rowsToHtml(rows, o)
    return toCsv(rows, to === 'tsv' ? '\t' : o.csvOutDelimiter)
  }

  const value = readValue(input, from, o)
  if (to === 'json') return toJson(value, o.indent)
  if (to === 'yaml') return toYaml(value, o.indent)
  return toXml(value, o)
}
