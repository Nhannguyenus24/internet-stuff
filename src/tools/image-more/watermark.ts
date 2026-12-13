/** Vẽ watermark (chữ hoặc logo) lên canvas. Mọi kích thước tính theo cạnh ngắn của ảnh nên ảnh to nhỏ đều đồng đều. */

export type Anchor = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br'
export type Placement = Anchor | 'tile'

export interface WatermarkSettings {
  mode: 'text' | 'logo'
  text: string
  /** Chuỗi font-family CSS */
  font: string
  bold: boolean
  color: string
  shadow: boolean
  /** 0–100 */
  opacity: number
  /** % cạnh ngắn: cỡ chữ, hoặc cạnh dài của logo */
  size: number
  /** độ, chiều kim đồng hồ */
  rotation: number
  placement: Placement
  /** % cạnh ngắn: khoảng cách tới mép ảnh */
  margin: number
  /** % cạnh ngắn: khoảng cách giữa các watermark khi lặp kín */
  gap: number
}

interface Mark {
  w: number
  h: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

/** Độ sáng tương đối của màu hex để chọn màu bóng tương phản. */
function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return true
  const n = parseInt(m[1], 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140
}

function makeMark(ctx: CanvasRenderingContext2D, short: number, s: WatermarkSettings, logo?: HTMLImageElement | ImageBitmap | null): Mark | null {
  if (s.mode === 'logo') {
    if (!logo || !logo.width || !logo.height) return null
    const side = Math.max(1, (s.size / 100) * short)
    const k = side / Math.max(logo.width, logo.height)
    const w = logo.width * k
    const h = logo.height * k
    return { w, h, draw: (c) => c.drawImage(logo, -w / 2, -h / 2, w, h) }
  }
  const lines = s.text.split('\n').map((l) => l.trimEnd())
  if (!lines.some((l) => l.trim())) return null
  const px = Math.max(4, (s.size / 100) * short)
  const font = `${s.bold ? 700 : 400} ${px}px ${s.font}`
  ctx.font = font
  const lh = px * 1.2
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width))
  const h = lh * lines.length
  return {
    w,
    h,
    draw: (c) => {
      c.font = font
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = s.color
      if (s.shadow) {
        c.shadowColor = isLight(s.color) ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.7)'
        c.shadowBlur = px * 0.12
        c.shadowOffsetX = c.shadowOffsetY = px * 0.03
      }
      lines.forEach((l, i) => c.fillText(l, 0, -h / 2 + lh * (i + 0.5)))
    },
  }
}

export function drawWatermark(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: WatermarkSettings,
  logo?: HTMLImageElement | ImageBitmap | null,
) {
  const short = Math.min(W, H)
  const mark = makeMark(ctx, short, s, logo)
  if (!mark) return
  const rad = (s.rotation * Math.PI) / 180
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, s.opacity / 100))
  ctx.imageSmoothingQuality = 'high'

  if (s.placement === 'tile') {
    const gap = (s.gap / 100) * short
    const stepX = mark.w + gap
    const stepY = mark.h + gap
    const R = Math.hypot(W, H) / 2 + Math.max(stepX, stepY)
    ctx.translate(W / 2, H / 2)
    ctx.rotate(rad)
    let row = 0
    for (let y = -R; y <= R; y += stepY, row++) {
      const shift = row % 2 ? stepX / 2 : 0
      for (let x = -R - shift; x <= R; x += stepX) {
        ctx.save()
        ctx.translate(x, y)
        mark.draw(ctx)
        ctx.restore()
      }
    }
    ctx.restore()
    return
  }

  // Khung bao sau khi xoay để watermark ở góc không bị lẹm ra ngoài
  const bw = Math.abs(mark.w * Math.cos(rad)) + Math.abs(mark.h * Math.sin(rad))
  const bh = Math.abs(mark.w * Math.sin(rad)) + Math.abs(mark.h * Math.cos(rad))
  const m = (s.margin / 100) * short
  const col = s.placement[1]
  const rowPos = s.placement[0]
  const cx = col === 'l' ? m + bw / 2 : col === 'r' ? W - m - bw / 2 : W / 2
  const cy = rowPos === 't' ? m + bh / 2 : rowPos === 'b' ? H - m - bh / 2 : H / 2
  ctx.translate(cx, cy)
  ctx.rotate(rad)
  mark.draw(ctx)
  ctx.restore()
}
