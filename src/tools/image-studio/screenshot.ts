export type FrameKind = 'none' | 'mac' | 'browser'
export type FrameTheme = 'light' | 'dark'
export type Background =
  | { kind: 'gradient'; from: string; to: string; angle: number }
  | { kind: 'solid'; color: string }
  | { kind: 'none' }

export interface Aspect {
  id: string
  label: string
  /** rộng / cao; 0 = theo ảnh */
  ratio: number
  /** Ép đúng kích thước đầu ra (px) */
  fixed?: { w: number; h: number }
}

export const ASPECTS: Aspect[] = [
  { id: 'auto', label: 'Auto', ratio: 0 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: 'og', label: '1200×630', ratio: 1200 / 630, fixed: { w: 1200, h: 630 } },
]

export interface BeautifyOptions {
  background: Background
  /** Khoảng đệm, % cạnh dài của cửa sổ */
  padding: number
  /** Bo góc, đơn vị = 1/1000 cạnh dài của cửa sổ */
  radius: number
  /** 0–100 */
  shadow: number
  frame: FrameKind
  theme: FrameTheme
  url: string
  aspect: Aspect
}

export const BACKGROUND_PRESETS: Background[] = [
  { kind: 'gradient', from: '#6366f1', to: '#ec4899', angle: 135 },
  { kind: 'gradient', from: '#0ea5e9', to: '#22c55e', angle: 135 },
  { kind: 'gradient', from: '#f97316', to: '#facc15', angle: 135 },
  { kind: 'gradient', from: '#ff7e5f', to: '#feb47b', angle: 160 },
  { kind: 'gradient', from: '#8b5cf6', to: '#06b6d4', angle: 45 },
  { kind: 'gradient', from: '#0f172a', to: '#334155', angle: 135 },
  { kind: 'gradient', from: '#a1c4fd', to: '#c2e9fb', angle: 120 },
  { kind: 'gradient', from: '#fbc2eb', to: '#a6c1ee', angle: 120 },
  { kind: 'gradient', from: '#134e5e', to: '#71b280', angle: 135 },
  { kind: 'solid', color: '#ffffff' },
  { kind: 'solid', color: '#f1f5f9' },
  { kind: 'solid', color: '#111827' },
]

export const backgroundCss = (b: Background) =>
  b.kind === 'gradient' ? `linear-gradient(${b.angle}deg, ${b.from}, ${b.to})` : b.kind === 'solid' ? b.color : 'transparent'

export interface Layout {
  /** Kích thước ảnh đầu ra (px) */
  width: number
  height: number
  /** Hệ số thu/phóng từ toạ độ "tự nhiên" (theo ảnh gốc) sang đầu ra */
  scale: number
  /** Toạ độ tự nhiên */
  canvasW: number
  canvasH: number
  winX: number
  winY: number
  winW: number
  winH: number
  bar: number
  unit: number
}

export function computeLayout(imgW: number, imgH: number, o: BeautifyOptions): Layout {
  const unit = Math.max(imgW, imgH) / 1000
  const bar = o.frame === 'none' ? 0 : Math.round(Math.min(Math.max(imgW * 0.035, 28), 80))
  const winW = imgW
  const winH = imgH + bar
  const pad = Math.round((o.padding / 100) * Math.max(winW, winH))
  let canvasW = winW + 2 * pad
  let canvasH = winH + 2 * pad
  const r = o.aspect.ratio
  if (r > 0) {
    if (canvasW / canvasH < r) canvasW = Math.round(canvasH * r)
    else canvasH = Math.round(canvasW / r)
  }
  const scale = o.aspect.fixed ? o.aspect.fixed.w / canvasW : 1
  return {
    width: o.aspect.fixed ? o.aspect.fixed.w : canvasW,
    height: o.aspect.fixed ? o.aspect.fixed.h : canvasH,
    scale,
    canvasW,
    canvasH,
    winX: Math.round((canvasW - winW) / 2),
    winY: Math.round((canvasH - winH) / 2),
    winW,
    winH,
    bar,
    unit,
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, rr)
}

