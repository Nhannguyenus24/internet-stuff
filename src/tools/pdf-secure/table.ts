import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { TextItem } from 'pdfjs-dist/types/src/display/api'

/** Một ô chữ trên trang (đã gộp các mảnh liền nhau). */
interface Segment {
  text: string
  x0: number
  x1: number
  y: number
  size: number
}

export interface PageTable {
  page: number
  rows: string[][]
}

/** Lấy các mảnh chữ kèm toạ độ của một trang. */
async function pageSegments(doc: PDFDocumentProxy, n: number): Promise<Segment[]> {
  const page = await doc.getPage(n)
  const content = await page.getTextContent()
  const pieces: Segment[] = []
  for (const it of content.items as TextItem[]) {
    if (!('str' in it) || it.str.trim() === '') continue
    const [a, b, c, d, e, f] = it.transform
    // Bỏ qua chữ xoay (thường là chữ dọc lề, watermark)
    if (Math.abs(b) > Math.abs(a) * 0.2 && Math.abs(a) > 0) continue
    const size = Math.hypot(c, d) || it.height || 10
    pieces.push({ text: it.str, x0: e, x1: e + (it.width || it.str.length * size * 0.5), y: f, size })
  }
  page.cleanup()
  return pieces
}

/** Gom mảnh thành dòng theo toạ độ y, rồi gộp các mảnh sát nhau trong dòng thành một ô. */
function toLines(pieces: Segment[]): Segment[][] {
  const sorted = [...pieces].sort((p, q) => q.y - p.y || p.x0 - q.x0)
  const lines: Segment[][] = []
  let lineY = Number.NaN
  let lineSize = 0
  for (const p of sorted) {
    const current = lines.at(-1)
    if (current && Math.abs(lineY - p.y) <= Math.max(lineSize, p.size) * 0.5) current.push(p)
    else {
      lines.push([p])
      lineY = p.y
      lineSize = p.size
    }
  }
  return lines.map((line) => {
    line.sort((p, q) => p.x0 - q.x0)
    const cells: Segment[] = []
    for (const p of line) {
      const last = cells.at(-1)
      const gap = last ? p.x0 - last.x1 : Infinity
      // Khoảng trống nhỏ hơn ~1 chữ "m" coi là cùng ô (khoảng cách giữa các từ)
      if (last && gap < Math.max(last.size, p.size) * 0.9) {
        const space = gap > Math.min(last.size, p.size) * 0.12 && !/\s$/.test(last.text) && !/^\s/.test(p.text)
        last.text += (space ? ' ' : '') + p.text
        last.x1 = Math.max(last.x1, p.x1)
      } else cells.push({ ...p })
    }
    for (const c of cells) c.text = c.text.replace(/\s+/g, ' ').trim()
    return cells
  })
}

/**
 * Tìm các cột: hợp các khoảng [x0, x1] của ô ở những dòng có từ 2 ô trở lên — khoảng trống còn lại
 * giữa các vùng có chữ chính là ranh giới cột (chịu được cả cột căn trái lẫn căn phải).
 */
function columnBands(lines: Segment[][]): [number, number][] {
  const spans = lines
    .filter((l) => l.length >= 2)
    .flat()
    .map((s) => [s.x0, s.x1] as [number, number])
    .sort((p, q) => p[0] - q[0])
  const bands: [number, number][] = []
  for (const [a, b] of spans) {
    const last = bands.at(-1)
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b)
    else bands.push([a, b])
  }
  return bands
}

function bandOf(bands: [number, number][], s: Segment): number {
  let best = 0
  let bestScore = -Infinity
  bands.forEach(([a, b], i) => {
    const overlap = Math.min(b, s.x1) - Math.max(a, s.x0)
    const score = overlap > 0 ? overlap : -Math.min(Math.abs(s.x0 - b), Math.abs(a - s.x1))
    if (score > bestScore) {
      bestScore = score
      best = i
    }
  })
  return best
}

function linesToRows(lines: Segment[][]): string[][] {
  const bands = columnBands(lines)
  if (bands.length <= 1) return lines.map((l) => [l.map((s) => s.text).join(' ')])
  return lines.map((line) => {
    const row: string[] = Array.from({ length: bands.length }, () => '')
    for (const s of line) {
      const i = bandOf(bands, s)
      row[i] = row[i] ? `${row[i]} ${s.text}` : s.text
    }
    return row
  })
}

/** Đọc bảng từ mọi trang. Trang không có lớp chữ (ảnh scan) cho ra bảng rỗng. */
export async function extractTables(
  doc: PDFDocumentProxy,
  onProgress?: (page: number, total: number) => void,
): Promise<PageTable[]> {
  const out: PageTable[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const lines = toLines(await pageSegments(doc, n))
    out.push({ page: n, rows: linesToRows(lines) })
    onProgress?.(n, doc.numPages)
  }
  return out
}

/** Gộp bảng của các trang: các trang có cùng số cột thì nối thẳng, khác thì vẫn nối (cột thừa để trống). */
export function mergeTables(tables: PageTable[]): string[][] {
  return tables.flatMap((tb) => tb.rows)
}

