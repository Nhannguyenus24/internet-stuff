import { degrees, type PDFPage } from 'pdf-lib'

/** Hình chữ nhật chuẩn hoá theo trang ĐANG HIỂN THỊ (đã xoay): gốc trên-trái, 0..1. */
export interface NormRect {
  x: number
  y: number
  w: number
  h: number
}

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

export type Rotation = 0 | 90 | 180 | 270

export function rotationOf(page: PDFPage): Rotation {
  const r = (((Math.round(page.getRotation().angle / 90) * 90) % 360) + 360) % 360
  return r as Rotation
}

/** Vùng trang được hiển thị = CropBox ∩ MediaBox (giống pdf.js), trong toạ độ người dùng PDF. */
export function viewBox(page: PDFPage): Box {
  const m = page.getMediaBox()
  const c = page.getCropBox()
  const box = {
    x0: Math.max(m.x, c.x),
    y0: Math.max(m.y, c.y),
    x1: Math.min(m.x + m.width, c.x + c.width),
    y1: Math.min(m.y + m.height, c.y + c.height),
  }
  if (box.x1 - box.x0 < 1 || box.y1 - box.y0 < 1) return { x0: m.x, y0: m.y, x1: m.x + m.width, y1: m.y + m.height }
  return box
}

/** Kích thước trang khi hiển thị (đã xoay), pt. */
export function displaySize(page: PDFPage): { width: number; height: number } {
  const b = viewBox(page)
  const w = b.x1 - b.x0
  const h = b.y1 - b.y0
  return rotationOf(page) % 180 === 0 ? { width: w, height: h } : { width: h, height: w }
}

/**
 * Điểm trên trang hiển thị (u, v tính bằng pt, gốc DƯỚI-trái như PDF) → toạ độ người dùng của trang gốc.
 * Trang có /Rotate R thì nội dung được xoay R° theo chiều kim đồng hồ khi hiển thị; đây là phép ngược lại.
 */
export function displayToUser(box: Box, rotation: Rotation, u: number, v: number): [number, number] {
  const W = box.x1 - box.x0
  const H = box.y1 - box.y0
  switch (rotation) {
    case 90:
      return [box.x0 + W - v, box.y0 + u]
    case 180:
      return [box.x0 + W - u, box.y0 + H - v]
    case 270:
      return [box.x0 + v, box.y0 + H - u]
    default:
      return [box.x0 + u, box.y0 + v]
  }
}

/** Vùng chuẩn hoá trên trang hiển thị → hình chữ nhật trong toạ độ người dùng. */
export function normToUser(page: PDFPage, r: NormRect): { x: number; y: number; width: number; height: number } {
  const box = viewBox(page)
  const rot = rotationOf(page)
  const { width: dw, height: dh } = displaySize(page)
  const [ax, ay] = displayToUser(box, rot, r.x * dw, dh - r.y * dh)
  const [bx, by] = displayToUser(box, rot, (r.x + r.w) * dw, dh - (r.y + r.h) * dh)
  const x = Math.min(ax, bx)
  const y = Math.min(ay, by)
  return { x, y, width: Math.abs(bx - ax), height: Math.abs(by - ay) }
}

/**
 * Tham số `drawPage` để vẽ một trang/ảnh có kích thước bằng trang HIỂN THỊ lên đúng vị trí trên trang gốc
 * (bù cả gốc CropBox lẫn /Rotate).
 */
export function displayPlacement(page: PDFPage) {
  const box = viewBox(page)
  const rot = rotationOf(page)
  const { width, height } = displaySize(page)
  const [x, y] = displayToUser(box, rot, 0, 0)
  return { x, y, width, height, rotate: degrees(rot) }
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** pt → mm */
export const ptToMm = (pt: number) => (pt * 25.4) / 72
export const mmToPt = (mm: number) => (mm * 72) / 25.4
