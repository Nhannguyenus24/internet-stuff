import { XMLValidator } from 'fast-xml-parser'
import { t } from '../../i18n/index.ts'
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
          : { severity: 'error', message: text || t('XML không đúng cú pháp.') },
      ],
    }
  }
  const all = doc.getElementsByTagName('*')
  let attrs = 0
  for (const el of all) attrs += el.attributes.length
  return {
    issues: [],
    summary: t('Phần tử gốc <{root}> · {elements} phần tử · {attrs} thuộc tính', { root: doc.documentElement.nodeName, elements: all.length, attrs }),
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
    Array.isArray(v)
      ? t('1 tài liệu · gốc là danh sách {count} phần tử', { count: v.length })
      : v && typeof v === 'object'
        ? t('1 tài liệu · gốc là đối tượng {count} khoá', { count: Object.keys(v).length })
        : t('1 tài liệu · gốc là giá trị {type}', { type: typeof v })
  const summary =
    list.length === 0
      ? t('Tài liệu rỗng')
      : list.length === 1
        ? describe(list[0].toJS())
        : t('{count} tài liệu (ngăn bởi ---)', { count: list.length })
  return { issues, summary }
}

// ---------- JSON5 ----------

async function validateJson5(src: string): Promise<ValidationResult> {
  const JSON5 = (await import('json5')).default
  try {
    const v: unknown = JSON5.parse(src)
    const summary = Array.isArray(v)
      ? t('Gốc là mảng {count} phần tử', { count: v.length })
      : v && typeof v === 'object'
        ? t('Gốc là đối tượng {count} khoá', { count: Object.keys(v).length })
        : t('Gốc là giá trị {type}', { type: v === null ? 'null' : typeof v })
    return { issues: [], summary }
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

  for (const tok of tokens) {
    if (tok.type === 'decl') {
      if (/^<!doctype/i.test(tok.text)) hasDoctype = true
      if (tok.unterminated) add('error', t('Khai báo không có dấu ">" kết thúc.'), tok.start)
      continue
    }
    if (tok.type === 'comment') {
      if (tok.unterminated) add('error', t('Chú thích <!-- không có --> kết thúc.'), tok.start)
      continue
    }
    if (tok.type === 'raw') {
      if (tok.unterminated) add('error', t('Thẻ <{name}> không có thẻ đóng </{name}>.', { name: tok.name ?? '' }), tok.start)
      continue
    }
    if (tok.type !== 'tag' || !tok.name) continue
    const name = tok.name
    if (tok.unterminated) {
      add('error', t('Thẻ <{name} không có dấu ">" kết thúc.', { name: tok.close ? `/${name}` : name }), tok.start)
      continue
    }

    if (tok.close) {
      if (VOID_ELEMENTS.has(name)) {
        add('warning', t('<{name}> là thẻ rỗng, không có thẻ đóng </{name}>.', { name }), tok.start)
        continue
      }
      let idx = stack.length - 1
      while (idx >= 0 && stack[idx].name !== name) idx--
      if (idx < 0) {
        add('error', t('Thẻ đóng </{name}> không có thẻ mở tương ứng.', { name }), tok.start)
        continue
      }
      for (let k = stack.length - 1; k > idx; k--) {
        const open = stack[k]
        if (!OPTIONAL_END.has(open.name)) {
          const p = at(open.start)
          add('error', t('Thẻ <{open}> mở ở dòng {line} chưa được đóng trước </{name}>.', { open: open.name, line: p.line, name }), tok.start)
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
    for (const a of tok.attrs ?? []) {
      if (seen.has(a.name)) add('error', t('Thuộc tính "{attr}" bị lặp lại trong thẻ <{name}>.', { attr: a.name, name }), tok.start)
      seen.add(a.name)
      if (a.name === 'id' && a.value) {
        const first = ids.get(a.value)
        if (first !== undefined) {
          add('error', t('id="{id}" bị trùng (đã dùng ở dòng {line}).', { id: a.value, line: at(first).line }), tok.start)
        } else {
          ids.set(a.value, tok.start)
        }
      }
    }
    if (name === 'img' && !seen.has('alt')) add('warning', t('Thẻ <img> thiếu thuộc tính alt (mô tả cho trình đọc màn hình).'), tok.start)
    if (name === 'html' && !seen.has('lang')) add('info', t('Thẻ <html> nên có thuộc tính lang (vd lang="vi").'), tok.start)

    // đóng ngầm theo quy tắc HTML
    const top = stack[stack.length - 1]
    if (top) {
      if (top.name === 'p' && CLOSES_P.has(name)) stack.pop()
      else if (SIBLING_CLOSES[name]?.includes(top.name)) {
        while (stack.length && SIBLING_CLOSES[name].includes(stack[stack.length - 1].name)) stack.pop()
      }
    }

    if (VOID_ELEMENTS.has(name)) continue
    if (tok.selfClosing) {
      if (foreign > 0) continue
      add('warning', t('<{name}/> — HTML không có cú pháp tự đóng cho thẻ này; trình duyệt coi như thẻ mở <{name}>.', { name }), tok.start)
    }
    if (name === 'svg' || name === 'math') foreign++
    stack.push({ name, start: tok.start })
  }

  for (const open of stack) {
    if (!OPTIONAL_END.has(open.name)) add('error', t('Thẻ <{name}> chưa được đóng.', { name: open.name }), open.start)
  }
  if (hasHtml && !hasDoctype) add('info', t('Thiếu <!DOCTYPE html> ở đầu tài liệu — trình duyệt sẽ chạy chế độ tương thích cũ.'))
  if (hasHead && !hasTitle) add('warning', t('Thiếu thẻ <title> trong <head>.'))

  const order = { error: 0, warning: 1, info: 2 }
  issues.sort((a, b) => order[a.severity] - order[b.severity] || (a.line ?? 0) - (b.line ?? 0))
  return { issues, summary: t('{elements} thẻ mở · {ids} id', { elements, ids: ids.size }) }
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
