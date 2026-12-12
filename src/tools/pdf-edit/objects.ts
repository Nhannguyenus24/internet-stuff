import {
  degrees,
  LineCapStyle,
  rgb,
  StandardFonts,
  type PDFDocument,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'
import { t } from '../../i18n/index.ts'

/*
 * Các đối tượng người dùng đặt lên trang (chữ, ảnh, chữ ký, hình chữ nhật, dấu tích).
 * Toạ độ luôn tính bằng point (1/72 inch) trong hệ "như người đọc nhìn": gốc ở góc TRÊN-trái của trang
 * đã xoay theo /Rotate, trục y hướng xuống — giống hệt khung hiển thị trên màn hình (chỉ khác tỉ lệ).
 */

interface Base {
  id: string
  /** Chỉ số trang, từ 0 */
  page: number
  x: number
  y: number
  w: number
  h: number
}

export interface TextObject extends Base {
  kind: 'text'
  text: string
  /** pt */
  fontSize: number
  color: string
  bold: boolean
}

export interface ImageObject extends Base {
  kind: 'image'
  bytes: Uint8Array
  mime: 'image/png' | 'image/jpeg'
  /** object URL để hiển thị — trang sở hữu phải thu hồi khi bỏ */
  url: string
  /** Là chữ ký (chỉ để hiển thị nhãn) */
  signature?: boolean
}

export interface RectObject extends Base {
  kind: 'rect'
  /** null = không tô */
  fill: string | null
  /** null = không viền */
  stroke: string | null
  strokeWidth: number
}

export interface CheckObject extends Base {
  kind: 'check'
  color: string
}

export type EditObject = TextObject | ImageObject | RectObject | CheckObject

/** Chiều cao dòng so với cỡ chữ — dùng chung cho khung trên màn hình và khi ghi vào PDF. */
export const LINE_HEIGHT = 1.2
/** Arial có độ rộng ký tự trùng Helvetica (font chuẩn của PDF) nên khung xem trước khớp với file xuất ra. */
export const FONT_FAMILY = 'Arial, Helvetica, "Liberation Sans", sans-serif'
export const cssFont = (fontSize: number, bold: boolean) => `${bold ? 700 : 400} ${fontSize}px ${FONT_FAMILY}`

let probe: CanvasRenderingContext2D | null = null
const ctx2d = () => (probe ??= document.createElement('canvas').getContext('2d')!)

/** Khoảng từ đỉnh dòng tới đường chân chữ, theo tỉ lệ cỡ chữ — đúng như CSS đặt chữ trong một dòng. */
const baselineCache = new Map<boolean, number>()
export function baselineRatio(bold: boolean): number {
  const cached = baselineCache.get(bold)
  if (cached !== undefined) return cached
  const c = ctx2d()
  c.font = cssFont(100, bold)
  const m = c.measureText('Hg')
  const asc = (m.fontBoundingBoxAscent || 90.5) / 100
  const desc = (m.fontBoundingBoxDescent || 21.2) / 100
  const r = (LINE_HEIGHT - (asc + desc)) / 2 + asc
  baselineCache.set(bold, r)
  return r
}

/** Kích thước khung chứa đoạn chữ (pt). */
export function measureText(text: string, fontSize: number, bold: boolean): { w: number; h: number } {
  const c = ctx2d()
  c.font = cssFont(fontSize, bold)
  const lines = text.split('\n')
  const w = Math.max(fontSize * 0.5, ...lines.map((l) => c.measureText(l).width))
  return { w: Math.ceil(w + 1), h: lines.length * fontSize * LINE_HEIGHT }
}

export function hexToRgb(hex: string) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex)
  if (!m) return rgb(0, 0, 0)
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255)
}

/** Khung trang trong hệ người đọc nhìn và cách đổi sang toạ độ PDF. */
export interface Frame {
  /** Kích thước trang khi hiển thị (đã xoay) */
  W: number
  H: number
  R: 0 | 90 | 180 | 270
  box: { x: number; y: number; width: number; height: number }
}

