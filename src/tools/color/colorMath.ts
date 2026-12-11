/** r,g,b: 0–255 (có thể lẻ); a: 0–1 */
export interface RGBA {
  r: number
  g: number
  b: number
  a: number
}
/** h: 0–360; s,l/v: 0–100 */
export interface HSL {
  h: number
  s: number
  l: number
}
export interface HSV {
  h: number
  s: number
  v: number
}
/** c,m,y,k: 0–100 */
export interface CMYK {
  c: number
  m: number
  y: number
  k: number
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const mod360 = (h: number) => ((h % 360) + 360) % 360

export function rgbToHsl({ r, g, b }: Pick<RGBA, 'r' | 'g' | 'b'>): HSL {
  const R = r / 255
  const G = g / 255
  const B = b / 255
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const d = max - min
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === R) h = ((G - B) / d) % 6
    else if (max === G) h = (B - R) / d + 2
    else h = (R - G) / d + 4
    h = mod360(h * 60)
  }
  return { h, s: s * 100, l: l * 100 }
}

export function hslToRgb({ h, s, l }: HSL): Pick<RGBA, 'r' | 'g' | 'b'> {
  const S = clamp(s, 0, 100) / 100
  const L = clamp(l, 0, 100) / 100
  const c = (1 - Math.abs(2 * L - 1)) * S
  const hp = mod360(h) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x]
  const m = L - c / 2
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 }
}

export function rgbToHsv({ r, g, b }: Pick<RGBA, 'r' | 'g' | 'b'>): HSV {
  const R = r / 255
  const G = g / 255
  const B = b / 255
  const max = Math.max(R, G, B)
  const d = max - Math.min(R, G, B)
  let h = 0
  if (d > 0) {
    if (max === R) h = ((G - B) / d) % 6
    else if (max === G) h = (B - R) / d + 2
    else h = (R - G) / d + 4
    h = mod360(h * 60)
  }
  return { h, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 }
}

export function hsvToRgb({ h, s, v }: HSV): Pick<RGBA, 'r' | 'g' | 'b'> {
  const S = clamp(s, 0, 100) / 100
  const V = clamp(v, 0, 100) / 100
  const c = V * S
  const hp = mod360(h) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x]
  const m = V - c
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 }
}

export function rgbToCmyk({ r, g, b }: Pick<RGBA, 'r' | 'g' | 'b'>): CMYK {
  const R = r / 255
  const G = g / 255
  const B = b / 255
  const k = 1 - Math.max(R, G, B)
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 }
  return {
    c: ((1 - R - k) / (1 - k)) * 100,
    m: ((1 - G - k) / (1 - k)) * 100,
    y: ((1 - B - k) / (1 - k)) * 100,
    k: k * 100,
  }
}

export function cmykToRgb({ c, m, y, k }: CMYK): Pick<RGBA, 'r' | 'g' | 'b'> {
  const K = 1 - clamp(k, 0, 100) / 100
  return {
    r: 255 * (1 - clamp(c, 0, 100) / 100) * K,
    g: 255 * (1 - clamp(m, 0, 100) / 100) * K,
    b: 255 * (1 - clamp(y, 0, 100) / 100) * K,
  }
}

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')

