import type { PDFDocument } from 'pdf-lib'
import { frameOf, measureText, Writer } from './objects.ts'

export type NumberPosition = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br'

export interface PageNumberOptions {
  position: NumberPosition
  /** Mẫu, `{n}` = số trang, `{total}` = tổng số */
  template: string
  /** Số của trang đầu tiên được đánh số */
  start: number
  fontSize: number
  /** pt, tính từ mép trang */
  margin: number
  color: string
  bold: boolean
}

export const formatNumber = (template: string, n: number, total: number) =>
  template.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total))

/**
 * Đánh số các trang `indices` (chỉ số từ 0, theo thứ tự). Trang thứ k trong danh sách mang số `start + k`;
 * tổng = `start + indices.length - 1`. Số luôn nằm đúng vị trí theo hướng người đọc nhìn, kể cả trang bị xoay.
 */
export async function applyPageNumbers(doc: PDFDocument, indices: number[], o: PageNumberOptions) {
  const writer = new Writer(doc)
  const pages = doc.getPages()
  const total = o.start + indices.length - 1
  for (let k = 0; k < indices.length; k++) {
    const page = pages[indices[k]]
    if (!page) continue
    const text = formatNumber(o.template, o.start + k, total)
    if (!text.trim()) continue
    const { W, H } = frameOf(page)
    const { w, h } = measureText(text, o.fontSize, o.bold)
    const col = o.position[1]
    const x = col === 'l' ? o.margin : col === 'c' ? (W - w) / 2 : W - o.margin - w
    const y = o.position[0] === 't' ? o.margin : H - o.margin - h
    await writer.text(page, { x, y, text, fontSize: o.fontSize, color: o.color, bold: o.bold }, { w, h })
  }
}