export type DecimalMode = 'auto' | 'dot' | 'comma'

export interface ParsedNumber {
  value: number
  percent: boolean
}

/**
 * Nhận số kiểu "1.234,56", "1,234.56", "-12,5", "(1 234)", "45%".
 * 'auto': khi có cả "." và "," thì dấu đứng sau là dấu thập phân; khi chỉ có một loại mà theo sau đúng
 * 3 chữ số (vd "1.000", "12,500") thì coi là dấu phân cách hàng nghìn, còn lại là dấu thập phân.
 * Giữ nguyên dạng chữ cho mã có số 0 đứng đầu ("0123"), số quá dài (tài khoản, điện thoại) và ngày tháng.
 */
export function parseNumber(raw: string, mode: DecimalMode = 'auto'): ParsedNumber | null {
  let s = raw.trim().replace(/[  ]/g, ' ')
  if (!s || s.length > 30) return null
  let negative = false
  const paren = /^\((.*)\)$/.exec(s)
  if (paren) {
    negative = true
    s = paren[1].trim()
  }
  const percent = s.endsWith('%')
  if (percent) s = s.slice(0, -1).trim()
  if (/^[-−–]/.test(s)) {
    negative = !negative
    s = s.slice(1).trim()
  } else if (s.startsWith('+')) s = s.slice(1).trim()
  if (!/^\d[\d.,' ]*$/.test(s) || /[.,' ]$/.test(s)) return null
  s = s.replace(/(\d)[' ](?=\d{3}(\D|$))/g, '$1')
  if (/[' ]/.test(s)) return null

  const dots = (s.match(/\./g) ?? []).length
  const commas = (s.match(/,/g) ?? []).length
  let decimal: '.' | ',' | null = null
  if (dots && commas) decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','
  else if (dots + commas === 1) {
    const sep = dots ? '.' : ','
    if (mode === 'dot') decimal = sep === '.' ? '.' : null
    else if (mode === 'comma') decimal = sep === ',' ? ',' : null
    else decimal = /^[1-9]\d{0,2}[.,]\d{3}$/.test(s) ? null : sep
  }
  // dấu chỉ xuất hiện nhiều lần (một loại) → phân cách hàng nghìn
  const group = decimal === '.' ? ',' : decimal === ',' ? '.' : dots ? '.' : ','
  const parts = decimal ? s.split(decimal) : [s]
  if (parts.length > 2) return null
  const [intPart, fracPart] = parts
  if (fracPart !== undefined && /[.,]/.test(fracPart)) return null
  const groups = intPart.split(group)
  if (groups.length > 1 && (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some((g) => !/^\d{3}$/.test(g)))) {
    return null
  }
  const digits = groups.join('')
  if (!/^\d+$/.test(digits) || (fracPart !== undefined && !/^\d+$/.test(fracPart))) return null
  if (digits.length > 1 && digits.startsWith('0') && groups.length === 1) return null
  if (digits.length + (fracPart?.length ?? 0) > 15) return null
  let value = Number(`${digits}${fracPart !== undefined ? `.${fracPart}` : ''}`)
  if (negative) value = -value
  if (percent) value /= 100
  return { value, percent }
}

export interface ExportOptions {
  detectNumbers: boolean
  decimal: DecimalMode
}

/** Tạo file .xlsx: mỗi phần tử của `sheets` là một trang tính. */
export async function tablesToXlsx(sheets: { name: string; rows: string[][] }[], o: ExportOptions): Promise<Blob> {
  const mod = await import('exceljs')
  const ExcelJS = mod.default ?? mod
  const wb = new ExcelJS.Workbook()
  for (const sheet of sheets) {
    const ws = wb.addWorksheet(sheet.name.slice(0, 31))
    sheet.rows.forEach((row, r) => {
      row.forEach((text, c) => {
        if (text === '') return
        const cell = ws.getCell(r + 1, c + 1)
        const num = o.detectNumbers ? parseNumber(text, o.decimal) : null
        if (num) {
          cell.value = num.value
          if (num.percent) cell.numFmt = '0.##%'
          else if (!Number.isInteger(num.value)) cell.numFmt = '#,##0.00'
          else if (Math.abs(num.value) >= 1000) cell.numFmt = '#,##0'
        } else cell.value = text
      })
    })
    const columns = Math.max(0, ...sheet.rows.map((r) => r.length))
    for (let c = 0; c < columns; c++) {
      let width = 8
      for (const row of sheet.rows.slice(0, 300)) width = Math.max(width, (row[c] ?? '').length + 2)
      ws.getColumn(c + 1).width = Math.min(width, 60)
    }
  }
  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/** CSV (RFC 4180) kèm BOM để Excel đọc đúng tiếng Việt. */
export function rowsToCsv(rows: string[][]): Blob {
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const text = rows.map((r) => r.map(esc).join(',')).join('\r\n')
  return new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' })
}
