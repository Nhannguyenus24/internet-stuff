/** Các thao tác của thanh công cụ soạn Markdown — hàm thuần, dễ kiểm thử. */

export interface Edit {
  /** Thay đoạn [from, to) bằng `insert` */
  from: number
  to: number
  insert: string
  /** Vùng chọn sau khi sửa (vị trí tuyệt đối trong văn bản mới) */
  selStart: number
  selEnd: number
}

/** Bọc vùng chọn bằng `before`/`after`; bỏ bọc nếu đã có. Không chọn gì thì chèn chữ mẫu và chọn chữ mẫu. */
export function wrap(text: string, s: number, e: number, before: string, after: string, placeholder: string): Edit {
  const sel = text.slice(s, e)
  // Đã bọc sẵn (bên ngoài vùng chọn) → bỏ bọc
  if (text.slice(s - before.length, s) === before && text.slice(e, e + after.length) === after) {
    return { from: s - before.length, to: e + after.length, insert: sel, selStart: s - before.length, selEnd: e - before.length }
  }
  // Vùng chọn tự chứa ký hiệu bọc → bỏ bọc
  if (sel.length >= before.length + after.length && sel.startsWith(before) && sel.endsWith(after) && sel.length > 0) {
    const inner = sel.slice(before.length, sel.length - after.length)
    return { from: s, to: e, insert: inner, selStart: s, selEnd: s + inner.length }
  }
  // Giữ khoảng trắng đầu/cuối vùng chọn ở ngoài ký hiệu ("**chữ **" không hợp lệ trong Markdown)
  const lead = /^\s*/.exec(sel)![0]
  const trail = sel.trim() ? /\s*$/.exec(sel)![0] : ''
  const core = sel.slice(lead.length, sel.length - trail.length) || placeholder
  const insert = lead + before + core + after + trail
  const start = s + lead.length + before.length
  return { from: s, to: e, insert, selStart: start, selEnd: start + core.length }
}

/** Mở rộng vùng chọn ra trọn các dòng. */
export function lineRange(text: string, s: number, e: number): [number, number] {
  const from = text.lastIndexOf('\n', s - 1) + 1
  let end = e > s && text[e - 1] === '\n' ? e - 1 : e
  if (end < from) end = from
  const nl = text.indexOf('\n', end)
  return [from, nl === -1 ? text.length : nl]
}

const LIST_MARK = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] |> ?)/

export type LineKind = 'quote' | 'ul' | 'ol' | 'task'

/** Bật/tắt ký hiệu đầu dòng (trích dẫn, danh sách…) cho mọi dòng trong vùng chọn. */
export function toggleLines(text: string, s: number, e: number, kind: LineKind): Edit {
  const [from, to] = lineRange(text, s, e)
  const lines = text.slice(from, to).split('\n')
  const test: Record<LineKind, RegExp> = {
    quote: /^\s*> ?/,
    ul: /^\s*[-*+] (?!\[[ xX]\] )/,
    ol: /^\s*\d+[.)] /,
    task: /^\s*[-*+] \[[ xX]\] /,
  }
  const nonEmpty = lines.filter((l) => l.trim())
  const allHave = nonEmpty.length > 0 && nonEmpty.every((l) => test[kind].test(l))
  let n = 0
  const out = lines.map((line) => {
    if (!line.trim() && lines.length > 1) return line
    if (allHave) return line.replace(test[kind], (m) => /^\s*/.exec(m)![0])
    const m = LIST_MARK.exec(line)
    const indent = m ? m[1] : /^\s*/.exec(line)![0]
    const body = line.slice(m ? m[0].length : indent.length)
    n++
    const mark = kind === 'quote' ? '> ' : kind === 'ul' ? '- ' : kind === 'task' ? '- [ ] ' : `${n}. `
    return indent + mark + body
  })
  const insert = out.join('\n')
  return { from, to, insert, selStart: from === to ? from + insert.length : from, selEnd: from + insert.length }
}

/** Đổi cấp tiêu đề của dòng hiện tại: thường → H1 → H2 → H3 → thường. */
export function cycleHeading(text: string, s: number): Edit {
  const [from, to] = lineRange(text, s, s)
  const line = text.slice(from, to)
  const m = /^(#{1,6}) +/.exec(line)
  const level = m ? m[1].length : 0
  const body = m ? line.slice(m[0].length) : line
  const next = level >= 3 ? '' : '#'.repeat(level + 1) + ' '
  const insert = next + body
  const caret = from + insert.length
  return { from, to, insert, selStart: caret, selEnd: caret }
}

/** Chèn một khối (bảng, khối code, đường kẻ) thành đoạn riêng, cách đoạn trước/sau một dòng trống. */
export function insertBlock(text: string, s: number, e: number, block: string, selectFrom?: number, selectLen = 0): Edit {
  const before = text.slice(0, s)
  const after = text.slice(e)
  const pre = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  const post = after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
  const insert = pre + block + post
  const base = s + pre.length
  const start = selectFrom === undefined ? base + block.length : base + selectFrom
  return { from: s, to: e, insert, selStart: start, selEnd: start + selectLen }
}

/** Liên kết / ảnh: dùng chữ đang chọn làm nhãn, chọn sẵn phần URL để gõ đè. */
export function insertLink(text: string, s: number, e: number, label: string, image = false): Edit {
  const sel = text.slice(s, e).trim()
  const isUrl = /^https?:\/\/\S+$/.test(sel)
  const shown = isUrl ? label : sel || label
  const url = isUrl ? sel : 'https://'
  const insert = `${image ? '!' : ''}[${shown}](${url})`
  const urlStart = s + insert.length - 1 - url.length
  // Có URL sẵn → chọn nhãn để gõ; chưa có → chọn "https://"
  return isUrl || !sel
    ? { from: s, to: e, insert, selStart: s + (image ? 2 : 1), selEnd: s + (image ? 2 : 1) + shown.length }
    : { from: s, to: e, insert, selStart: urlStart, selEnd: urlStart + url.length }
}

/** Bảng mẫu `cols` cột × `rows` dòng. */
export function tableTemplate(header: string[], rows: number): string {
  const head = `| ${header.join(' | ')} |`
  const sep = `| ${header.map(() => '---').join(' | ')} |`
  const body = Array.from({ length: rows }, () => `| ${header.map(() => '   ').join(' | ')} |`)
  return [head, sep, ...body].join('\n')
}

/** Áp dụng một Edit lên chuỗi (dùng khi trình duyệt không hỗ trợ execCommand). */
export function applyEdit(text: string, edit: Edit): string {
  return text.slice(0, edit.from) + edit.insert + text.slice(edit.to)
}
