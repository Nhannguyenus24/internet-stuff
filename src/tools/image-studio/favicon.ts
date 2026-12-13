import { t } from '../../i18n/index.ts'

export type IconShape = 'none' | 'square' | 'rounded' | 'circle'
export type FontKind = 'sans' | 'serif' | 'mono'

export interface IconSpec {
  /** Ảnh nguồn; null = dùng chữ / emoji */
  image: (CanvasImageSource & { width: number; height: number }) | null
  text: string
  font: FontKind
  bold: boolean
  textColor: string
  background: string
  shape: IconShape
  /** Khoảng trống quanh nội dung, % cạnh */
  padding: number
}

const FONTS: Record<FontKind, string> = {
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}

/** Kiểu vẽ: thường (theo hình đã chọn), "đầy" (nền phủ kín, cho apple-touch-icon), maskable (nền kín + vùng an toàn). */
export type IconVariant = 'normal' | 'full' | 'maskable'

/** Thu nhỏ ảnh qua nhiều bước (mỗi bước ≤ ½) để ảnh nhỏ không bị răng cưa. */
function downscaled(img: CanvasImageSource & { width: number; height: number }, target: number) {
  let src: CanvasImageSource & { width: number; height: number } = img
  let w = img.width
  let h = img.height
  while (Math.max(w, h) / 2 >= target * 1.5) {
    w = Math.max(1, Math.round(w / 2))
    h = Math.max(1, Math.round(h / 2))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const cx = c.getContext('2d')
    if (!cx) break
    cx.imageSmoothingQuality = 'high'
    cx.drawImage(src, 0, 0, w, h)
    src = c
  }
  return src
}

export function drawIcon(ctx: CanvasRenderingContext2D, size: number, spec: IconSpec, variant: IconVariant) {
  ctx.clearRect(0, 0, size, size)
  const shape: IconShape = variant === 'normal' ? spec.shape : 'square'
  // Apple / maskable cần nền đục; "không nền" thì dùng màu nền đã chọn
  if (shape !== 'none') {
    ctx.fillStyle = spec.background
    ctx.beginPath()
    if (shape === 'circle') ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    else ctx.roundRect(0, 0, size, size, shape === 'rounded' ? size * 0.2 : 0)
    ctx.fill()
  }
  // Vùng chứa nội dung
  let pad = (spec.padding / 100) * size
  if (variant === 'maskable') pad = Math.max(pad, size * 0.22) // vùng an toàn: hình tròn đường kính 80% → ô vuông nội tiếp ~57%
  else if (variant === 'full') pad = Math.max(pad, size * 0.08)
  else if (shape === 'circle') pad = Math.max(pad, size * 0.08)
  const box = Math.max(1, size - 2 * pad)

  if (spec.image) {
    const src = downscaled(spec.image, box)
    const s = Math.min(box / spec.image.width, box / spec.image.height)
    const w = spec.image.width * s
    const h = spec.image.height * s
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, (size - w) / 2, (size - h) / 2, w, h)
    return
  }

  const text = spec.text.trim()
  if (!text) return
  ctx.fillStyle = spec.textColor
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const family = FONTS[spec.font]
  const weight = spec.bold ? '700' : '400'
  // Đo ở cỡ 100px rồi co cho vừa ô (theo hộp chữ thật, kể cả emoji)
  ctx.font = `${weight} 100px ${family}`
  const m = ctx.measureText(text)
  const textW = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight)
  const textH = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)
  const fs = Math.min(box / textW, box / textH) * 100
  ctx.font = `${weight} ${fs}px ${family}`
  const m2 = ctx.measureText(text)
  const cx = size / 2 + (m2.actualBoundingBoxLeft - m2.actualBoundingBoxRight) / 2
  const cy = size / 2 + (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2
  ctx.fillText(text, cx, cy)
}

export async function renderIconPng(spec: IconSpec, size: number, variant: IconVariant): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Không tạo được canvas.'))
  drawIcon(ctx, size, spec, variant)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error(t('Không xuất được biểu tượng {size}px.', { size }))
  return blob
}

export interface FaviconFile {
  name: string
  size: number
  variant: IconVariant
}

export const FAVICON_FILES: FaviconFile[] = [
  { name: 'favicon-16x16.png', size: 16, variant: 'normal' },
  { name: 'favicon-32x32.png', size: 32, variant: 'normal' },
  { name: 'favicon-48x48.png', size: 48, variant: 'normal' },
  { name: 'apple-touch-icon.png', size: 180, variant: 'full' },
  { name: 'android-chrome-192x192.png', size: 192, variant: 'normal' },
  { name: 'android-chrome-512x512.png', size: 512, variant: 'normal' },
  { name: 'maskable-icon-512x512.png', size: 512, variant: 'maskable' },
]

/** "/" → "/", "assets/icons" → "/assets/icons/", "https://cdn.x/" giữ nguyên. */
export function normalizeBase(base: string): string {
  let b = base.trim() || '/'
  if (!/^[a-z]+:\/\//i.test(b) && !b.startsWith('/')) b = `/${b}`
  if (!b.endsWith('/')) b += '/'
  return b
}

export function manifestJson(o: { name: string; shortName: string; themeColor: string; backgroundColor: string; base: string }) {
  const base = normalizeBase(o.base)
  return `${JSON.stringify(
    {
      name: o.name,
      short_name: o.shortName || o.name,
      icons: [
        { src: `${base}android-chrome-192x192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}android-chrome-512x512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${base}maskable-icon-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      theme_color: o.themeColor,
      background_color: o.backgroundColor,
      display: 'standalone',
      start_url: '/',
    },
    null,
    2,
  )}\n`
}

export function htmlSnippet(o: { base: string; themeColor: string }) {
  const base = normalizeBase(o.base)
  return [
    `<link rel="icon" href="${base}favicon.ico" sizes="48x48">`,
    `<link rel="icon" type="image/png" sizes="32x32" href="${base}favicon-32x32.png">`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${base}favicon-16x16.png">`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}apple-touch-icon.png">`,
    `<link rel="manifest" href="${base}site.webmanifest">`,
    `<meta name="theme-color" content="${o.themeColor}">`,
  ].join('\n')
}