/**
 * Vẽ ảnh đã làm đẹp lên `canvas`. `previewScale` < 1 để vẽ bản xem trước nhỏ cho nhanh.
 */
export function renderBeautified(
  canvas: HTMLCanvasElement,
  img: CanvasImageSource & { width: number; height: number },
  o: BeautifyOptions,
  previewScale = 1,
) {
  const L = computeLayout(img.width, img.height, o)
  const k = L.scale * previewScale
  canvas.width = Math.max(1, Math.round(L.width * previewScale))
  canvas.height = Math.max(1, Math.round(L.height * previewScale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.scale(k, k)
  const { canvasW: W, canvasH: H } = L

  // Nền
  const bg = o.background
  if (bg.kind === 'solid') {
    ctx.fillStyle = bg.color
    ctx.fillRect(0, 0, W, H)
  } else if (bg.kind === 'gradient') {
    const a = (bg.angle * Math.PI) / 180
    const dx = Math.sin(a)
    const dy = -Math.cos(a)
    const half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2
    const g = ctx.createLinearGradient(W / 2 - dx * half, H / 2 - dy * half, W / 2 + dx * half, H / 2 + dy * half)
    g.addColorStop(0, bg.from)
    g.addColorStop(1, bg.to)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }

  const { winX: x, winY: y, winW: w, winH: h, bar, unit } = L
  const radius = o.radius * unit
  const dark = o.theme === 'dark'

  // Bóng đổ: vẽ một khối cùng hình rồi để bóng của nó lộ ra
  if (o.shadow > 0) {
    const s = o.shadow / 100
    ctx.save()
    ctx.shadowColor = `rgba(0, 0, 0, ${0.15 + 0.4 * s})`
    ctx.shadowBlur = (10 + 90 * s) * unit * k
    ctx.shadowOffsetY = (4 + 30 * s) * unit * k
    ctx.fillStyle = dark ? '#1f2937' : '#ffffff'
    roundRect(ctx, x, y, w, h, radius)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  roundRect(ctx, x, y, w, h, radius)
  ctx.clip()
  if (bar > 0) {
    ctx.fillStyle = dark ? '#2b2f36' : '#eceef1'
    ctx.fillRect(x, y, w, bar)
    ctx.fillStyle = dark ? '#3a3f47' : '#d6d9de'
    ctx.fillRect(x, y + bar - Math.max(1, bar / 40), w, Math.max(1, bar / 40))
    const dot = bar * 0.22
    const gap = bar * 0.34
    const cy = y + bar / 2
    ;['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(x + bar * 0.6 + dot + i * (2 * dot + gap * 0.6), cy, dot, 0, Math.PI * 2)
      ctx.fill()
    })
    if (o.frame === 'browser') {
      const left = x + bar * 0.6 + 6 * dot + 3 * gap
      const fieldW = Math.min(w - (left - x) - bar * 0.6, Math.max(w * 0.5, bar * 8))
      const fx = Math.max(left, x + (w - fieldW) / 2)
      const fw = Math.min(fieldW, x + w - bar * 0.6 - fx)
      const fh = bar * 0.62
      if (fw > bar) {
        ctx.fillStyle = dark ? '#1b1e23' : '#ffffff'
        roundRect(ctx, fx, cy - fh / 2, fw, fh, fh / 2)
        ctx.fill()
        if (o.url.trim()) {
          ctx.fillStyle = dark ? '#c6ccd4' : '#454f5e'
          ctx.font = `${Math.round(fh * 0.52)}px system-ui, -apple-system, "Segoe UI", sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(o.url.trim(), fx + fw / 2, cy + fh * 0.03, fw - fh)
        }
      }
    }
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, x, y + bar, w, h - bar)
  ctx.restore()
  ctx.restore()
}
