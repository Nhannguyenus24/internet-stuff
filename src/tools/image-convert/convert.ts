import { t } from '../../i18n/index.ts'

export interface OutputFormat {
  id: string
  label: string
  mime: string
  ext: string
  /** Có tham số chất lượng (nén mất dữ liệu) */
  lossy: boolean
  /** Giữ được nền trong suốt */
  alpha: boolean
}

const CANDIDATES: OutputFormat[] = [
  { id: 'jpg', label: 'JPG', mime: 'image/jpeg', ext: 'jpg', lossy: true, alpha: false },
  { id: 'png', label: 'PNG', mime: 'image/png', ext: 'png', lossy: false, alpha: true },
  { id: 'webp', label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true, alpha: true },
  { id: 'avif', label: 'AVIF', mime: 'image/avif', ext: 'avif', lossy: true, alpha: true },
]

export function toBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality))
}

/** Trình duyệt âm thầm trả PNG nếu không mã hoá được định dạng yêu cầu → phải thử mới biết. */
export async function detectFormats(): Promise<OutputFormat[]> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const checks = await Promise.all(
    CANDIDATES.map(async (f) => (await toBlob(canvas, f.mime))?.type === f.mime),
  )
  return CANDIDATES.filter((_, i) => checks[i])
}

export interface ConvertOptions {
  format: OutputFormat
  /** 1–100, chỉ dùng cho định dạng lossy */
  quality: number
  /** Giới hạn cạnh dài (px); 0 = giữ nguyên kích thước */
  maxSide: number
  /** Màu nền thay cho vùng trong suốt khi định dạng đích không có alpha */
  background: string
}

export interface ConvertResult {
  blob: Blob
  width: number
  height: number
}

/** Giải mã ảnh bằng trình duyệt (tự xoay theo EXIF, đọc được cả SVG). */
export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error(t('Trình duyệt không đọc được ảnh này (định dạng không hỗ trợ hoặc file hỏng).'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function convertImage(file: Blob, o: ConvertOptions): Promise<ConvertResult> {
  const img = await loadImage(file)
  // SVG không khai báo kích thước sẽ có naturalWidth = 0
  const srcW = img.naturalWidth || 1024
  const srcH = img.naturalHeight || 1024
  const scale = o.maxSide > 0 ? Math.min(1, o.maxSide / Math.max(srcW, srcH)) : 1
  const width = Math.max(1, Math.round(srcW * scale))
  const height = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
  if (!o.format.alpha) {
    ctx.fillStyle = o.background
    ctx.fillRect(0, 0, width, height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)

  const blob = await toBlob(canvas, o.format.mime, o.format.lossy ? o.quality / 100 : undefined)
  canvas.width = canvas.height = 0 // trả bộ nhớ sớm
  if (!blob || blob.type !== o.format.mime) {
    throw new Error(t('Không xuất được {format} — ảnh có thể quá lớn.', { format: o.format.label }))
  }
  return { blob, width, height }
}
