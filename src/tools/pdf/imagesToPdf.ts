import { PDFDocument } from 'pdf-lib'
import { t } from '../../i18n/index.ts'

export type PageSize = 'fit' | 'a4' | 'letter'
export type Orientation = 'auto' | 'portrait' | 'landscape'

export interface PdfLayout {
  size: PageSize
  orientation: Orientation
  /** Lề, đơn vị point (1/72 inch) */
  margin: number
}

/** Khổ giấy theo point, chiều dọc */
const SIZES: Record<Exclude<PageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
}

/** Ảnh "vừa khít": coi ảnh là 96 DPI (1 px = 0.75 pt) như khi in từ trình duyệt */
const PX_TO_PT = 0.75

/** Đọc thẻ EXIF Orientation của JPEG (1 = không xoay). */
export function jpegOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1
  let off = 2
  while (off + 4 <= view.byteLength) {
    const marker = view.getUint16(off)
    const len = view.getUint16(off + 2)
    if (marker === 0xffe1 && off + 10 <= view.byteLength && view.getUint32(off + 4) === 0x45786966) {
      const tiff = off + 10
      if (tiff + 8 > view.byteLength) return 1
      const little = view.getUint16(tiff) === 0x4949
      const ifd = tiff + view.getUint32(tiff + 4, little)
      if (ifd + 2 > view.byteLength) return 1
      const count = view.getUint16(ifd, little)
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12
        if (entry + 12 > view.byteLength) return 1
        if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little)
      }
      return 1
    }
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return 1
    off += 2 + len
  }
  return 1
}

const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47

/** Vẽ lại ảnh qua canvas (đã xoay theo EXIF) rồi xuất PNG / JPEG. */
async function reencode(file: Blob, type: 'image/png' | 'image/jpeg'): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(t('Trình duyệt không đọc được ảnh này.'))
  }
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(t('Không dựng được ảnh.'))
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(bitmap, 0, 0)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.92))
    if (!blob) throw new Error(t('Không dựng được ảnh.'))
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: bitmap.width, height: bitmap.height }
  } finally {
    bitmap.close()
    canvas.width = canvas.height = 0
  }
}

/** Ghép các ảnh thành một PDF, mỗi ảnh một trang. */
export async function imagesToPdf(
  files: File[],
  layout: PdfLayout,
  onProgress?: (done: number) => void,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (const [i, file] of files.entries()) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      let image
      if (isJpeg(bytes) && jpegOrientation(bytes) === 1) {
        image = await doc.embedJpg(bytes) // nhúng thẳng, không nén lại
      } else if (isPng(bytes)) {
        image = await doc.embedPng(bytes)
      } else {
        // JPEG xoay theo EXIF → vẽ lại thành JPEG; WebP, GIF, BMP… → PNG để giữ nền trong suốt
        const r = await reencode(file, isJpeg(bytes) ? 'image/jpeg' : 'image/png')
        image = isJpeg(bytes) ? await doc.embedJpg(r.bytes) : await doc.embedPng(r.bytes)
      }
      const iw = image.width * PX_TO_PT
      const ih = image.height * PX_TO_PT
      const m = layout.margin
      let pw: number
      let ph: number
      if (layout.size === 'fit') {
        pw = iw + 2 * m
        ph = ih + 2 * m
      } else {
        const [a, b] = SIZES[layout.size]
        const landscape = layout.orientation === 'landscape' || (layout.orientation === 'auto' && iw > ih)
        ;[pw, ph] = landscape ? [b, a] : [a, b]
      }
      const page = doc.addPage([pw, ph])
      const availW = Math.max(1, pw - 2 * m)
      const availH = Math.max(1, ph - 2 * m)
      const scale = layout.size === 'fit' ? 1 : Math.min(availW / iw, availH / ih, 1)
      const w = iw * scale
      const h = ih * scale
      page.drawImage(image, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      throw new Error(`${file.name}: ${msg}`)
    }
    onProgress?.(i + 1)
  }
  return doc.save()
}
