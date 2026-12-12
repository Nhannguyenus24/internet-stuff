import { t } from '../../i18n/index.ts'
/** Đọc/ghi CSV theo RFC 4180 (ô có dấu ngoặc kép, xuống dòng trong ô, "" là dấu ngoặc kép). */

export const DELIMITERS = [
  { id: ',', label: t('Dấu phẩy ( , )') },
  { id: ';', label: t('Chấm phẩy ( ; )') },
  { id: '\t', label: 'Tab' },
  { id: '|', label: t('Gạch đứng ( | )') },
] as const

/** Đoán dấu phân cách: ký tự xuất hiện nhiều nhất ngoài dấu ngoặc kép ở vài dòng đầu. */
export function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0, '|': 0 }
  let quoted = false
  let lines = 0
  for (let i = 0; i < text.length && lines < 10; i++) {
    const ch = text[i]
    if (ch === '"') quoted = !quoted
    else if (!quoted && ch in counts) counts[ch]++
    else if (!quoted && ch === '\n') lines++
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
    : ','
}

export function parseCsv(input: string, delimiter: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let i = 0
  const endRow = () => {
    row.push(cell)
    rows.push(row)
    row = []
    cell = ''
  }
  while (i < text.length) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        quoted = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell === '') {
      quoted = true
    } else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      endRow()
    } else {
      cell += ch
    }
    i++
  }
  // Dòng cuối không có ký tự xuống dòng
  if (cell !== '' || row.length > 0) endRow()
  return rows
}

function quote(cell: string, delimiter: string): string {
  return cell.includes(delimiter) || /["\r\n]/.test(cell) || /^\s|\s$/.test(cell)
    ? `"${cell.replace(/"/g, '""')}"`
    : cell
}

export function toCsv(rows: string[][], delimiter: string): string {
  return rows.map((r) => r.map((c) => quote(c, delimiter)).join(delimiter)).join('\r\n') + (rows.length ? '\r\n' : '')
}