/** #rrggbb, hoặc #rrggbbaa khi alpha < 1 (hay `forceAlpha`) */
export function toHex(c: RGBA, forceAlpha = false): string {
  const base = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`
  return c.a < 1 || forceAlpha ? base + hex2(c.a * 255) : base
}

/** Gọn số: tối đa `d` chữ số thập phân, bỏ số 0 thừa */
export const num = (n: number, d = 0) => String(Number(n.toFixed(d)))

const alphaPart = (a: number) => (a < 1 ? ` / ${num(a * 100)}%` : '')

export function formatRgb(c: RGBA): string {
  return `rgb(${num(c.r)} ${num(c.g)} ${num(c.b)}${alphaPart(c.a)})`
}
export function formatHsl(c: RGBA): string {
  const { h, s, l } = rgbToHsl(c)
  return `hsl(${num(h)} ${num(s)}% ${num(l)}%${alphaPart(c.a)})`
}
export function formatHsv(c: RGBA): string {
  const { h, s, v } = rgbToHsv(c)
  return `hsv(${num(h)}, ${num(s)}%, ${num(v)}%)`
}
export function formatCmyk(c: RGBA): string {
  const k = rgbToCmyk(c)
  return `cmyk(${num(k.c)}%, ${num(k.m)}%, ${num(k.y)}%, ${num(k.k)}%)`
}

interface Token {
  value: number
  percent: boolean
}

/** Tách các số (kèm % nếu có) trong "rgb(1 2 3 / 50%)", "1, 2, 3"… Trả null nếu có rác. */
function tokens(text: string): Token[] | null {
  const inner = text
    .trim()
    .replace(/^[a-z]+\s*\(/i, '')
    .replace(/\)\s*;?$/, '')
  const parts = inner.split(/[\s,/]+/).filter(Boolean)
  const out: Token[] = []
  for (const p of parts) {
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg|°)?$/i.exec(p)
    if (!m) return null
    out.push({ value: Number(m[1]), percent: m[2] === '%' })
  }
  return out
}

function alphaOf(t: Token | undefined): number | null {
  if (!t) return 1
  const a = t.percent ? t.value / 100 : t.value
  return a >= 0 && a <= 1 ? a : null
}

export function parseHex(text: string): RGBA | null {
  const m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text.trim())
  if (!m) return null
  let h = m[1]
  if (h.length <= 4) h = [...h].map((ch) => ch + ch).join('')
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 }
}

export function parseRgb(text: string): RGBA | null {
  const t = tokens(text)
  if (!t || t.length < 3 || t.length > 4) return null
  const ch = t.slice(0, 3).map((x) => (x.percent ? (x.value / 100) * 255 : x.value))
  const a = alphaOf(t[3])
  if (a === null || ch.some((v) => v < 0 || v > 255)) return null
  return { r: ch[0], g: ch[1], b: ch[2], a }
}

function parseTriple(text: string): { h: number; p1: number; p2: number; a: number } | null {
  const t = tokens(text)
  if (!t || t.length < 3 || t.length > 4) return null
  const a = alphaOf(t[3])
  if (a === null || t[0].percent) return null
  if (t[1].value < 0 || t[1].value > 100 || t[2].value < 0 || t[2].value > 100) return null
  return { h: mod360(t[0].value), p1: t[1].value, p2: t[2].value, a }
}

export function parseHsl(text: string): RGBA | null {
  const t = parseTriple(text)
  return t && { ...hslToRgb({ h: t.h, s: t.p1, l: t.p2 }), a: t.a }
}

export function parseHsv(text: string): RGBA | null {
  const t = parseTriple(text)
  return t && { ...hsvToRgb({ h: t.h, s: t.p1, v: t.p2 }), a: t.a }
}

export function parseCmyk(text: string): RGBA | null {
  const t = tokens(text)
  if (!t || t.length !== 4 || t.some((x) => x.value < 0 || x.value > 100)) return null
  return { ...cmykToRgb({ c: t[0].value, m: t[1].value, y: t[2].value, k: t[3].value }), a: 1 }
}

/** Nhận #hex, rgb()/rgba(), hsl()/hsla() theo cú pháp CSS (dấu phẩy hoặc dấu cách). */
export function parseColor(text: string): RGBA | null {
  const s = text.trim().toLowerCase()
  if (!s) return null
  if (/^rgba?\s*\(/.test(s)) return parseRgb(s)
  if (/^hsla?\s*\(/.test(s)) return parseHsl(s)
  if (/^hsv\s*\(/.test(s)) return parseHsv(s)
  if (/^cmyk\s*\(/.test(s)) return parseCmyk(s)
  return parseHex(s)
}

/** Độ chói tương đối theo WCAG 2.x (bỏ qua alpha) */
export function luminance({ r, g, b }: Pick<RGBA, 'r' | 'g' | 'b'>): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Trộn màu trước (có alpha) lên nền đục */
export function flatten(fg: RGBA, bg: Pick<RGBA, 'r' | 'g' | 'b'>): RGBA {
  return {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  }
}

/** Tỉ lệ tương phản WCAG 1–21 */
export function contrastRatio(a: Pick<RGBA, 'r' | 'g' | 'b'>, b: Pick<RGBA, 'r' | 'g' | 'b'>): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const round8 = (c: Pick<RGBA, 'r' | 'g' | 'b'>): RGBA => ({
  r: Math.round(c.r),
  g: Math.round(c.g),
  b: Math.round(c.b),
  a: 1,
})

/**
 * Màu gần `color` nhất (giữ hue + saturation, chỉ đổi độ sáng HSL) đạt tỉ lệ `target` so với `against`.
 * Trả null nếu không có độ sáng nào đạt.
 */
export function suggestPassing(
  color: Pick<RGBA, 'r' | 'g' | 'b'>,
  against: Pick<RGBA, 'r' | 'g' | 'b'>,
  target: number,
): RGBA | null {
  if (contrastRatio(round8(color), against) >= target) return round8(color)
  const hsl = rgbToHsl(color)
  let best: { c: RGBA; dist: number } | null = null
  for (const dir of [-1, 1]) {
    for (let step = 0.5; step <= 100; step += 0.5) {
      const l = hsl.l + dir * step
      if (l < 0 || l > 100) break
      const c = round8(hslToRgb({ ...hsl, l }))
      if (contrastRatio(c, against) >= target) {
        if (!best || step < best.dist) best = { c, dist: step }
        break
      }
    }
  }
  return best?.c ?? null
}

/** Trộn tuyến tính trong sRGB; t=0 → a, t=1 → b */
export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
    a: a.a + (b.a - a.a) * t,
  }
}
