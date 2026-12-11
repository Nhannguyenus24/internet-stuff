import { XMLValidator } from 'fast-xml-parser'
import { lineIndex, tokenizeHtml, VOID_ELEMENTS } from './htmlTokens.ts'

export type ValidateLang = 'xml' | 'yaml' | 'html' | 'json5'

export interface Issue {
  severity: 'error' | 'warning' | 'info'
  message: string
  line?: number
  column?: number
}

export interface ValidationResult {
  issues: Issue[]
  /** Vài con số tóm tắt khi hợp lệ */
  summary?: string
}

// ---------- XML ----------

function validateXml(src: string): ValidationResult {
  const check = XMLValidator.validate(src, { allowBooleanAttributes: false })
  if (check !== true) {
    return { issues: [{ severity: 'error', message: check.err.msg, line: check.err.line, column: check.err.col }] }
  }
  // Kiểm tra chéo bằng bộ phân tích XML của trình duyệt (bắt thêm: nhiều phần tử gốc, tiền tố chưa khai báo…)
  const doc = new DOMParser().parseFromString(src, 'application/xml')
  const perr = doc.getElementsByTagName('parsererror')[0]
  if (perr) {
    const text = (perr.querySelector('div')?.textContent ?? perr.textContent ?? '').trim()
    const m = /line (\d+) at column (\d+):\s*([\s\S]*)/.exec(text)
    return {
      issues: [
        m
          ? { severity: 'error', message: m[3].trim(), line: Number(m[1]), column: Number(m[2]) }
          : { severity: 'error', message: text || 'XML không đúng cú pháp.' },
      ],
    }
  }
  const all = doc.getElementsByTagName('*')
  let attrs = 0
  for (const el of all) attrs += el.attributes.length
  return {
    issues: [],
    summary: `Phần tử gốc <${doc.documentElement.nodeName}> · ${all.length} phần tử · ${attrs} thuộc tính`,
  }
}

// ---------- YAML ----------

async function validateYaml(src: string): Promise<ValidationResult> {
  const { parseAllDocuments } = await import('yaml')
  const docs = parseAllDocuments(src, { prettyErrors: true, uniqueKeys: true })
  const issues: Issue[] = []
  const list = Array.isArray(docs) ? docs : []
  for (const doc of list) {
    for (const e of doc.errors) {
      issues.push({
        severity: 'error',
        message: e.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, ''),
        line: e.linePos?.[0].line,
        column: e.linePos?.[0].col,
      })
    }
    for (const w of doc.warnings) {
      issues.push({
        severity: 'warning',
        message: w.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, ''),
        line: w.linePos?.[0].line,
        column: w.linePos?.[0].col,
      })
    }
  }
  if (issues.some((i) => i.severity === 'error')) return { issues }
  const describe = (v: unknown) =>
    Array.isArray(v) ? `danh sách ${v.length} phần tử` : v && typeof v === 'object' ? `đối tượng ${Object.keys(v).length} khoá` : `giá trị ${typeof v}`
  const summary =
    list.length === 0
      ? 'Tài liệu rỗng'
      : list.length === 1
        ? `1 tài liệu · gốc là ${describe(list[0].toJS())}`
        : `${list.length} tài liệu (ngăn bởi ---)`
  return { issues, summary }
}

// ---------- JSON5 ----------

async function validateJson5(src: string): Promise<ValidationResult> {
  const JSON5 = (await import('json5')).default
  try {
    const v: unknown = JSON5.parse(src)
    const kind = Array.isArray(v) ? `mảng ${v.length} phần tử` : v && typeof v === 'object' ? `đối tượng ${Object.keys(v).length} khoá` : `giá trị ${v === null ? 'null' : typeof v}`
    return { issues: [], summary: `Gốc là ${kind}` }
  } catch (e) {
    const err = e as { message?: string; lineNumber?: number; columnNumber?: number }
    return {
      issues: [
        {
          severity: 'error',
          message: (err.message ?? String(e)).replace(/^JSON5: /, '').replace(/ at \d+:\d+$/, ''),
          line: err.lineNumber,
          column: err.columnNumber,
        },
      ],
    }
  }
}

// ---------- HTML ----------

/** Thẻ được phép không có thẻ đóng theo chuẩn HTML. */
const OPTIONAL_END = new Set([
  'p', 'li', 'dt', 'dd', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'option', 'optgroup', 'colgroup', 'caption',
  'html', 'head', 'body', 'rt', 'rp',
])

/** Thẻ mở mới thuộc nhóm này sẽ tự đóng thẻ cùng nhóm đang mở ngay trước nó. */
const SIBLING_CLOSES: Record<string, string[]> = {
  li: ['li'],
  dt: ['dt', 'dd'],
  dd: ['dt', 'dd'],
  tr: ['tr', 'td', 'th'],
  td: ['td', 'th'],
  th: ['td', 'th'],
  thead: ['tbody', 'tfoot', 'tr', 'td', 'th'],
  tbody: ['thead', 'tbody', 'tfoot', 'tr', 'td', 'th'],
  tfoot: ['thead', 'tbody', 'tr', 'td', 'th'],
  option: ['option'],
  optgroup: ['optgroup', 'option'],
  body: ['head'],
}

/** Thẻ khối: gặp chúng thì <p> đang mở tự đóng. */
const CLOSES_P = new Set([
  'address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'figure', 'footer', 'form', 'h1', 'h2', 'h3',
  'h4', 'h5', 'h6', 'header', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul', 'details',
])

