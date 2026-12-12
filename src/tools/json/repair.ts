import JSON5 from 'json5'
import { t } from '../../i18n/index.ts'

export interface RepairResult {
  ok: boolean
  /** JSON hợp lệ (một dòng) nếu sửa được */
  text: string
  /** Những gì đã sửa, kèm số lần */
  changes: { label: string; count: number }[]
  /** Lý do không sửa được */
  error?: string
}

const SMART_OPEN = '“”‘’'
const CLOSER: Record<string, string> = { '“': '”', '”': '”', '‘': '’', '’': '’' }
const WORDS: Record<string, string> = {
  true: 'true',
  false: 'false',
  null: 'null',
  none: 'null',
  nil: 'null',
  undefined: 'null',
  nan: 'null',
  infinity: 'null',
}
const SIMPLE_ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', '0': '\0' }

class GiveUp extends Error {}

/**
 * Trình phân tích "dễ tính": đọc JSON hỏng và phát lại JSON chuẩn,
 * ghi nhận từng loại sửa chữa. Không dùng eval.
 */
function lenient(src: string, note: (label: string) => void): string {
  let i = 0
  const n = src.length
  let depth = 0

  const skip = () => {
    for (;;) {
      const c = src[i]
      if (c === undefined) return
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '﻿' || c === ' ') {
        i++
      } else if (c === '/' && src[i + 1] === '/') {
        note(t('Bỏ chú thích@@done'))
        while (i < n && src[i] !== '\n') i++
      } else if (c === '/' && src[i + 1] === '*') {
        note(t('Bỏ chú thích@@done'))
        const end = src.indexOf('*/', i + 2)
        i = end === -1 ? n : end + 2
      } else if (c === '#' ) {
        note(t('Bỏ chú thích@@done'))
        while (i < n && src[i] !== '\n') i++
      } else {
        return
      }
    }
  }

  const quoted = (): string => {
    const open = src[i]
    const close = open === '"' || open === "'" ? open : CLOSER[open]
    if (open === "'") note(t('Đổi nháy đơn thành nháy kép'))
    else if (open !== '"') note(t('Đổi nháy cong thành nháy kép'))
    i++
    let out = ''
    for (;;) {
      if (i >= n) {
        note(t('Đóng chuỗi còn thiếu dấu nháy'))
        break
      }
      const c = src[i]
      if (c === close || (open !== '"' && open !== "'" && c === open)) {
        i++
        break
      }
      if (c === '\\') {
        const e = src[i + 1]
        if (e === undefined) {
          i++
          break
        }
        if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
          out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16))
          i += 6
        } else if (e === 'x' && /^[0-9a-fA-F]{2}$/.test(src.slice(i + 2, i + 4))) {
          note(t('Sửa ký tự thoát không hợp lệ'))
          out += String.fromCharCode(parseInt(src.slice(i + 2, i + 4), 16))
          i += 4
        } else if (e in SIMPLE_ESC) {
          if (e === 'v' || e === '0') note(t('Sửa ký tự thoát không hợp lệ'))
          out += SIMPLE_ESC[e]
          i += 2
        } else if (e === '\n') {
          i += 2 // nối dòng kiểu JS
        } else {
          if (!'"\\/'.includes(e) && !(e === "'" && open === "'")) note(t('Sửa ký tự thoát không hợp lệ'))
          out += e
          i += 2
        }
      } else {
        if (c === '\n' || c === '\r' || c === '\t') {
          if (open === '"') note(t('Thoát ký tự xuống dòng/tab trong chuỗi'))
        }
        out += c
        i++
      }
    }
    return out
  }

  const isQuote = (c: string | undefined) => c !== undefined && (c === '"' || c === "'" || SMART_OPEN.includes(c))

  const number = (): string | null => {
    const m = /^[+-]?(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/.exec(src.slice(i, i + 80))
    if (!m) return null
    const after = src[i + m[0].length]
    // "12abc", "1.2.3", ngày tháng… → không phải số
    if (after !== undefined && !/[\s,\]}:;/#]/.test(after)) return null
    let raw = m[0]
    i += raw.length
    const original = raw
    if (/^[+-]?0[xX]/.test(raw)) {
      const neg = raw[0] === '-'
      raw = (neg ? '-' : '') + BigInt(raw.replace(/^[+-]/, '')).toString()
    } else {
      if (raw[0] === '+') raw = raw.slice(1)
      raw = raw.replace(/^(-?)\./, '$10.').replace(/\.(?=$|[eE])/, '')
      raw = raw.replace(/^(-?)0+(?=\d)/, '$1')
    }
    if (raw !== original) note(t('Chuẩn hoá số (dấu +, số 0 thừa, hệ 16…)'))
    return raw
  }

  const bareword = (stops: string): string => {
    const start = i
    while (i < n && !stops.includes(src[i]) && src[i] !== '\n' && src[i] !== '\r') {
      if (src[i] === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) break
      i++
    }
    return src.slice(start, i).trim()
  }

  const value = (): string => {
    skip()
    const c = src[i]
    if (c === undefined) {
      if (depth === 0) throw new GiveUp()
      note(t('Thêm giá trị null còn thiếu'))
      return 'null'
    }
    if (c === '{') return object()
    if (c === '[') return array()
    if (isQuote(c)) return JSON.stringify(quoted())
    const num = number()
    if (num !== null) return num
    if (c === '}' || c === ']' || c === ',' || c === ':') {
      if (depth === 0) throw new GiveUp()
      note(t('Thêm giá trị null còn thiếu'))
      return 'null'
    }
    const word = bareword(',}];')
    if (word === '') throw new GiveUp()
    const mapped = WORDS[word.toLowerCase().replace(/^[+-]/, '')]
    if (mapped !== undefined) {
      if (word !== mapped) note(t('Đổi {word} thành {mapped}', { word, mapped }))
      return mapped
    }
    // Cả tài liệu chỉ là chữ trần (hoặc HTML…) thì không phải JSON hỏng — không đoán bừa
    if (depth === 0 || /[{}[\]<>]/.test(word)) throw new GiveUp()
    note(t('Thêm dấu nháy cho chuỗi không có nháy'))
    return JSON.stringify(word)
  }

  const guard = () => {
    if (++depth > 2000) throw new GiveUp()
  }

  const object = (): string => {
    guard()
    i++
    const parts: string[] = []
    for (;;) {
      skip()
      const c = src[i]
      if (c === undefined) {
        note(t('Đóng ngoặc còn thiếu'))
        break
      }
      if (c === '}') {
        i++
        break
      }
      if (c === ']') {
        // ngoặc đóng sai loại: coi như đóng đối tượng
        note(t('Sửa ngoặc đóng sai loại'))
        i++
        break
      }
      if (c === ',') {
        note(t('Bỏ dấu phẩy thừa'))
        i++
        continue
      }
      let key: string
      if (isQuote(c)) {
        key = quoted()
      } else {
        key = bareword(':=,}')
        if (key === '' || /[{}[\]]/.test(key)) throw new GiveUp()
        note(t('Thêm dấu nháy cho tên khoá'))
      }
      skip()
      if (src[i] === ':') {
        i++
      } else if (src[i] === '=') {
        note(t('Đổi dấu = thành dấu :'))
        i += src[i + 1] === '>' ? 2 : 1
      } else {
        note(t('Thêm dấu : còn thiếu'))
      }
      const v = value()
      parts.push(`${JSON.stringify(key)}:${v}`)
      skip()
      if (src[i] === ',') {
        i++
        skip()
        if (src[i] === '}' || src[i] === undefined) note(t('Bỏ dấu phẩy thừa'))
      } else if (src[i] === ';') {
        note(t('Đổi dấu ; thành dấu ,'))
        i++
      } else if (src[i] !== '}' && src[i] !== undefined && src[i] !== ']') {
        note(t('Thêm dấu phẩy còn thiếu'))
      }
    }
    depth--
    return `{${parts.join(',')}}`
  }

  const array = (): string => {
    guard()
    i++
    const parts: string[] = []
    for (;;) {
      skip()
      const c = src[i]
      if (c === undefined) {
        note(t('Đóng ngoặc còn thiếu'))
        break
      }
      if (c === ']') {
        i++
        break
      }
      if (c === '}') {
        note(t('Sửa ngoặc đóng sai loại'))
        i++
        break
      }
      if (c === ',') {
        note(t('Bỏ dấu phẩy thừa'))
        i++
        continue
      }
      parts.push(value())
      skip()
      if (src[i] === ',') {
        i++
        skip()
        if (src[i] === ']' || src[i] === undefined) note(t('Bỏ dấu phẩy thừa'))
      } else if (src[i] !== ']' && src[i] !== undefined && src[i] !== '}') {
        note(t('Thêm dấu phẩy còn thiếu'))
      }
    }
    depth--
    return `[${parts.join(',')}]`
  }

  const roots: string[] = [value()]
  for (;;) {
    skip()
    if (i >= n) break
    if (src[i] === ';' || src[i] === ',') {
      i++
      continue
    }
    if (src[i] === '}' || src[i] === ']') {
      note(t('Bỏ ngoặc đóng thừa'))
      i++
      continue
    }
    const before = i
    roots.push(value())
    if (i === before) throw new GiveUp()
  }
  if (roots.length > 1) {
    note(t('Gộp nhiều giá trị gốc thành một mảng'))
    return `[${roots.join(',')}]`
  }
  return roots[0]
}

