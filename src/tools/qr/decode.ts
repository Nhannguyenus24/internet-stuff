import jsQR from 'jsqr'
import { t } from '../../i18n/index.ts'

export interface Decoded {
  text: string
  /** vd "qr_code", "ean_13" (theo BarcodeDetector) */
  format: string
}

interface DetectorLike {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string; format: string }[]>
}
interface DetectorCtor {
  new (options?: { formats: string[] }): DetectorLike
  getSupportedFormats: () => Promise<string[]>
}

let detectorPromise: Promise<DetectorLike | null> | undefined

/** BarcodeDetector của trình duyệt (đọc được cả mã vạch 1D) — null nếu không có. */
function getDetector(): Promise<DetectorLike | null> {
  detectorPromise ??= (async () => {
    const Ctor = (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
    if (!Ctor) return null
    try {
      const formats = await Ctor.getSupportedFormats()
      return formats.includes('qr_code') ? new Ctor({ formats }) : null
    } catch {
      return null
    }
  })()
  return detectorPromise
}

function draw(source: CanvasImageSource, w: number, h: number, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // Nền trắng cho ảnh PNG trong suốt
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function viaJsQr(canvas: HTMLCanvasElement): Decoded | null {
  const { data, width, height } = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height)
  const r = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })
  return r && r.data ? { text: r.data, format: 'qr_code' } : null
}

/**
 * Đọc mã từ ảnh / khung hình video. `thorough` thử thêm vài cỡ ảnh (dùng cho ảnh tĩnh,
 * không dùng cho từng khung hình camera).
 */
export async function decode(source: CanvasImageSource, w: number, h: number, thorough = false): Promise<Decoded | null> {
  if (!w || !h) return null
  const canvas = draw(source, w, h, 1600)
  const detector = await getDetector()
  if (detector) {
    try {
      const hit = (await detector.detect(canvas)).find((r) => r.rawValue)
      if (hit) return { text: hit.rawValue, format: hit.format }
    } catch {
      // rơi xuống jsQR
    }
  }
  const first = viaJsQr(canvas)
  if (first || !thorough) return first
  for (const side of [800, 400]) {
    if (Math.max(w, h) <= side) break
    const again = viaJsQr(draw(source, w, h, side))
    if (again) return again
  }
  return null
}

export async function decodeFile(file: Blob): Promise<Decoded | null> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    try {
      await img.decode()
    } catch {
      throw new Error(t('Trình duyệt không đọc được ảnh này (định dạng không hỗ trợ hoặc file hỏng).'))
    }
    return await decode(img, img.naturalWidth || 512, img.naturalHeight || 512, true)
  } finally {
    URL.revokeObjectURL(url)
  }
}
