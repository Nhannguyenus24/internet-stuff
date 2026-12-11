import type { CellValue, Workbook } from 'exceljs'

async function newWorkbook(): Promise<Workbook> {
  // Nạp exceljs (khá nặng) chỉ khi cần
  const mod = await import('exceljs')
  const ExcelJS = mod.default ?? mod
  return new ExcelJS.Workbook()
}

/** Chỉ coi là số khi đổi qua lại không mất thông tin (giữ nguyên "0123", số điện thoại, số quá dài…). */
function asNumber(cell: string): number | null {
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(cell) || cell.replace(/\D/g, '').length > 15) return null
  return Number(cell)
}

export interface XlsxOptions {
  headerRow: boolean
  detectNumbers: boolean
}

export async function rowsToXlsx(rows: string[][], o: XlsxOptions): Promise<Blob> {
  const wb = await newWorkbook()
  const ws = wb.addWorksheet('Sheet1')
  for (const row of rows) {
    ws.addRow(row.map((c) => (o.detectNumbers ? (asNumber(c) ?? c) : c)))
  }
  if (o.headerRow && rows.length > 0) {
    ws.getRow(1).font = { bold: true }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }
  const columns = Math.max(0, ...rows.map((r) => r.length))
  for (let c = 0; c < columns; c++) {
    let width = 8
    for (const row of rows.slice(0, 200)) width = Math.max(width, (row[c] ?? '').length + 2)
    ws.getColumn(c + 1).width = Math.min(width, 60)
  }
  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

function cellText(v: CellValue | undefined): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return ''
    const iso = v.toISOString()
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ')
  }
  if (typeof v !== 'object') return String(v)
  if ('richText' in v) return v.richText.map((r) => r.text).join('')
  if ('error' in v) return String(v.error)
  if ('result' in v) return cellText(v.result as CellValue)
  if ('formula' in v || 'sharedFormula' in v) return ''
  if ('text' in v) return cellText(v.text as CellValue)
  return ''
}

export interface Sheet {
  name: string
  rows: string[][]
}

export async function readXlsx(data: ArrayBuffer): Promise<Sheet[]> {
  const wb = await newWorkbook()
  await wb.xlsx.load(data)
  return wb.worksheets.map((ws) => {
    const rows: string[][] = []
    const columns = ws.columnCount
    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r)
      const cells: string[] = []
      for (let c = 1; c <= columns; c++) cells.push(cellText(row.getCell(c).value))
      rows.push(cells)
    }
    return { name: ws.name, rows }
  })
}
