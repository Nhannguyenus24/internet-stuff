import { toBlob } from '../image-convert/convert.ts'
import { t } from '../../i18n/index.ts'

export const ICO_SIZES = [16, 32, 48, 64, 128, 256] as const

export interface IcoEntry {
  size: number
  png: Uint8Array<ArrayBuffer>
}

/** Vẽ ảnh vào ô vuông size×size (giữ tỉ lệ, phần thừa trong suốt) và xuất PNG. */
export async function renderIcon(img: HTMLImageElement, size: number): Promise<IcoEntry> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Không tạo được canvas.'))
  const srcW = img.naturalWidth || size
  const srcH = img.naturalHeight || size
  const scale = Math.min(size / srcW, size / srcH)
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h)
  const blob = await toBlob(canvas, 'image/png')
  if (!blob) throw new Error(t('Không xuất được biểu tượng {size}px.', { size }))
  return { size, png: new Uint8Array(await blob.arrayBuffer()) }
}

/**
 * Đóng gói các ảnh PNG thành một file .ico.
 * Cấu trúc: ICONDIR (6 byte) + ICONDIRENTRY (16 byte mỗi ảnh) + dữ liệu PNG nối tiếp.
 */
export function buildIco(entries: IcoEntry[]): Blob {
  const sorted = [...entries].sort((a, b) => a.size - b.size)
  const headerSize = 6 + 16 * sorted.length
  const total = headerSize + sorted.reduce((n, e) => n + e.png.length, 0)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type 1 = icon
  view.setUint16(4, sorted.length, true)
  let offset = headerSize
  sorted.forEach((e, i) => {
    const p = 6 + 16 * i
    out[p] = e.size >= 256 ? 0 : e.size // 0 nghĩa là 256
    out[p + 1] = e.size >= 256 ? 0 : e.size
    out[p + 2] = 0 // số màu trong bảng màu (0 = không dùng)
    out[p + 3] = 0 // reserved
    view.setUint16(p + 4, 1, true) // colour planes
    view.setUint16(p + 6, 32, true) // bits per pixel
    view.setUint32(p + 8, e.png.length, true)
    view.setUint32(p + 12, offset, true)
    out.set(e.png, offset)
    offset += e.png.length
  })
  return new Blob([out], { type: 'image/x-icon' })
}
