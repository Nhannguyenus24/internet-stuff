/** Dựng chuỗi CSS cho box-shadow (nhiều lớp) và border-radius (thường / elip kiểu "blob"). */
import { num, parseHex } from '../color/colorMath.ts'

export interface ShadowLayer {
  id: number
  x: number
  y: number
  blur: number
  spread: number
  /** #rrggbb hoặc #rrggbbaa */
  color: string
  inset: boolean
}

/** #rrggbbaa → rgba(…) cho dễ đọc; màu đặc giữ dạng hex. */
export function cssColor(hex: string): string {
  const c = parseHex(hex)
  if (!c) return hex
  if (c.a >= 1) return hex.slice(0, 7).toLowerCase()
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${num(c.a, 2)})`
}

const px = (n: number) => (n === 0 ? '0' : `${n}px`)

export function layerCss(l: ShadowLayer): string {
  const parts = [px(l.x), px(l.y), px(l.blur)]
  if (l.spread !== 0) parts.push(px(l.spread))
  return `${l.inset ? 'inset ' : ''}${parts.join(' ')} ${cssColor(l.color)}`
}

export function shadowCss(layers: ShadowLayer[]): string {
  if (!layers.length) return 'none'
  return layers.length === 1 ? layerCss(layers[0]) : layers.map(layerCss).join(',\n    ')
}

/** Rút gọn 4 giá trị theo luật viết tắt của CSS (trên-trái, trên-phải, dưới-phải, dưới-trái). */
export function compact4(v: string[]): string {
  const [a, b, c, d] = v
  if (b === d) {
    if (a === c) return a === b ? a : `${a} ${b}`
    return `${a} ${b} ${c}`
  }
  return `${a} ${b} ${c} ${d}`
}

export interface Corners {
  tl: number
  tr: number
  br: number
  bl: number
}

export function radiusCss(c: Corners, unit: 'px' | '%'): string {
  const f = (n: number) => (n === 0 ? '0' : `${n}${unit}`)
  return compact4([f(c.tl), f(c.tr), f(c.br), f(c.bl)])
}

/**
 * Blob: 4 tay nắm trên 4 cạnh (0–100%), như fancy-border-radius.
 * top = vị trí trên cạnh trên tính từ trái, right = trên cạnh phải tính từ trên,
 * bottom = trên cạnh dưới tính từ trái, left = trên cạnh trái tính từ trên.
 */
export interface Blob {
  top: number
  right: number
  bottom: number
  left: number
}

export function blobCss(b: Blob): string {
  const p = (n: number) => (n === 0 ? '0' : `${n}%`)
  const h = compact4([p(b.top), p(100 - b.top), p(100 - b.bottom), p(b.bottom)])
  const v = compact4([p(b.left), p(b.right), p(100 - b.right), p(100 - b.left)])
  return h === v ? h : `${h} / ${v}`
}
