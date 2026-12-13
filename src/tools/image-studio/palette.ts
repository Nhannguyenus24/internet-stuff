import { formatHsl, formatRgb, toHex, type RGBA } from '../color/colorMath.ts'

export type PaletteMethod = 'kmeans' | 'median'

export interface PaletteColor {
  r: number
  g: number
  b: number
  /** Tỉ lệ điểm ảnh thuộc nhóm màu này, 0–1 */
  share: number
}

/** Một "ô" màu sau khi gộp các điểm ảnh gần giống nhau (5 bit mỗi kênh). */
interface Bin {
  r: number
  g: number
  b: number
  /** Toạ độ OKLab, dùng để đo khoảng cách theo cảm nhận của mắt */
  L: number
  A: number
  B: number
  w: number
}

const srgbToLinear = (v: number) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** sRGB (0–255) → OKLab */
export function toOklab(r: number, g: number, b: number): [number, number, number] {
  const R = srgbToLinear(r)
  const G = srgbToLinear(g)
  const B = srgbToLinear(b)
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/**
 * Gom điểm ảnh (RGBA liền nhau) thành các ô màu có trọng số. Bỏ qua điểm gần trong suốt.
 * Giá trị màu của ô là trung bình thật của các điểm rơi vào ô, không phải tâm ô.
 */
export function binPixels(data: Uint8ClampedArray | Uint8Array): Bin[] {
  const count = new Uint32Array(32768)
  const sr = new Float64Array(32768)
  const sg = new Float64Array(32768)
  const sb = new Float64Array(32768)
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    count[k]++
    sr[k] += r
    sg[k] += g
    sb[k] += b
  }
  const bins: Bin[] = []
  for (let k = 0; k < 32768; k++) {
    const w = count[k]
    if (!w) continue
    const r = sr[k] / w
    const g = sg[k] / w
    const b = sb[k] / w
    const [L, A, B] = toOklab(r, g, b)
    bins.push({ r, g, b, L, A, B, w })
  }
  return bins
}

/** Số giả ngẫu nhiên có hạt giống — cùng ảnh luôn ra cùng bảng màu. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const dist2 = (p: { L: number; A: number; B: number }, q: { L: number; A: number; B: number }) =>
  (p.L - q.L) ** 2 + (p.A - q.A) ** 2 + (p.B - q.B) ** 2

interface Cluster {
  L: number
  A: number
  B: number
  r: number
  g: number
  b: number
  w: number
}

function summarize(bins: Bin[], assign: Int32Array, k: number): Cluster[] {
  const out: Cluster[] = Array.from({ length: k }, () => ({ L: 0, A: 0, B: 0, r: 0, g: 0, b: 0, w: 0 }))
  bins.forEach((p, i) => {
    const c = out[assign[i]]
    c.L += p.L * p.w
    c.A += p.A * p.w
    c.B += p.B * p.w
    c.r += p.r * p.w
    c.g += p.g * p.w
    c.b += p.b * p.w
    c.w += p.w
  })
  return out
    .filter((c) => c.w > 0)
    .map((c) => ({ L: c.L / c.w, A: c.A / c.w, B: c.B / c.w, r: c.r / c.w, g: c.g / c.w, b: c.b / c.w, w: c.w }))
}

/** K-means có trọng số trong không gian OKLab, khởi tạo kiểu k-means++. */
function kmeans(bins: Bin[], k: number): Cluster[] {
  const rand = mulberry32(0x9e3779b9 ^ bins.length)
  const total = bins.reduce((n, p) => n + p.w, 0)
  // Tâm đầu tiên: ô nhiều điểm nhất
  const centers: { L: number; A: number; B: number }[] = [bins.reduce((a, b) => (b.w > a.w ? b : a))]
  const best = bins.map((p) => dist2(p, centers[0]))
  while (centers.length < k) {
    let sum = 0
    for (let i = 0; i < bins.length; i++) sum += best[i] * bins[i].w
    if (sum <= 0) break
    let target = rand() * sum
    let pick = bins.length - 1
    for (let i = 0; i < bins.length; i++) {
      target -= best[i] * bins[i].w
      if (target <= 0) {
        pick = i
        break
      }
    }
    const c = bins[pick]
    centers.push({ L: c.L, A: c.A, B: c.B })
    for (let i = 0; i < bins.length; i++) best[i] = Math.min(best[i], dist2(bins[i], c))
  }

  const assign = new Int32Array(bins.length)
  for (let iter = 0; iter < 40; iter++) {
    let moved = 0
    for (let i = 0; i < bins.length; i++) {
      let bi = 0
      let bd = Infinity
      for (let j = 0; j < centers.length; j++) {
        const d = dist2(bins[i], centers[j])
        if (d < bd) {
          bd = d
          bi = j
        }
      }
      if (assign[i] !== bi || iter === 0) moved += bins[i].w
      assign[i] = bi
    }
    const sums = centers.map(() => ({ L: 0, A: 0, B: 0, w: 0 }))
    for (let i = 0; i < bins.length; i++) {
      const s = sums[assign[i]]
      const p = bins[i]
      s.L += p.L * p.w
      s.A += p.A * p.w
      s.B += p.B * p.w
      s.w += p.w
    }
    sums.forEach((s, j) => {
      if (s.w > 0) centers[j] = { L: s.L / s.w, A: s.A / s.w, B: s.B / s.w }
    })
    if (iter > 0 && moved / total < 0.001) break
  }
  return summarize(bins, assign, centers.length)
}

