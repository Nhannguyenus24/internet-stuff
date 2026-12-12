import { t } from '../../i18n/index.ts'

/** Parser CSV theo RFC 4180: trường trong nháy kép, "" là dấu nháy, xuống dòng trong trường, CRLF/LF/CR. */
export function parseCsv(input: string, delimiter: string, maxRows = Infinity): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows: string[][] = []
  const n = text.length
  const d = delimiter.charCodeAt(0)
  let row: string[] = []
  let i = 0
  while (i < n && rows.length < maxRows) {
    // Đọc một trường bắt đầu tại i
    let field: string
    if (text.charCodeAt(i) === 34) {
      let buf = ''
      i++
      for (;;) {
        const q = text.indexOf('"', i)
        if (q === -1) {
          // Thiếu nháy đóng: lấy hết phần còn lại
          buf += text.slice(i)
          i = n
          break
        }
        buf += text.slice(i, q)
        if (text.charCodeAt(q + 1) === 34) {
          buf += '"'
          i = q + 2
        } else {
          i = q + 1
          break
        }
      }
      // Ký tự lạc sau nháy đóng (CSV không chuẩn) — gộp vào trường
      const start = i
      while (i < n) {
        const c = text.charCodeAt(i)
        if (c === d || c === 10 || c === 13) break
        i++
      }
      field = buf + text.slice(start, i)
    } else {
      const start = i
      while (i < n) {
        const c = text.charCodeAt(i)
        if (c === d || c === 10 || c === 13) break
        i++
      }
      field = text.slice(start, i)
    }
    row.push(field)

    const c = text.charCodeAt(i)
    if (c === d) {
      i++
      // Dấu phân cách ở cuối dữ liệu → còn một trường rỗng
      if (i >= n) {
        row.push('')
        rows.push(row)
        row = []
      }
      continue
    }
    // Hết dòng hoặc hết dữ liệu
    if (c === 13 && text.charCodeAt(i + 1) === 10) i += 2
    else if (i < n) i++
    rows.push(row)
    row = []
  }
  // Bỏ các dòng trống hoàn toàn (thường là dòng cuối file)
  return rows.filter((r) => r.length > 1 || r[0] !== '')
}

export const DELIMITERS = [
  { value: ',', label: t('Dấu phẩy ( , )') },
  { value: ';', label: t('Chấm phẩy ( ; )') },
  { value: '\t', label: t('Tab') },
  { value: '|', label: t('Gạch đứng ( | )') },
] as const

/** Chọn dấu phân cách cho ra nhiều cột nhất và đều nhất trên các dòng đầu. */
export function detectDelimiter(text: string): string {
  const head = text.slice(0, 64 * 1024)
  let best = ','
  let bestScore = 0
  for (const { value } of DELIMITERS) {
    const rows = parseCsv(head, value, 25)
    if (rows.length === 0) continue
    const counts = new Map<number, number>()
    for (const r of rows) counts.set(r.length, (counts.get(r.length) ?? 0) + 1)
    let cols = 1
    let freq = 0
    for (const [c, f] of counts) if (f > freq || (f === freq && c > cols)) [cols, freq] = [c, f]
    if (cols < 2) continue
    // Ưu tiên độ đều (tỉ lệ dòng có cùng số cột), sau đó tới số cột
    const score = (freq / rows.length) * 1000 + cols
    if (score > bestScore) [best, bestScore] = [value, score]
  }
  return best
}

export function columnName(index: number): string {
  let s = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