export function frameOf(page: PDFPage): Frame {
  const box = page.getCropBox()
  const R = ((((page.getRotation().angle % 360) + 360) % 360) as Frame['R']) || 0
  const swapped = R === 90 || R === 270
  return { W: swapped ? box.height : box.width, H: swapped ? box.width : box.height, R, box }
}

/** Điểm (vx, vy) — gốc trên-trái, y hướng xuống, theo hướng người đọc nhìn — sang toạ độ PDF của trang. */
export function toPdf(f: Frame, vx: number, vyTop: number): { x: number; y: number } {
  const vy = f.H - vyTop
  let cx: number
  let cy: number
  if (f.R === 90) [cx, cy] = [f.box.width - vy, vx]
  else if (f.R === 180) [cx, cy] = [f.box.width - vx, f.box.height - vy]
  else if (f.R === 270) [cx, cy] = [vy, f.box.height - vx]
  else [cx, cy] = [vx, vy]
  return { x: f.box.x + cx, y: f.box.y + cy }
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  canvas.width = canvas.height = 0
  if (!blob) throw new Error(t('Không tạo được ảnh.'))
  return new Uint8Array(await blob.arrayBuffer())
}

/** Vẽ đoạn chữ ra PNG nền trong suốt, đúng bố cục của khung trên màn hình (cho chữ font chuẩn PDF không có). */
async function textPng(o: Pick<TextObject, 'text' | 'fontSize' | 'color' | 'bold'>, w: number, h: number) {
  const scale = Math.min(4, 6000 / w, 6000 / h)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(w * scale))
  canvas.height = Math.max(1, Math.ceil(h * scale))
  const c = canvas.getContext('2d')!
  c.scale(scale, scale)
  c.font = cssFont(o.fontSize, o.bold)
  c.fillStyle = o.color
  c.textBaseline = 'alphabetic'
  const base = baselineRatio(o.bold) * o.fontSize
  o.text.split('\n').forEach((line, i) => c.fillText(line, 0, i * o.fontSize * LINE_HEIGHT + base))
  return canvasPng(canvas)
}

/** Bộ nhớ đệm font/ảnh đã nhúng cho một lần ghi file. */
export class Writer {
  private fonts = new Map<string, Promise<PDFFont>>()
  private images = new Map<Uint8Array, Promise<PDFImage>>()
  readonly doc: PDFDocument
  constructor(doc: PDFDocument) {
    this.doc = doc
  }

  font(bold: boolean) {
    const key = bold ? 'b' : 'r'
    let f = this.fonts.get(key)
    if (!f) {
      f = this.doc.embedFont(bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica)
      this.fonts.set(key, f)
    }
    return f
  }

  image(bytes: Uint8Array, mime: ImageObject['mime']) {
    let img = this.images.get(bytes)
    if (!img) {
      img = mime === 'image/png' ? this.doc.embedPng(bytes) : this.doc.embedJpg(bytes)
      this.images.set(bytes, img)
    }
    return img
  }

  /**
   * Ghi chữ: dùng font Helvetica thật (chọn, tìm, sao chép được) nếu mọi ký tự có trong bảng mã của nó;
   * chữ có dấu tiếng Việt, chữ Nga, Trung… thì nhúng dưới dạng ảnh để vẫn hiển thị đúng.
   */
  async text(page: PDFPage, o: Pick<TextObject, 'x' | 'y' | 'text' | 'fontSize' | 'color' | 'bold'>, size?: { w: number; h: number }) {
    const f = frameOf(page)
    const font = await this.font(o.bold)
    const lines = o.text.split('\n')
    let encodable = true
    try {
      for (const l of lines) font.encodeText(l)
    } catch {
      encodable = false
    }
    if (encodable) {
      const base = baselineRatio(o.bold) * o.fontSize
      lines.forEach((line, i) => {
        if (!line) return
        const p = toPdf(f, o.x, o.y + i * o.fontSize * LINE_HEIGHT + base)
        page.drawText(line, { ...p, size: o.fontSize, font, color: hexToRgb(o.color), rotate: degrees(f.R) })
      })
      return
    }
    const { w, h } = size ?? measureText(o.text, o.fontSize, o.bold)
    const img = await this.doc.embedPng(await textPng(o, w, h))
    page.drawImage(img, { ...toPdf(f, o.x, o.y + h), width: w, height: h, rotate: degrees(f.R) })
  }

