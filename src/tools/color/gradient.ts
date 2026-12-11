export type GradientType = 'linear' | 'radial' | 'conic'

export interface GradientStop {
  id: number
  /** Màu CSS dạng #rrggbb hoặc #rrggbbaa */
  color: string
  /** 0–100 */
  pos: number
}

export interface Gradient {
  type: GradientType
  /** Góc (linear) hoặc góc bắt đầu (conic), độ */
  angle: number
  stops: GradientStop[]
}

export const sortedStops = (g: Gradient) => [...g.stops].sort((a, b) => a.pos - b.pos)

export function gradientCss(g: Gradient): string {
  const stops = sortedStops(g)
    .map((s) => `${s.color} ${Number(s.pos.toFixed(1))}%`)
    .join(', ')
  if (g.type === 'linear') return `linear-gradient(${g.angle}deg, ${stops})`
  if (g.type === 'radial') return `radial-gradient(circle, ${stops})`
  return `conic-gradient(from ${g.angle}deg, ${stops})`
}

/** Vẽ gradient lên canvas sao cho khớp với cách CSS dựng hình. */
export function paintGradient(ctx: CanvasRenderingContext2D, g: Gradient, w: number, h: number) {
  const cx = w / 2
  const cy = h / 2
  let grad: CanvasGradient
  if (g.type === 'linear') {
    const t = (g.angle * Math.PI) / 180
    const dx = Math.sin(t)
    const dy = -Math.cos(t)
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
    grad = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half)
  } else if (g.type === 'radial') {
    // CSS "circle" mặc định là farthest-corner
    grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy))
  } else {
    // CSS: 0deg ở đỉnh; canvas: 0 rad ở bên phải
    grad = ctx.createConicGradient(((g.angle - 90) * Math.PI) / 180, cx, cy)
  }
  for (const s of sortedStops(g)) grad.addColorStop(Math.min(1, Math.max(0, s.pos / 100)), s.color)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}