/**
 * Median cut (biến thể theo phương sai): liên tục chia đôi hộp màu có tổng sai số lớn nhất,
 * dọc theo kênh trải rộng nhất, tại điểm cắt làm tổng sai số hai nửa nhỏ nhất.
 */
function medianCut(bins: Bin[], k: number): Cluster[] {
  type Box = { items: Bin[]; sse: number }
  const CH = ['r', 'g', 'b'] as const
  const sseOf = (items: Bin[]) => {
    let total = 0
    for (const axis of CH) {
      let w = 0
      let s = 0
      let s2 = 0
      for (const p of items) {
        w += p.w
        s += p.w * p[axis]
        s2 += p.w * p[axis] * p[axis]
      }
      if (w > 0) total += s2 - (s * s) / w
    }
    return total
  }
  const boxes: Box[] = [{ items: [...bins], sse: sseOf(bins) }]
  while (boxes.length < k) {
    let pick = -1
    boxes.forEach((box, i) => {
      if (box.items.length > 1 && box.sse > 0 && (pick < 0 || box.sse > boxes[pick].sse)) pick = i
    })
    if (pick < 0) break
    const items = boxes[pick].items
    let best = { axis: 'r' as (typeof CH)[number], cut: 1, cost: Infinity }
    for (const axis of CH) {
      items.sort((a, b) => a[axis] - b[axis])
      // Tổng tiền tố để tính sai số hai nửa theo kênh này trong O(n)
      const n = items.length
      const pw = new Float64Array(n + 1)
      const ps = new Float64Array(n + 1)
      const ps2 = new Float64Array(n + 1)
      for (let i = 0; i < n; i++) {
        const p = items[i]
        pw[i + 1] = pw[i] + p.w
        ps[i + 1] = ps[i] + p.w * p[axis]
        ps2[i + 1] = ps2[i] + p.w * p[axis] * p[axis]
      }
      for (let i = 1; i < n; i++) {
        if (items[i][axis] === items[i - 1][axis]) continue
        const wl = pw[i]
        const wr = pw[n] - wl
        const cost = ps2[i] - (ps[i] * ps[i]) / wl + (ps2[n] - ps2[i]) - ((ps[n] - ps[i]) ** 2) / wr
        if (cost < best.cost) best = { axis, cut: i, cost }
      }
    }
    if (!Number.isFinite(best.cost)) {
      boxes[pick].sse = 0
      continue
    }
    items.sort((a, b) => a[best.axis] - b[best.axis])
    const left = items.slice(0, best.cut)
    const right = items.slice(best.cut)
    boxes.splice(pick, 1, { items: left, sse: sseOf(left) }, { items: right, sse: sseOf(right) })
  }
  const index = new Map<Bin, number>()
  boxes.forEach((box, j) => box.items.forEach((p) => index.set(p, j)))
  const assign = new Int32Array(bins.length)
  bins.forEach((p, i) => (assign[i] = index.get(p) ?? 0))
  return summarize(bins, assign, boxes.length)
}

