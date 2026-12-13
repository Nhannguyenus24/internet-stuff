/** Làm mờ / pixel hoá / tô kín các vùng chữ nhật trên ảnh. Xử lý trực tiếp trên ImageData nên chạy được mọi trình duyệt. */

export type RedactMode = 'blur' | 'pixelate' | 'solid'

export interface Region {
  id: number
  /** Toạ độ theo pixel của ảnh gốc */
  x: number
  y: number
  w: number
  h: number
  mode: RedactMode
  /** 1–10 */
  strength: number
  color: string
}

/** Cỡ khối / bán kính làm mờ (px) theo độ mạnh và cỡ ảnh. */
export function effectSize(strength: number, imgW: number, imgH: number): number {
  const base = Math.max(2, Math.min(imgW, imgH) / 160)
  return Math.max(2, Math.round(strength * base))
}

/** Một lượt box blur theo một chiều; mép được kéo dài (clamp). */
function boxPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number, horizontal: boolean) {
  const len = horizontal ? w : h
  const lines = horizontal ? h : w
  const step = horizontal ? 4 : w * 4
  const div = 2 * r + 1
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * w * 4 : line * 4
    for (let c = 0; c < 4; c++) {
      let sum = 0
      for (let i = -r; i <= r; i++) sum += src[base + Math.min(len - 1, Math.max(0, i)) * step + c]
      for (let i = 0; i < len; i++) {
        dst[base + i * step + c] = sum / div
        const add = Math.min(len - 1, i + r + 1)
        const sub = Math.max(0, i - r)
        sum += src[base + add * step + c] - src[base + sub * step + c]
      }
    }
  }
}

/** Ba lượt box blur ≈ Gaussian. */
export function blurData(data: Uint8ClampedArray, w: number, h: number, radius: number) {
  const r = Math.max(1, Math.round(radius / 2))
  const tmp = new Uint8ClampedArray(data.length)
  for (let pass = 0; pass < 3; pass++) {
    boxPass(data, tmp, w, h, r, true)
    boxPass(tmp, data, w, h, r, false)
  }
}

export function pixelateData(data: Uint8ClampedArray, w: number, h: number, block: number, ox = 0, oy = 0) {
  // Lưới khối neo theo gốc ảnh (ox, oy) để các vùng cạnh nhau ăn khớp
  const startX = -(((ox % block) + block) % block)
  const startY = -(((oy % block) + block) % block)
  for (let by = startY; by < h; by += block) {
    for (let bx = startX; bx < w; bx += block) {
      const x0 = Math.max(0, bx)
      const y0 = Math.max(0, by)
      const x1 = Math.min(w, bx + block)
      const y1 = Math.min(h, by + block)
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      const n = (x1 - x0) * (y1 - y0)
      if (n <= 0) continue
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
          a += data[i + 3]
        }
      r /= n
      g /= n
      b /= n
      a /= n
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4
          data[i] = r
          data[i + 1] = g
          data[i + 2] = b
          data[i + 3] = a
        }
    }
  }
}

/** Chuẩn hoá vùng: số nguyên, nằm trong ảnh. Trả null nếu vùng rỗng. */
export function clampRegion(r: Region, W: number, H: number): Region | null {
  const x = Math.max(0, Math.floor(Math.min(r.x, r.x + r.w)))
  const y = Math.max(0, Math.floor(Math.min(r.y, r.y + r.h)))
  const x2 = Math.min(W, Math.ceil(Math.max(r.x, r.x + r.w)))
  const y2 = Math.min(H, Math.ceil(Math.max(r.y, r.y + r.h)))
  if (x2 - x < 1 || y2 - y < 1) return null
  return { ...r, x, y, w: x2 - x, h: y2 - y }
}

/** Áp dụng mọi vùng lên ctx đang chứa ảnh gốc kích thước W×H. */
export function applyRegions(ctx: CanvasRenderingContext2D, W: number, H: number, regions: Region[]) {
  for (const raw of regions) {
    const r = clampRegion(raw, W, H)
    if (!r) continue
    if (r.mode === 'solid') {
      ctx.fillStyle = r.color
      ctx.fillRect(r.x, r.y, r.w, r.h)
      continue
    }
    const size = effectSize(r.strength, W, H)
    if (r.mode === 'pixelate') {
      const img = ctx.getImageData(r.x, r.y, r.w, r.h)
      pixelateData(img.data, r.w, r.h, size, r.x, r.y)
      ctx.putImageData(img, r.x, r.y)
    } else {
      // Lấy thêm viền xung quanh để mép vùng mờ không bị loang màu lạ, nhưng chỉ ghi lại đúng vùng
      const pad = size * 2
      const x0 = Math.max(0, r.x - pad)
      const y0 = Math.max(0, r.y - pad)
      const x1 = Math.min(W, r.x + r.w + pad)
      const y1 = Math.min(H, r.y + r.h + pad)
      const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0)
      // Làm mờ hai lượt cho thật nhoè — chữ nhỏ không còn đoán lại được
      blurData(img.data, x1 - x0, y1 - y0, size)
      blurData(img.data, x1 - x0, y1 - y0, size)
      ctx.putImageData(img, x0, y0, r.x - x0, r.y - y0, r.w, r.h)
    }
  }
}
