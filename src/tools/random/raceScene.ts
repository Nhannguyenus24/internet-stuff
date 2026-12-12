import { activeObstacle, progressAt, type Obstacle, type Race, type Racer } from './race.ts'

/**
 * Vẽ cuộc đua lên canvas: cảnh trời / đồi / cây, các làn đường đất, chướng ngại vật, tay đua (capybara vẽ tay
 * hoặc emoji) với dáng chạy theo bước chân, bụi, nước bắn, hơi nước, sao choáng… Không phụ thuộc React.
 */

export interface SceneTheme {
  kind: 'capybara' | 'emoji'
  emoji?: string
  /** emoji gốc quay mặt sang trái → lật cho chạy sang phải */
  flip?: boolean
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  ttl: number
  r: number
  color: string
  kind: 'dust' | 'drop' | 'steam' | 'spark'
}

const HEADER = 86
const FINISH_W = 16
const START_PAD = 10

export const laneHeightFor = (n: number) => (n <= 6 ? 64 : n <= 10 ? 54 : n <= 20 ? 42 : n <= 40 ? 32 : 26)

export function sceneHeight(n: number) {
  return HEADER + n * laneHeightFor(n) + 6
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export class RaceScene {
  private ctx: CanvasRenderingContext2D
  private bg: HTMLCanvasElement | null = null
  private w = 0
  private h = 0
  private dpr = 1
  private particles: Particle[] = []
  private lastMs = 0
  private clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 0.23 + rnd(0, 0.1), y: rnd(10, 40), s: rnd(0.7, 1.2), v: rnd(4, 9) }))
  private lastProgress: number[] = []
  private reduced: boolean

  private canvas: HTMLCanvasElement
  private race: Race
  private theme: SceneTheme

  constructor(canvas: HTMLCanvasElement, race: Race, theme: SceneTheme, reducedMotion = false) {
    this.canvas = canvas
    this.race = race
    this.theme = theme
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas 2d not supported')
    this.ctx = ctx
    this.reduced = reducedMotion
  }

  get laneH() {
    return laneHeightFor(this.race.racers.length)
  }

  resize(width: number) {
    const n = this.race.racers.length
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = Math.max(280, Math.floor(width))
    this.h = sceneHeight(n)
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.canvas.style.width = `${this.w}px`
    this.canvas.style.height = `${this.h}px`
    this.bg = null
  }

  /** Toạ độ x (mép trước của tay đua) theo quãng đường */
  private xOf(p: number, size: number) {
    const travel = this.w - START_PAD - FINISH_W - size * 0.95
    return START_PAD + p * travel
  }

  private laneY(i: number) {
    return HEADER + i * this.laneH
  }

  // ---------- nền tĩnh (vẽ một lần, lưu lại) ----------
  private buildBackground() {
    const c = document.createElement('canvas')
    c.width = this.canvas.width
    c.height = this.canvas.height
    const g = c.getContext('2d')!
    g.scale(this.dpr, this.dpr)
    const { w } = this
    const n = this.race.racers.length
    const lh = this.laneH

    // trời
    const sky = g.createLinearGradient(0, 0, 0, HEADER)
    sky.addColorStop(0, '#8fd3ff')
    sky.addColorStop(1, '#dff3ff')
    g.fillStyle = sky
    g.fillRect(0, 0, w, HEADER)
    // mặt trời
    g.fillStyle = 'rgba(255, 221, 87, 0.9)'
    g.beginPath()
    g.arc(w - 70, 28, 16, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(255, 221, 87, 0.25)'
    g.beginPath()
    g.arc(w - 70, 28, 26, 0, Math.PI * 2)
    g.fill()
    // đồi xa và gần
    const hill = (base: number, amp: number, color: string, seed: number) => {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(0, HEADER)
      for (let x = 0; x <= w; x += 8) {
        g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / 90 + seed) * Math.cos(x / 210 + seed * 2)))
      }
      g.lineTo(w, HEADER)
      g.fill()
    }
    hill(HEADER - 14, 30, '#a8d58f', 1.3)
    hill(HEADER - 4, 18, '#7fc06a', 4.1)
    // cây
    for (let x = 30; x < w - 40; x += 70 + ((x * 37) % 50)) {
      const y = HEADER - 8 - ((x * 13) % 10)
      g.fillStyle = '#6b4a2b'
      g.fillRect(x - 2, y - 10, 4, 12)
      g.fillStyle = ['#4f9d47', '#5bab4f', '#3f8b3b'][x % 3]
      g.beginPath()
      g.arc(x, y - 16, 11, 0, Math.PI * 2)
      g.arc(x - 7, y - 10, 8, 0, Math.PI * 2)
      g.arc(x + 7, y - 10, 8, 0, Math.PI * 2)
      g.fill()
    }
    // hàng rào trắng ngăn khán đài
    g.fillStyle = '#fff'
    g.fillRect(0, HEADER - 7, w, 3)
    for (let x = 4; x < w; x += 18) g.fillRect(x, HEADER - 12, 3, 12)

    // làn đua: cỏ hai bên + đường đất
    for (let i = 0; i < n; i++) {
      const y = HEADER + i * lh
      g.fillStyle = i % 2 ? '#8cc86f' : '#97d07a'
      g.fillRect(0, y, w, lh)
      const pathTop = y + lh * 0.22
      const pathH = lh * 0.64
      const dirt = g.createLinearGradient(0, pathTop, 0, pathTop + pathH)
      dirt.addColorStop(0, '#d9b48a')
      dirt.addColorStop(1, '#c79a6b')
      g.fillStyle = dirt
      g.fillRect(0, pathTop, w, pathH)
      // vết sỏi lấm tấm
      g.fillStyle = 'rgba(120, 84, 50, 0.18)'
      for (let k = 0; k < w / 14; k++) {
        const px = (k * 97 + i * 31) % w
        const py = pathTop + ((k * 53 + i * 17) % Math.max(1, Math.floor(pathH)))
        g.fillRect(px, py, 2, 1.5)
      }
      // ngọn cỏ ở mép
      g.strokeStyle = 'rgba(60, 130, 50, 0.5)'
      g.lineWidth = 1
      for (let x = 3; x < w; x += 7) {
        g.beginPath()
        g.moveTo(x, pathTop)
        g.lineTo(x + 2, pathTop - 3)
        g.stroke()
      }
      // vạch chia làn
      g.strokeStyle = 'rgba(255,255,255,0.65)'
      g.setLineDash([8, 7])
      g.beginPath()
      g.moveTo(0, y + 0.5)
      g.lineTo(w, y + 0.5)
      g.stroke()
      g.setLineDash([])
    }
    // vạch xuất phát
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.fillRect(START_PAD + 2, HEADER, 3, n * lh)
    // vạch đích kẻ ô cờ
    const fx = w - FINISH_W
    const cell = 6
    for (let y = HEADER, r = 0; y < HEADER + n * lh; y += cell, r++) {
      for (let c = 0; c < FINISH_W / cell; c++) {
        g.fillStyle = (r + c) % 2 ? '#222' : '#fff'
        g.fillRect(fx + c * cell, y, cell, cell)
      }
    }
    // cột và băng rôn đích
    g.fillStyle = '#e63946'
    g.fillRect(fx - 4, HEADER - 40, 4, 40)
    g.fillRect(w - 4, HEADER - 40, 4, 40)
    g.fillStyle = '#fff'
    g.fillRect(fx - 4, HEADER - 44, FINISH_W + 8, 14)
    g.fillStyle = '#e63946'
    g.font = 'bold 9px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText('🏁', fx + FINISH_W / 2, HEADER - 33)
    this.bg = c
  }

  // ---------- chướng ngại ----------
  private drawObstacle(ob: Obstacle, i: number, ms: number, size: number) {
    const g = this.ctx
    const lh = this.laneH
    const cy = this.laneY(i) + lh * 0.62
    const s = lh / 54
    // đá, quýt: ngay trước mũi tay đua khi chạm; vũng nước, suối: nằm dưới thân để tay đua đứng trong đó
    const nose = this.xOf(ob.x, size) + size * 0.95
    const x = ob.kind === 'puddle' ? nose - size * 0.5 - 8 * s : ob.kind === 'onsen' ? nose - size * 0.5 - 10 * s : nose
    if (ob.kind === 'rock') {
      g.fillStyle = 'rgba(0,0,0,0.18)'
      g.beginPath()
      g.ellipse(x + 6 * s, cy + 9 * s, 15 * s, 4 * s, 0, 0, Math.PI * 2)
      g.fill()
      const grad = g.createLinearGradient(x, cy - 16 * s, x, cy + 10 * s)
      grad.addColorStop(0, '#a9a9a9')
      grad.addColorStop(1, '#6b6b6b')
      g.fillStyle = grad
      g.beginPath()
      g.moveTo(x - 6 * s, cy + 9 * s)
      g.lineTo(x - 4 * s, cy - 6 * s)
      g.lineTo(x + 4 * s, cy - 14 * s)
      g.lineTo(x + 14 * s, cy - 11 * s)
      g.lineTo(x + 20 * s, cy - 1 * s)
      g.lineTo(x + 18 * s, cy + 9 * s)
      g.closePath()
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.35)'
      g.beginPath()
      g.moveTo(x - 1 * s, cy - 5 * s)
      g.lineTo(x + 4 * s, cy - 11 * s)
      g.lineTo(x + 9 * s, cy - 10 * s)
      g.closePath()
      g.fill()
      g.strokeStyle = 'rgba(0,0,0,0.25)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(x + 8 * s, cy - 6 * s)
      g.lineTo(x + 11 * s, cy + 2 * s)
      g.stroke()
    } else if (ob.kind === 'puddle') {
      g.fillStyle = 'rgba(64, 150, 220, 0.75)'
      g.beginPath()
      g.ellipse(x + 8 * s, cy + 5 * s, 22 * s, 6.5 * s, 0, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,0.7)'
      g.lineWidth = 1.5
      g.beginPath()
      const ripple = (ms / 600) % 1
      g.ellipse(x + 8 * s, cy + 5 * s, (8 + 12 * ripple) * s, (2 + 3 * ripple) * s, 0, 0, Math.PI * 2)
      g.globalAlpha = 1 - ripple
      g.stroke()
      g.globalAlpha = 1
    } else if (ob.kind === 'orange') {
      if (ms >= ob.endMs) return // đã bị ăn
      const t = ms >= ob.startMs ? (ms - ob.startMs) / (ob.endMs - ob.startMs) : 0
      const r = 7 * s * (1 - t * 0.85)
      g.fillStyle = '#ff9f1c'
      g.beginPath()
      g.arc(x + 2 * s, cy + 1 * s, r, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.45)'
      g.beginPath()
      g.arc(x, cy - 1.5 * s, r * 0.3, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#3a8f3a'
      g.beginPath()
      g.ellipse(x + 4 * s, cy - r, 3.5 * s, 1.6 * s, -0.5, 0, Math.PI * 2)
      g.fill()
    } else {
      // suối nước nóng: hồ đá có hơi nước
      g.fillStyle = '#8a8a8a'
      g.beginPath()
      g.ellipse(x + 10 * s, cy + 4 * s, 27 * s, 9 * s, 0, 0, Math.PI * 2)
      g.fill()
      const water = g.createRadialGradient(x + 10 * s, cy + 3 * s, 2, x + 10 * s, cy + 4 * s, 24 * s)
      water.addColorStop(0, '#9be7ff')
      water.addColorStop(1, '#3fb5e8')
      g.fillStyle = water
      g.beginPath()
      g.ellipse(x + 10 * s, cy + 4 * s, 23 * s, 6.5 * s, 0, 0, Math.PI * 2)
      g.fill()
      // hòn đá viền
      g.fillStyle = '#6f6f6f'
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2
        g.beginPath()
        g.arc(x + 10 * s + Math.cos(a) * 25 * s, cy + 4 * s + Math.sin(a) * 8 * s, 2.6 * s, 0, Math.PI * 2)
        g.fill()
      }
      // hơi nước uốn lượn
      g.strokeStyle = 'rgba(255,255,255,0.75)'
      g.lineWidth = 1.6 * s
      for (let k = 0; k < 3; k++) {
        const ox = x + (2 + k * 8) * s
        const ph = ms / 400 + k * 2
        g.beginPath()
        for (let yy = 0; yy < 16; yy += 2) {
          const px = ox + Math.sin(ph + yy / 4) * 2.5 * s
          const py = cy - 3 * s - yy * s
          if (yy === 0) g.moveTo(px, py)
          else g.lineTo(px, py)
        }
        g.globalAlpha = 0.5 + 0.3 * Math.sin(ph)
        g.stroke()
        g.globalAlpha = 1
      }
    }
  }

  // ---------- capybara ----------
  private drawCapybara(x: number, groundY: number, size: number, phase: number, state: string, t: number, ms: number) {
    const g = this.ctx
    const s = size / 60 // thiết kế ở cỡ 60px
    const running = state === 'run'
    const bob = running ? -Math.abs(Math.sin(phase)) * 2.4 * s : 0
    const bodyY = groundY - 15 * s + bob
    const bodyX = x - 61 * s // x là mũi

    g.save()
    // bóng
    g.fillStyle = 'rgba(0,0,0,0.2)'
    g.beginPath()
    g.ellipse(bodyX + 28 * s, groundY + 1 * s, 24 * s, 3.5 * s, 0, 0, Math.PI * 2)
    g.fill()

    if (state === 'onsen') {
      // ngâm mình trong suối: chỉ thấy đầu và lưng, mắt nhắm, quýt trên đầu
      g.translate(0, 9 * s)
    }
    let tilt = 0
    if (state === 'rock') tilt = -0.18 * Math.sin(Math.min(1, t * 3) * Math.PI) // giật lùi rồi đứng lại
    if (running) tilt = Math.sin(phase * 2) * 0.03
    g.translate(bodyX + 30 * s, bodyY)
    g.rotate(tilt)
    g.translate(-(bodyX + 30 * s), -bodyY)

    const fur = '#9a6a42'
    const furDark = '#7a5232'
    const furLight = '#b8875a'

    // chân (sau rồi trước), vung theo bước chạy
    const leg = (hx: number, ph: number, front: boolean) => {
      const swing = running ? Math.sin(phase + ph) * 0.65 : state === 'puddle' ? Math.sin(ms / 90 + ph) * 0.35 : 0
      g.save()
      g.translate(hx, bodyY + 8 * s)
      g.rotate(swing)
      g.fillStyle = front ? furDark : '#6e4a2d'
      g.beginPath()
      g.roundRect(-2.6 * s, 0, 5.2 * s, 10 * s, 2.4 * s)
      g.fill()
      g.fillStyle = '#4a3020'
      g.beginPath()
      g.ellipse(0.8 * s, 10 * s, 3.4 * s, 1.6 * s, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    if (state !== 'onsen') {
      leg(bodyX + 12 * s, Math.PI, false)
      leg(bodyX + 40 * s, 0, false)
    }

    // thân: hình thùng tròn
    const body = g.createLinearGradient(0, bodyY - 14 * s, 0, bodyY + 12 * s)
    body.addColorStop(0, furLight)
    body.addColorStop(0.55, fur)
    body.addColorStop(1, furDark)
    g.fillStyle = body
    g.beginPath()
    g.ellipse(bodyX + 26 * s, bodyY, 24 * s, 13.5 * s, 0, 0, Math.PI * 2)
    g.fill()
    // lông
    g.strokeStyle = 'rgba(80, 50, 25, 0.35)'
    g.lineWidth = 1 * s
    for (let k = 0; k < 6; k++) {
      const fx = bodyX + (10 + k * 6) * s
      g.beginPath()
      g.moveTo(fx, bodyY - 6 * s + (k % 2) * 3 * s)
      g.lineTo(fx + 2.5 * s, bodyY - 2 * s + (k % 2) * 3 * s)
      g.stroke()
    }

    if (state !== 'onsen') {
      leg(bodyX + 16 * s, 0, true)
      leg(bodyX + 44 * s, Math.PI, true)
    }

    // đầu: khối vuông tròn đặc trưng, mõm tù
    const hx = bodyX + 40 * s
    const hy = bodyY - 12 * s
    const headGrad = g.createLinearGradient(0, hy - 8 * s, 0, hy + 14 * s)
    headGrad.addColorStop(0, furLight)
    headGrad.addColorStop(1, fur)
    g.fillStyle = headGrad
    g.beginPath()
    g.roundRect(hx, hy - 6 * s, 21 * s, 17 * s, [6 * s, 8 * s, 7 * s, 5 * s])
    g.fill()
    // tai
    g.fillStyle = furDark
    g.beginPath()
    g.ellipse(hx + 4 * s, hy - 6 * s, 3 * s, 2.4 * s, -0.4, 0, Math.PI * 2)
    g.fill()
    // mũi
    g.fillStyle = '#4a3020'
    g.beginPath()
    g.roundRect(hx + 17.5 * s, hy - 2.5 * s, 3.5 * s, 5.5 * s, 1.5 * s)
    g.fill()
    // miệng
    g.strokeStyle = '#4a3020'
    g.lineWidth = 0.9 * s
    g.beginPath()
    g.moveTo(hx + 19 * s, hy + 6 * s)
    g.quadraticCurveTo(hx + 16 * s, hy + 8.5 * s, hx + 13.5 * s, hy + 7 * s)
    g.stroke()
    // mắt
    const ex = hx + 10 * s
    const ey = hy - 1 * s
    if (state === 'onsen') {
      g.strokeStyle = '#2b1a10'
      g.lineWidth = 1.3 * s
      g.beginPath()
      g.arc(ex, ey + 1 * s, 2 * s, Math.PI * 1.1, Math.PI * 1.9)
      g.stroke()
    } else if (state === 'rock') {
      // mắt xoáy choáng
      g.strokeStyle = '#2b1a10'
      g.lineWidth = 1.1 * s
      g.beginPath()
      g.moveTo(ex - 2 * s, ey - 2 * s)
      g.lineTo(ex + 2 * s, ey + 2 * s)
      g.moveTo(ex + 2 * s, ey - 2 * s)
      g.lineTo(ex - 2 * s, ey + 2 * s)
      g.stroke()
    } else {
      g.fillStyle = '#1d120a'
      g.beginPath()
      g.arc(ex, ey, 1.9 * s, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff'
      g.beginPath()
      g.arc(ex + 0.6 * s, ey - 0.7 * s, 0.6 * s, 0, Math.PI * 2)
      g.fill()
    }
    // má hồng
    g.fillStyle = 'rgba(255, 120, 120, 0.25)'
    g.beginPath()
    g.ellipse(hx + 13 * s, hy + 4 * s, 3 * s, 2 * s, 0, 0, Math.PI * 2)
    g.fill()

    // quả quýt: đang ăn thì ngậm ở miệng, tắm suối thì đội trên đầu
    if (state === 'orange' || state === 'onsen') {
      const ox = state === 'onsen' ? hx + 8 * s : hx + 22 * s
      const oy = state === 'onsen' ? hy - 11 * s : hy + 6 * s
      const r = state === 'orange' ? 4.5 * s * (1 - t * 0.7) : 5 * s
      g.fillStyle = '#ff9f1c'
      g.beginPath()
      g.arc(ox, oy, r, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#3a8f3a'
      g.beginPath()
      g.ellipse(ox + 1.5 * s, oy - r, 2.6 * s, 1.2 * s, -0.4, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()

    // nước che nửa thân khi tắm suối
    if (state === 'onsen') {
      g.fillStyle = 'rgba(63, 181, 232, 0.85)'
      g.beginPath()
      g.ellipse(bodyX + 28 * s, groundY + 4 * s, 28 * s, 6 * s, 0, 0, Math.PI * 2)
      g.fill()
    }
    // sao choáng quay quanh đầu
    if (state === 'rock') {
      for (let k = 0; k < 3; k++) {
        const a = ms / 180 + (k * Math.PI * 2) / 3
        const sx = hx + 10 * s + Math.cos(a) * 11 * s
        const sy = hy - 13 * s + Math.sin(a) * 3.5 * s
        this.star(sx, sy, 3.2 * s, '#ffd60a')
      }
    }
    // dấu ✿ thư giãn
    if (state === 'onsen') {
      g.font = `${Math.round(11 * s)}px system-ui, sans-serif`
      g.fillStyle = '#ff6b9d'
      g.fillText('♨', hx + 22 * s, hy - 6 * s - 4 * s * Math.sin(ms / 300))
    }
  }

  private star(x: number, y: number, r: number, color: string) {
    const g = this.ctx
    g.fillStyle = color
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r
      const a = (i * Math.PI) / 5 - Math.PI / 2
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
    }
    g.closePath()
    g.fill()
  }

  private drawEmoji(x: number, groundY: number, size: number, phase: number, state: string, ms: number) {
    const g = this.ctx
    const running = state === 'run'
    const bob = running ? -Math.abs(Math.sin(phase)) * size * 0.06 : 0
    g.save()
    g.fillStyle = 'rgba(0,0,0,0.18)'
    g.beginPath()
    g.ellipse(x - size * 0.45, groundY + 1, size * 0.38, size * 0.07, 0, 0, Math.PI * 2)
    g.fill()
    g.translate(x - size * 0.45, groundY - size * 0.42 + bob + (state === 'onsen' ? size * 0.18 : 0))
    let rot = running ? Math.sin(phase * 2) * 0.08 : 0
    if (state === 'rock') rot = -0.25
    g.rotate(rot)
    if (this.theme.flip) g.scale(-1, 1)
    g.font = `${Math.round(size * 0.82)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(this.theme.emoji ?? '🏇', 0, 0)
    g.restore()
    if (state === 'onsen') {
      g.fillStyle = 'rgba(63, 181, 232, 0.85)'
      g.beginPath()
      g.ellipse(x - size * 0.45, groundY + 3, size * 0.48, size * 0.12, 0, 0, Math.PI * 2)
      g.fill()
    }
    if (state === 'rock') {
      for (let k = 0; k < 3; k++) {
        const a = ms / 180 + (k * Math.PI * 2) / 3
        this.star(x - size * 0.4 + Math.cos(a) * size * 0.25, groundY - size * 0.85 + Math.sin(a) * size * 0.07, size * 0.06, '#ffd60a')
      }
    }
  }

  // ---------- hạt hiệu ứng ----------
  private spawn(p: Partial<Particle> & { x: number; y: number; kind: Particle['kind'] }) {
    if (this.reduced || this.particles.length > 900) return
    this.particles.push({ vx: 0, vy: 0, life: 0, ttl: 40, r: 2, color: '#c9a27a', ...p })
  }

  private stepParticles(dt: number) {
    const g = this.ctx
    const k = dt / 16.7
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life += k
      if (p.life > p.ttl) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * k
      p.y += p.vy * k
      if (p.kind === 'drop') p.vy += 0.25 * k
      if (p.kind === 'dust') {
        p.vx *= 0.94
        p.vy *= 0.94
        p.r += 0.08 * k
      }
      if (p.kind === 'steam') p.r += 0.05 * k
      const a = 1 - p.life / p.ttl
      g.globalAlpha = p.kind === 'dust' ? a * 0.55 : a
      g.fillStyle = p.color
      g.beginPath()
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }

  // ---------- khung hình ----------
  render(ms: number, labels: { rankBadge: (i: number) => string | null; showNames: boolean }) {
    if (!this.w) return
    if (!this.bg) this.buildBackground()
    const g = this.ctx
    const dt = Math.max(0, Math.min(60, ms - this.lastMs || 16))
    this.lastMs = ms
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.clearRect(0, 0, this.w, this.h)
    g.drawImage(this.bg!, 0, 0, this.w, this.h)

    // mây trôi
    if (!this.reduced) {
      for (const c of this.clouds) {
        c.x += (c.v * dt) / 1000 / 100
        if (c.x > 1.15) c.x = -0.15
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.9)'
    for (const c of this.clouds) {
      const cx = c.x * this.w
      g.beginPath()
      g.arc(cx, c.y, 9 * c.s, 0, Math.PI * 2)
      g.arc(cx + 10 * c.s, c.y - 4 * c.s, 11 * c.s, 0, Math.PI * 2)
      g.arc(cx + 22 * c.s, c.y, 9 * c.s, 0, Math.PI * 2)
      g.fill()
    }

    const lh = this.laneH
    const size = Math.round(lh * (this.theme.kind === 'capybara' ? 0.95 : 0.78))
    const n = this.race.racers.length
    const fewParticles = n > 30
    const progress: number[] = []

    this.race.racers.forEach((r: Racer, i) => {
      const y = this.laneY(i)
      const p = progressAt(r, ms)
      progress.push(p)
      for (const ob of r.obstacles) this.drawObstacle(ob, i, ms, size)

      // tên mờ ở cuối làn
      if (labels.showNames) {
        g.font = `600 ${lh > 36 ? 13 : 11}px system-ui, sans-serif`
        g.textAlign = 'right'
        g.textBaseline = 'middle'
        g.fillStyle = 'rgba(60, 40, 20, 0.5)'
        const name = r.name.length > 22 ? r.name.slice(0, 21) + '…' : r.name
        g.fillText(name, this.w - FINISH_W - (lh > 36 ? 56 : 44), y + lh * 0.52)
      }

      const act = activeObstacle(r, ms)
      const state = ms >= r.finishMs ? 'done' : act ? act.ob.kind : ms > 0 ? 'run' : 'idle'
      const x = this.xOf(p, size) + size * 0.95
      let ground = y + lh * 0.8
      // nhảy qua tảng đá sau khi hết choáng
      if (state === 'run') {
        for (const ob of r.obstacles) {
          if (ob.kind !== 'rock' || ms < ob.endMs) continue
          const d = x - (this.xOf(ob.x, size) + size * 0.95)
          const span = size * 1.45
          if (d > 0 && d < span) ground -= Math.sin((Math.PI * d) / span) * size * 0.28
        }
      }
      const phase = p * 110 + i // bước chân theo quãng đường → dừng là chân đứng yên
      if (this.theme.kind === 'capybara') this.drawCapybara(x, ground, size, phase, state, act?.t ?? 0, ms)
      else this.drawEmoji(x, ground, size, phase, state, ms)

      // hiệu ứng
      const prev = this.lastProgress[i] ?? 0
      if (state === 'run' && p > prev && Math.random() < (fewParticles ? 0.08 : 0.35)) {
        this.spawn({ kind: 'dust', x: x - size * 0.85, y: ground - 2, vx: -rnd(0.4, 1.2), vy: -rnd(0.1, 0.5), r: rnd(1.5, 3), ttl: rnd(25, 40), color: '#c9a27a' })
      }
      if (state === 'puddle' && Math.random() < 0.5) {
        this.spawn({ kind: 'drop', x: x - size * 0.4 + rnd(-8, 8), y: ground, vx: rnd(-1.5, 1.5), vy: -rnd(1.5, 3.2), r: rnd(1.2, 2.2), ttl: rnd(18, 28), color: '#6cc3f5' })
      }
      if (state === 'onsen' && Math.random() < 0.15) {
        this.spawn({ kind: 'steam', x: x - size * 0.5 + rnd(-10, 10), y: ground - size * 0.3, vx: rnd(-0.2, 0.2), vy: -rnd(0.3, 0.6), r: rnd(2, 4), ttl: rnd(40, 60), color: 'rgba(255,255,255,0.8)' })
      }
      if (state === 'orange' && Math.random() < 0.2) {
        this.spawn({ kind: 'spark', x: x + rnd(-4, 4), y: ground - size * 0.45, vx: rnd(-0.6, 0.6), vy: -rnd(0.4, 1), r: rnd(1, 1.8), ttl: 22, color: '#ffbe0b' })
      }
      if (act?.ob.kind === 'rock' && act.t < 0.06 && Math.random() < 0.8) {
        for (let k = 0; k < 3; k++)
          this.spawn({ kind: 'spark', x: x + 2, y: ground - size * 0.4, vx: rnd(-2, 1), vy: -rnd(0.5, 2.2), r: rnd(1, 2), ttl: 18, color: '#9a9a9a' })
      }

      // huy chương / hạng ở cuối làn
      const badge = labels.rankBadge(i)
      if (badge) {
        const bw = lh > 36 ? 40 : 30
        const bx = this.w - FINISH_W - bw - 6
        const by = y + lh * 0.52
        g.fillStyle = 'rgba(255,255,255,0.9)'
        g.beginPath()
        g.roundRect(bx, by - (lh > 36 ? 11 : 8), bw, lh > 36 ? 22 : 16, 10)
        g.fill()
        g.fillStyle = '#1d232b'
        g.font = `900 ${lh > 36 ? 13 : 10}px system-ui, sans-serif`
        g.textAlign = 'center'
        g.fillText(badge, bx + bw / 2, by + 1)
      }
    })
    this.stepParticles(dt)
    this.lastProgress = progress
    return progress
  }
}
