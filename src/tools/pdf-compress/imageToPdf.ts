import { PDFDocument } from 'pdf-lib'
import { loadImage, toBlob } from '../image-convert/convert.ts'
import { t } from '../../i18n/index.ts'

const A4 = { w: 595.28, h: 841.89 }
/** Ảnh được đặt lên trang ở mật độ này; ảnh lớn hơn khổ A4 thì thu cho vừa A4. */
const PLACE_DPI = 150

export const isImageFile = (f: File) =>
  f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name)

/** Bọc một ảnh thành PDF một trang (trang vừa khít ảnh) để đưa vào bộ nén. */
export async function imageToPdf(file: File): Promise<File> {
  const doc = await PDFDocument.create()
  const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)

  let image
  try {
    if (isJpeg) {
      image = await doc.embedJpg(await file.arrayBuffer())
    }
  } catch {
    // JPEG lạ (CMYK, progressive hỏng…) → vẽ lại qua canvas bên dưới
  }
  if (!image) {
    const img = await loadImage(file)
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || 1024
    canvas.height = img.naturalHeight || 1024
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const png = await toBlob(canvas, 'image/png')
    canvas.width = canvas.height = 0
    if (!png) throw new Error(t('Không đọc được ảnh này.'))
    image = await doc.embedPng(await png.arrayBuffer())
  }

  let w = (image.width * 72) / PLACE_DPI
  let h = (image.height * 72) / PLACE_DPI
  const landscape = w > h
  const fit = Math.min(1, (landscape ? A4.h : A4.w) / w, (landscape ? A4.w : A4.h) / h)
  w *= fit
  h *= fit
  doc.addPage([w, h]).drawImage(image, { x: 0, y: 0, width: w, height: h })

  const bytes = await doc.save()
  return new File([bytes as Uint8Array<ArrayBuffer>], file.name.replace(/\.[^.]+$/, '') + '.pdf', {
    type: 'application/pdf',
  })
}
