import { degrees, type PDFDocument, type PDFImage } from 'pdf-lib'
import { t } from '../../i18n/index.ts'

export type Position = 'center' | 'tile' | 'tl' | 'tr' | 'bl' | 'br'

export interface TextMark {
  kind: 'text'
  text: string
  /** Cỡ chữ tính bằng point (1/72 inch) trên trang */
  fontSize: number
  color: string
  bold: boolean
}

export interface ImageMark {
  kind: 'image'
  /** Chỉ PNG hoặc JPEG — định dạng khác phải chuyển trước bằng normalizeImage */
  bytes: Uint8Array
  mime: 'image/png' | 'image/jpeg'
  /** Chiều rộng watermark tính theo % chiều rộng trang */
  scale: number
}

export interface WatermarkOptions {
  mark: TextMark | ImageMark
  /** 0–1 */
  opacity: number
  /** Độ, ngược chiều kim đồng hồ, theo hướng người đọc nhìn trang */
  rotation: number
  position: Position
}

const MARGIN = 24
const MAX_TILES = 600

async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  if (!blob) throw new Error(t('Không tạo được ảnh watermark.'))
  return new Uint8Array(await blob.arrayBuffer())
}

/**
 * Vẽ chữ ra PNG nền trong suốt bằng font hệ thống. Font chuẩn của PDF không có tiếng Việt,
 * nên nhúng chữ dưới dạng ảnh để mọi ngôn ngữ đều hiển thị đúng.
 */
export async function renderTextPng(mark: TextMark): Promise<{ png: Uint8Array; width: number; height: number }> {
  const lines = mark.text.split('\n')
  const font = (px: number) =>
    `${mark.bold ? 700 : 400} ${px}px system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif`
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font(mark.fontSize)
  const pad = mark.fontSize * 0.2
  const lineHeight = mark.fontSize * 1.25
  const width = Math.max(1, ...lines.map((l) => probe.measureText(l).width)) + pad * 2
  const height = lineHeight * lines.length + pad * 2

  // Vẽ lớn gấp 3 cho nét, nhưng không vượt giới hạn canvas
  const scale = Math.min(3, 6000 / width, 6000 / height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.font = font(mark.fontSize)
  ctx.fillStyle = mark.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => ctx.fillText(line, width / 2, pad + lineHeight * (i + 0.5)))
  const png = await canvasPng(canvas)
  canvas.width = canvas.height = 0
  return { png, width, height }
}

/** Đưa ảnh bất kỳ (WebP, SVG, GIF…) về PNG; PNG/JPEG giữ nguyên bytes gốc. */
export async function normalizeImage(file: File): Promise<Pick<ImageMark, 'bytes' | 'mime'>> {
  if (file.type === 'image/png' || file.type === 'image/jpeg') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || 512
    canvas.height = img.naturalHeight || 512
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { bytes: await canvasPng(canvas), mime: 'image/png' }
  } catch {
    throw new Error(t('Trình duyệt không đọc được ảnh này.'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Tâm các watermark trong hệ toạ độ "như người đọc nhìn" (gốc ở góc dưới-trái, đã tính xoay trang). */
function centres(pos: Position, W: number, H: number, bw: number, bh: number): [number, number][] {
  const left = MARGIN + bw / 2
  const right = W - MARGIN - bw / 2
  const bottom = MARGIN + bh / 2
  const top = H - MARGIN - bh / 2
  switch (pos) {
    case 'center':
      return [[W / 2, H / 2]]
    case 'tl':
      return [[left, top]]
    case 'tr':
      return [[right, top]]
    case 'bl':
      return [[left, bottom]]
    case 'br':
      return [[right, bottom]]
    case 'tile': {
      let stepX = bw + Math.max(16, bw * 0.2)
      let stepY = bh + Math.max(16, bh * 0.2)
      // Watermark quá nhỏ → nới khoảng cách để không vẽ hàng nghìn bản
      const count = (W / stepX + 2) * (H / stepY + 2)
      if (count > MAX_TILES) {
        const k = Math.sqrt(count / MAX_TILES)
        stepX *= k
        stepY *= k
      }
      const out: [number, number][] = []
      let row = 0
      for (let y = H / 2 - Math.ceil(H / 2 / stepY) * stepY; y <= H + bh / 2; y += stepY, row++) {
        const shift = row % 2 === 0 ? 0 : stepX / 2
        for (let x = W / 2 - Math.ceil(W / 2 / stepX + 1) * stepX + shift; x <= W + bw / 2; x += stepX) {
          if (x > -bw / 2 && y > -bh / 2) out.push([x, y])
        }
      }
      return out
    }
  }
}

/** Chèn watermark vào các trang chỉ định (chỉ số từ 0) của `doc`. Sửa trực tiếp `doc`. */
export async function applyWatermark(doc: PDFDocument, pageIndices: number[], o: WatermarkOptions) {
  let image: PDFImage
  let textSize: { width: number; height: number } | undefined
  if (o.mark.kind === 'text') {
    const r = await renderTextPng(o.mark)
    image = await doc.embedPng(r.png)
    textSize = r
  } else {
    image = o.mark.mime === 'image/png' ? await doc.embedPng(o.mark.bytes) : await doc.embedJpg(o.mark.bytes)
  }

  const pages = doc.getPages()
  for (const index of pageIndices) {
    const page = pages[index]
    if (!page) continue
    const box = page.getCropBox()
    const R = ((page.getRotation().angle % 360) + 360) % 360
    const swapped = R === 90 || R === 270
    const W = swapped ? box.height : box.width
    const H = swapped ? box.width : box.height

    const w = textSize ? textSize.width : (W * (o.mark as ImageMark).scale) / 100
    const h = textSize ? textSize.height : (w * image.height) / image.width
    const theta = (o.rotation * Math.PI) / 180
    const bw = Math.abs(w * Math.cos(theta)) + Math.abs(h * Math.sin(theta))
    const bh = Math.abs(w * Math.sin(theta)) + Math.abs(h * Math.cos(theta))

    // Trang có /Rotate được hiển thị xoay R độ theo chiều kim đồng hồ → bù lại để watermark vẫn đúng hướng nhìn
    const a = theta + (R * Math.PI) / 180
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    for (const [vx, vy] of centres(o.position, W, H, bw, bh)) {
      let cx: number
      let cy: number
      if (R === 90) [cx, cy] = [box.width - vy, vx]
      else if (R === 180) [cx, cy] = [box.width - vx, box.height - vy]
      else if (R === 270) [cx, cy] = [vy, box.height - vx]
      else [cx, cy] = [vx, vy]
      page.drawImage(image, {
        // drawImage xoay quanh góc dưới-trái của ảnh → lùi lại để tâm ảnh rơi đúng (cx, cy)
        x: box.x + cx - ((w / 2) * cos - (h / 2) * sin),
        y: box.y + cy - ((w / 2) * sin + (h / 2) * cos),
        width: w,
        height: h,
        rotate: degrees(o.rotation + R),
        opacity: o.opacity,
      })
    }
  }
}