  async object(page: PDFPage, o: EditObject) {
    const f = frameOf(page)
    const anchor = toPdf(f, o.x, o.y + o.h) // góc dưới-trái của đối tượng theo hướng nhìn
    switch (o.kind) {
      case 'text':
        return this.text(page, o, o)
      case 'image': {
        const img = await this.image(o.bytes, o.mime)
        page.drawImage(img, { ...anchor, width: o.w, height: o.h, rotate: degrees(f.R) })
        return
      }
      case 'rect': {
        const sw = o.stroke ? o.strokeWidth : 0
        // Viền vẽ ở giữa nét → thu khung vào nửa nét để mép ngoài trùng khung trên màn hình
        const a = toPdf(f, o.x + sw / 2, o.y + o.h - sw / 2)
        page.drawRectangle({
          ...a,
          width: Math.max(0, o.w - sw),
          height: Math.max(0, o.h - sw),
          rotate: degrees(f.R),
          color: o.fill ? hexToRgb(o.fill) : undefined,
          borderColor: o.stroke ? hexToRgb(o.stroke) : undefined,
          borderWidth: sw,
        })
        return
      }
      case 'check': {
        const pts = CHECK_PATH.map(([px, py]) => toPdf(f, o.x + px * o.w, o.y + py * o.h))
        const thickness = Math.max(1, Math.min(o.w, o.h) * 0.14)
        for (let i = 0; i + 1 < pts.length; i++) {
          page.drawLine({
            start: pts[i],
            end: pts[i + 1],
            thickness,
            color: hexToRgb(o.color),
            lineCap: LineCapStyle.Round,
          })
        }
        return
      }
    }
  }
}

/** Đường dấu tích, theo tỉ lệ khung (0–1, y hướng xuống). */
export const CHECK_PATH: [number, number][] = [
  [0.14, 0.55],
  [0.4, 0.8],
  [0.86, 0.2],
]

/** Ghi mọi đối tượng vào `doc` (sửa trực tiếp). */
export async function applyObjects(doc: PDFDocument, objects: EditObject[]) {
  const writer = new Writer(doc)
  const pages = doc.getPages()
  for (const o of objects) {
    const page = pages[o.page]
    if (page) await writer.object(page, o)
  }
}

/** Đọc ảnh bất kỳ thành PNG/JPEG kèm kích thước gốc. */
export async function loadImage(file: Blob): Promise<{ bytes: Uint8Array; mime: ImageObject['mime']; width: number; height: number }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const width = img.naturalWidth || 300
    const height = img.naturalHeight || 150
    if (file.type === 'image/png' || file.type === 'image/jpeg') {
      return { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type, width, height }
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
    return { bytes: await canvasPng(canvas), mime: 'image/png', width, height }
  } catch (e) {
    if (e instanceof Error && e.message === t('Không tạo được ảnh.')) throw e
    throw new Error(t('Trình duyệt không đọc được ảnh này.'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Cập nhật chữ và tính lại khung cho vừa nội dung. */
export function patchText(o: TextObject, patch: Partial<Pick<TextObject, 'text' | 'fontSize' | 'bold' | 'color'>>): TextObject {
  const next = { ...o, ...patch }
  return { ...next, ...measureText(next.text || ' ', next.fontSize, next.bold) }
}

let seq = 0
export const newId = () => `o${Date.now().toString(36)}${(seq++).toString(36)}`