/**
 * Trích bảng màu từ dữ liệu điểm ảnh. Kết quả xếp theo tỉ lệ giảm dần, tổng tỉ lệ = 1.
 * Các màu gần như trùng nhau (ΔE OKLab < 0.02) được gộp lại.
 */
export function extractPalette(data: Uint8ClampedArray | Uint8Array, k: number, method: PaletteMethod): PaletteColor[] {
  const bins = binPixels(data)
  if (bins.length === 0) return []
  const n = Math.max(1, Math.min(k, bins.length))
  const clusters = method === 'kmeans' ? kmeans(bins, n) : medianCut(bins, n)
  // Gộp các cụm quá giống nhau
  const merged: Cluster[] = []
  for (const c of [...clusters].sort((a, b) => b.w - a.w)) {
    const twin = merged.find((m) => dist2(m, c) < 0.02 ** 2)
    if (!twin) {
      merged.push({ ...c })
      continue
    }
    const w = twin.w + c.w
    for (const key of ['L', 'A', 'B', 'r', 'g', 'b'] as const) twin[key] = (twin[key] * twin.w + c[key] * c.w) / w
    twin.w = w
  }
  const total = merged.reduce((s, c) => s + c.w, 0)
  return merged
    .sort((a, b) => b.w - a.w)
    .map((c) => ({ r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b), share: c.w / total }))
}

const rgba = (c: PaletteColor): RGBA => ({ r: c.r, g: c.g, b: c.b, a: 1 })
export const paletteHex = (c: PaletteColor) => toHex(rgba(c))
export const paletteRgb = (c: PaletteColor) => formatRgb(rgba(c))
export const paletteHsl = (c: PaletteColor) => formatHsl(rgba(c))

export type ExportFormat = 'css' | 'scss' | 'json' | 'tailwind' | 'tailwind4'

/** Văn bản xuất bảng màu; `prefix` là tên biến, vd "palette" → --palette-1. */
export function exportPalette(colors: PaletteColor[], format: ExportFormat, prefix: string): string {
  const name = prefix.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'color'
  const list = colors.map((c, i) => ({ key: `${name}-${i + 1}`, n: i + 1, hex: paletteHex(c), c }))
  switch (format) {
    case 'css':
      return `:root {\n${list.map((x) => `  --${x.key}: ${x.hex};`).join('\n')}\n}\n`
    case 'scss':
      return `${list.map((x) => `$${x.key}: ${x.hex};`).join('\n')}\n`
    case 'tailwind4':
      return `@theme {\n${list.map((x) => `  --color-${x.key}: ${x.hex};`).join('\n')}\n}\n`
    case 'tailwind':
      return [
        '/** @type {import(\'tailwindcss\').Config} */',
        'module.exports = {',
        '  theme: {',
        '    extend: {',
        '      colors: {',
        `        ${/^[a-zA-Z_$][\w$]*$/.test(name) ? name : `'${name}'`}: {`,
        ...list.map((x) => `          ${x.n}: '${x.hex}',`),
        '        },',
        '      },',
        '    },',
        '  },',
        '}',
        '',
      ].join('\n')
    case 'json':
      return `${JSON.stringify(
        list.map((x) => ({
          name: x.key,
          hex: x.hex,
          rgb: [x.c.r, x.c.g, x.c.b],
          hsl: paletteHsl(x.c),
          percent: Number((x.c.share * 100).toFixed(2)),
        })),
        null,
        2,
      )}\n`
  }
}