/** Bỏ những lớp vỏ hay gặp quanh JSON: khối ```json, `var x = …;`, lời gọi JSONP. */
function unwrap(text: string, note: (label: string) => void): string {
  let s = text.trim()
  const fence = /^```[\w-]*\s*\n([\s\S]*?)\n?```$/.exec(s)
  if (fence) {
    note(t('Bỏ khung ``` của Markdown'))
    s = fence[1].trim()
  }
  const assign = /^(?:export\s+default\s+|(?:(?:export\s+)?(?:const|let|var)\s+)?[\w$.]+\s*=\s*)(?=[[{])/.exec(s)
  if (assign) {
    note(t('Bỏ phần gán biến phía trước'))
    s = s.slice(assign[0].length).replace(/;\s*$/, '')
  }
  const jsonp = /^[\w$.]+\s*\(\s*(?=[[{])/.exec(s)
  if (jsonp && /\)\s*;?\s*$/.test(s)) {
    note(t('Bỏ lời gọi hàm bao ngoài (JSONP)'))
    s = s.slice(jsonp[0].length).replace(/\)\s*;?\s*$/, '')
  }
  return s
}

function isValid(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

export function repair(input: string): RepairResult {
  if (input.trim() === '') return { ok: false, text: '', changes: [], error: t('Chưa có gì để sửa.') }
  if (isValid(input)) return { ok: true, text: input, changes: [] }

  const counts = new Map<string, number>()
  const note = (label: string) => counts.set(label, (counts.get(label) ?? 0) + 1)
  const changes = () => [...counts].map(([label, count]) => ({ label, count }))

  try {
    const text = lenient(unwrap(input, note), note)
    if (isValid(text)) return { ok: true, text, changes: changes() }
  } catch (e) {
    if (!(e instanceof GiveUp) && !(e instanceof RangeError)) throw e
  }
  // Phương án dự phòng: cú pháp JSON5 chuẩn
  try {
    const text = JSON.stringify(JSON5.parse(input))
    if (text !== undefined) {
      return { ok: true, text, changes: [{ label: t('Đọc theo cú pháp JSON5 rồi ghi lại thành JSON chuẩn'), count: 1 }] }
    }
  } catch {
    // rơi xuống dưới
  }
  return {
    ok: false,
    text: '',
    changes: [],
    error: t('Không tự sửa được — cấu trúc hỏng quá nặng. Hãy xem vị trí lỗi bên dưới và sửa tay.'),
  }
}