function validateHtml(src: string): ValidationResult {
  const tokens = tokenizeHtml(src)
  const at = lineIndex(src)
  const issues: Issue[] = []
  const add = (severity: Issue['severity'], message: string, offset?: number) =>
    issues.push({ severity, message, ...(offset === undefined ? {} : at(offset)) })

  const stack: { name: string; start: number }[] = []
  const ids = new Map<string, number>()
  let foreign = 0 // đang trong <svg>/<math>: cho phép thẻ tự đóng
  let hasDoctype = false
  let hasHtml = false
  let hasHead = false
  let hasTitle = false
  let elements = 0

  for (const t of tokens) {
    if (t.type === 'decl') {
      if (/^<!doctype/i.test(t.text)) hasDoctype = true
      if (t.unterminated) add('error', 'Khai báo không có dấu ">" kết thúc.', t.start)
      continue
    }
    if (t.type === 'comment') {
      if (t.unterminated) add('error', 'Chú thích <!-- không có --> kết thúc.', t.start)
      continue
    }
    if (t.type === 'raw') {
      if (t.unterminated) add('error', `Thẻ <${t.name}> không có thẻ đóng </${t.name}>.`, t.start)
      continue
    }
    if (t.type !== 'tag' || !t.name) continue
    const name = t.name
    if (t.unterminated) {
      add('error', `Thẻ <${t.close ? '/' : ''}${name} không có dấu ">" kết thúc.`, t.start)
      continue
    }

    if (t.close) {
      if (VOID_ELEMENTS.has(name)) {
        add('warning', `<${name}> là thẻ rỗng, không có thẻ đóng </${name}>.`, t.start)
        continue
      }
      let idx = stack.length - 1
      while (idx >= 0 && stack[idx].name !== name) idx--
      if (idx < 0) {
        add('error', `Thẻ đóng </${name}> không có thẻ mở tương ứng.`, t.start)
        continue
      }
      for (let k = stack.length - 1; k > idx; k--) {
        const open = stack[k]
        if (!OPTIONAL_END.has(open.name)) {
          const p = at(open.start)
          add('error', `Thẻ <${open.name}> mở ở dòng ${p.line} chưa được đóng trước </${name}>.`, t.start)
        }
      }
      stack.length = idx
      if (name === 'svg' || name === 'math') foreign = Math.max(0, foreign - 1)
      continue
    }

    // --- thẻ mở ---
    elements++
    if (name === 'html') hasHtml = true
    if (name === 'head') hasHead = true
    if (name === 'title' && foreign === 0) hasTitle = true

    const seen = new Set<string>()
    for (const a of t.attrs ?? []) {
      if (seen.has(a.name)) add('error', `Thuộc tính "${a.name}" bị lặp lại trong thẻ <${name}>.`, t.start)
      seen.add(a.name)
      if (a.name === 'id' && a.value) {
        const first = ids.get(a.value)
        if (first !== undefined) {
          add('error', `id="${a.value}" bị trùng (đã dùng ở dòng ${at(first).line}).`, t.start)
        } else {
          ids.set(a.value, t.start)
        }
      }
    }
    if (name === 'img' && !seen.has('alt')) add('warning', 'Thẻ <img> thiếu thuộc tính alt (mô tả cho trình đọc màn hình).', t.start)
    if (name === 'html' && !seen.has('lang')) add('info', 'Thẻ <html> nên có thuộc tính lang (vd lang="vi").', t.start)

    // đóng ngầm theo quy tắc HTML
    const top = stack[stack.length - 1]
    if (top) {
      if (top.name === 'p' && CLOSES_P.has(name)) stack.pop()
      else if (SIBLING_CLOSES[name]?.includes(top.name)) {
        while (stack.length && SIBLING_CLOSES[name].includes(stack[stack.length - 1].name)) stack.pop()
      }
    }

    if (VOID_ELEMENTS.has(name)) continue
    if (t.selfClosing) {
      if (foreign > 0) continue
      add('warning', `<${name}/> — HTML không có cú pháp tự đóng cho thẻ này; trình duyệt coi như thẻ mở <${name}>.`, t.start)
    }
    if (name === 'svg' || name === 'math') foreign++
    stack.push({ name, start: t.start })
  }

  for (const open of stack) {
    if (!OPTIONAL_END.has(open.name)) add('error', `Thẻ <${open.name}> chưa được đóng.`, open.start)
  }
  if (hasHtml && !hasDoctype) add('info', 'Thiếu <!DOCTYPE html> ở đầu tài liệu — trình duyệt sẽ chạy chế độ tương thích cũ.')
  if (hasHead && !hasTitle) add('warning', 'Thiếu thẻ <title> trong <head>.')

  const order = { error: 0, warning: 1, info: 2 }
  issues.sort((a, b) => order[a.severity] - order[b.severity] || (a.line ?? 0) - (b.line ?? 0))
  return { issues, summary: `${elements} thẻ mở · ${ids.size} id` }
}

export async function validateCode(src: string, lang: ValidateLang): Promise<ValidationResult> {
  switch (lang) {
    case 'xml':
      return validateXml(src)
    case 'yaml':
      return validateYaml(src)
    case 'json5':
      return validateJson5(src)
    case 'html':
      return validateHtml(src)
  }
}
