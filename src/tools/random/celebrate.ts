/**
 * Pháo giấy chúc mừng: vẽ trên một canvas phủ toàn màn hình (không chặn chuột), tự dọn khi xong.
 * Không chạy khi người dùng bật "giảm chuyển động" của hệ điều hành.
 */

export const PARTY_COLORS = [
  '#ff006e', '#fb5607', '#ffbe0b', '#8338ec', '#3a86ff', '#06d6a0',
  '#ef476f', '#ffd166', '#00f5d4', '#f15bb5', '#9b5de5', '#00bbf9',
]

type Shape = 'rect' | 'circle' | 'star' | 'ribbon' | 'heart'

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  shape: Shape
  rot: number
  vr: number
  tilt: number
  vt: number
  life: number
  ttl: number
  wobble: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  life: number
  ttl: number
}

const SHAPES: Shape[] = ['rect', 'rect', 'circle', 'star', 'ribbon', 'ribbon', 'heart']
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pickOf = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)]

let active: { stop: () => void } | null = null

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = (i * Math.PI) / 5 - Math.PI / 2
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
}

function heart(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.moveTo(0, r * 0.35)
  ctx.bezierCurveTo(r, -r * 0.4, r * 0.45, -r * 1.1, 0, -r * 0.45)
  ctx.bezierCurveTo(-r * 0.45, -r * 1.1, -r, -r * 0.4, 0, r * 0.35)
  ctx.fill()
}

/**
 * Bắn pháo giấy. `intensity` 1 = đầy đủ (vòng quay), nhỏ hơn cho các dịp nhẹ nhàng hơn.
 * `colors` thêm màu riêng (vd. màu ô trúng) vào bảng màu.
 */
export function celebrate({ intensity = 1, colors = [] as string[] } = {}) {
  if (typeof document === 'undefined' || prefersReducedMotion()) return
  active?.stop()

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '2000',
  })
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  let W = 0
  let H = 0
  const resize = () => {
    W = window.innerWidth
    H = window.innerHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize)

  const palette = [...PARTY_COLORS, ...colors, ...colors]
  const pieces: Piece[] = []
  const sparks: Spark[] = []
  const scale = Math.max(0.6, Math.min(1.4, W / 1000))

  const piece = (x: number, y: number, angle: number, speed: number): Piece => ({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    size: rand(7, 14) * scale,
    color: pickOf(palette),
    shape: pickOf(SHAPES),
    rot: rand(0, Math.PI * 2),
    vr: rand(-0.25, 0.25),
    tilt: rand(0, Math.PI * 2),
    vt: rand(0.05, 0.18),
    life: 0,
    ttl: rand(170, 260),
    wobble: rand(0, Math.PI * 2),
  })

  /** Hai khẩu pháo ở hai góc dưới bắn chéo lên giữa */
  const cannons = (n: number) => {
    for (let i = 0; i < n; i++) {
      pieces.push(piece(-10, H * 0.9, rand(-1.35, -0.55), rand(13, 24) * scale))
      pieces.push(piece(W + 10, H * 0.9, rand(-Math.PI + 0.55, -Math.PI + 1.35), rand(13, 24) * scale))
    }
  }
  /** Mưa giấy rơi từ trên xuống */
  const shower = (n: number) => {
    for (let i = 0; i < n; i++) pieces.push(piece(rand(0, W), rand(-H * 0.4, -10), rand(1.3, 1.85), rand(1, 4)))
  }
  /** Pháo hoa nổ thành vòng tia sáng */
  const firework = () => {
    const x = rand(W * 0.15, W * 0.85)
    const y = rand(H * 0.12, H * 0.45)
    const color = pickOf(palette)
    const color2 = pickOf(palette)
    const n = Math.round(46 * Math.min(1, intensity + 0.2))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05)
      const s = rand(3.2, 6.5) * scale
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: i % 3 ? color : color2, life: 0, ttl: rand(55, 85) })
    }
  }

  const k = intensity
  cannons(Math.round(90 * k))
  shower(Math.round(70 * k))
  const timers: number[] = []
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))
  if (k >= 0.8) {
    later(250, firework)
    later(650, firework)
    later(1050, firework)
    later(900, () => cannons(Math.round(55 * k)))
    later(1500, () => shower(Math.round(60 * k)))
    later(1700, firework)
  } else {
    later(400, firework)
  }

  let raf = 0
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(raf)
    timers.forEach((id) => clearTimeout(id))
    window.removeEventListener('resize', resize)
    canvas.remove()
    if (active?.stop === stop) active = null
  }
  active = { stop }

  const started = performance.now()
  const frame = () => {
    ctx.clearRect(0, 0, W, H)

    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]
      p.life++
      p.vx *= 0.985
      p.vy = p.vy * 0.985 + 0.32
      p.wobble += 0.12
      p.x += p.vx + Math.sin(p.wobble) * 0.8
      p.y += p.vy
      p.rot += p.vr
      p.tilt += p.vt
      if (p.life > p.ttl || p.y > H + 40) {
        pieces.splice(i, 1)
        continue
      }
      ctx.save()
      ctx.globalAlpha = Math.min(1, (p.ttl - p.life) / 40)
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.scale(1, Math.cos(p.tilt)) // lật giấy cho có chiều sâu
      ctx.fillStyle = p.color
      const s = p.size
      if (p.shape === 'rect') ctx.fillRect(-s / 2, -s / 3, s, (s * 2) / 3)
      else if (p.shape === 'circle') {
        ctx.beginPath()
        ctx.arc(0, 0, s / 2.4, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.shape === 'star') star(ctx, s / 1.6)
      else if (p.shape === 'heart') heart(ctx, s / 1.5)
      else ctx.fillRect(-s * 0.15, -s, s * 0.3, s * 2)
      ctx.restore()
    }

    ctx.globalCompositeOperation = 'lighter'
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]
      sp.life++
      sp.vx *= 0.96
      sp.vy = sp.vy * 0.96 + 0.06
      sp.x += sp.vx
      sp.y += sp.vy
      if (sp.life > sp.ttl) {
        sparks.splice(i, 1)
        continue
      }
      const a = 1 - sp.life / sp.ttl
      ctx.globalAlpha = a
      ctx.fillStyle = sp.color
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, 2.6 * scale * (0.5 + a), 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = a * 0.35
      ctx.beginPath()
      ctx.arc(sp.x - sp.vx * 2, sp.y - sp.vy * 2, 1.6 * scale, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1

    const elapsed = performance.now() - started
    if ((pieces.length === 0 && sparks.length === 0 && elapsed > 2000) || elapsed > 9000) stop()
    else raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return stop
}
