/** Bố cục ghép ảnh và hàm vẽ. Kích thước (khoảng cách, bo góc) tính theo pixel của ảnh xuất. */

/** [x, y, w, h] theo tỉ lệ 0–1 của vùng bên trong */
type Cell = [number, number, number, number]

export interface LayoutDef {
  id: string
  /** null = bố cục dải: số ô bằng số ảnh, rộng/cao theo tỉ lệ ảnh */
  cells: Cell[] | null
  strip?: 'h' | 'v'
}

const grid = (cols: number, rows: number): Cell[] =>
  Array.from({ length: cols * rows }, (_, i) => [(i % cols) / cols, Math.floor(i / cols) / rows, 1 / cols, 1 / rows])

export const LAYOUTS: LayoutDef[] = [
  { id: 'g2h', cells: grid(2, 1) },
  { id: 'g2v', cells: grid(1, 2) },
  { id: 'g3h', cells: grid(3, 1) },
  { id: 'g3v', cells: grid(1, 3) },
  { id: 'g4', cells: grid(2, 2) },
  { id: 'g6', cells: grid(3, 2) },
  { id: 'g9', cells: grid(3, 3) },
  { id: '1l2r', cells: [[0, 0, 0.6, 1], [0.6, 0, 0.4, 0.5], [0.6, 0.5, 0.4, 0.5]] },
  { id: '1t2b', cells: [[0, 0, 1, 0.6], [0, 0.6, 0.5, 0.4], [0.5, 0.6, 0.5, 0.4]] },
  { id: '1l3r', cells: [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, 1 / 3], [2 / 3, 1 / 3, 1 / 3, 1 / 3], [2 / 3, 2 / 3, 1 / 3, 1 / 3]] },
  { id: '1t3b', cells: [[0, 0, 1, 2 / 3], [0, 2 / 3, 1 / 3, 1 / 3], [1 / 3, 2 / 3, 1 / 3, 1 / 3], [2 / 3, 2 / 3, 1 / 3, 1 / 3]] },
  {
    id: 'mosaic5',
    cells: [[0, 0, 0.25, 0.5], [0, 0.5, 0.25, 0.5], [0.25, 0, 0.5, 1], [0.75, 0, 0.25, 0.5], [0.75, 0.5, 0.25, 0.5]],
  },
  { id: 'strip-h', cells: null, strip: 'h' },
  { id: 'strip-v', cells: null, strip: 'v' },
]

/** Bố cục gợi ý theo số ảnh */
export function suggestLayout(count: number): string {
  if (count <= 2) return 'g2h'
  if (count === 3) return '1l2r'
  if (count === 4) return 'g4'
  if (count === 5) return 'mosaic5'
  if (count === 6) return 'g6'
  if (count <= 9) return 'g9'
  return 'strip-h'
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Geometry {
  W: number
  H: number
  rects: Rect[]
}

export interface GeometryInput {
  layout: LayoutDef
  /** Tỉ lệ rộng/cao của từng ảnh (dùng cho bố cục dải) */
  aspects: number[]
  /** Cạnh dài của ảnh xuất (px) */
  longSide: number
  /** Tỉ lệ khung rộng/cao; null = tự theo ảnh (chỉ bố cục dải) */
  ratio: number | null
  gap: number
  outer: boolean
}

export function computeGeometry({ layout, aspects, longSide: L, ratio, gap, outer }: GeometryInput): Geometry {
  const o = outer ? gap : 0
  if (layout.cells) {
    const r = ratio ?? 1
    const W = Math.round(r >= 1 ? L : L * r)
    const H = Math.round(r >= 1 ? L / r : L)
    return { W, H, rects: fracRects(layout.cells, W, H, gap, o) }
  }

  const n = Math.max(1, aspects.length)
  const as = aspects.length ? aspects : [1]
  const horizontal = layout.strip === 'h'
  if (ratio !== null) {
    // Khung cố định: chia đều theo tỉ lệ ảnh
    const W = Math.round(ratio >= 1 ? L : L * ratio)
    const H = Math.round(ratio >= 1 ? L / ratio : L)
    const sum = as.reduce((a, b) => a + (horizontal ? b : 1 / b), 0)
    let acc = 0
    const cells: Cell[] = as.map((a) => {
      const f = (horizontal ? a : 1 / a) / sum
      const c: Cell = horizontal ? [acc, 0, f, 1] : [0, acc, 1, f]
      acc += f
      return c
    })
    return { W, H, rects: fracRects(cells, W, H, gap, o) }
  }

  // Tự theo ảnh: mọi ảnh cao bằng nhau (dải ngang) hoặc rộng bằng nhau (dải dọc), không bị cắt
  const sum = as.reduce((a, b) => a + (horizontal ? b : 1 / b), 0)
  const fixed = 2 * o + (n - 1) * gap
  // Dải ngang: W = fixed + sum·c, H = 2o + c (c = chiều cao ô); chọn c để cạnh dài = L
  let c = (L - fixed) / sum
  if (2 * o + c > L) c = L - 2 * o
  c = Math.max(8, c)
  const along = Math.round(fixed + sum * c)
  const across = Math.round(2 * o + c)
  const rects: Rect[] = []
  let pos = o
  for (const a of as) {
    const len = c * (horizontal ? a : 1 / a)
    rects.push(horizontal ? { x: pos, y: o, w: len, h: c } : { x: o, y: pos, w: c, h: len })
    pos += len + gap
  }
  return horizontal ? { W: along, H: across, rects } : { W: across, H: along, rects }
}

function fracRects(cells: Cell[], W: number, H: number, gap: number, o: number): Rect[] {
  const iw = W - 2 * o + gap
  const ih = H - 2 * o + gap
  return cells.map(([x, y, w, h]) => ({
    x: o + x * iw,
    y: o + y * ih,
    w: Math.max(1, w * iw - gap),
    h: Math.max(1, h * ih - gap),
  }))
}

export interface CellImage {
  img: CanvasImageSource
  width: number
  height: number
  /** ≥ 1 */
  zoom: number
  /** 0–1, 0.5 = giữa */
  panX: number
  panY: number
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

/** Vị trí vẽ ảnh phủ kín ô (cover) theo zoom + pan. */
export function coverPlacement(cell: Rect, im: Pick<CellImage, 'width' | 'height' | 'zoom' | 'panX' | 'panY'>) {
  const s = Math.max(cell.w / im.width, cell.h / im.height) * im.zoom
  const dw = im.width * s
  const dh = im.height * s
  return { dx: cell.x - (dw - cell.w) * im.panX, dy: cell.y - (dh - cell.h) * im.panY, dw, dh }
}

export interface DrawOptions {
  /** Hệ số thu nhỏ (khung xem trước); 1 = ảnh xuất */
  scale: number
  background: string | null
  radius: number
  /** Ô trống tô màu nhạt (chỉ khi xem trước) */
  placeholder?: string
  highlight?: number | null
}

export function drawCollage(ctx: CanvasRenderingContext2D, g: Geometry, images: (CellImage | undefined)[], o: DrawOptions) {
  const k = o.scale
  ctx.save()
  ctx.scale(k, k)
  ctx.clearRect(0, 0, g.W, g.H)
  if (o.background) {
    ctx.fillStyle = o.background
    ctx.fillRect(0, 0, g.W, g.H)
  }
  ctx.imageSmoothingQuality = 'high'
  g.rects.forEach((r, i) => {
    const im = images[i]
    ctx.save()
    roundRectPath(ctx, r.x, r.y, r.w, r.h, o.radius)
    if (im) {
      ctx.clip()
      const p = coverPlacement(r, im)
      ctx.drawImage(im.img, p.dx, p.dy, p.dw, p.dh)
    } else if (o.placeholder) {
      ctx.fillStyle = o.placeholder
      ctx.fill()
    }
    ctx.restore()
    if (o.highlight === i) {
      ctx.save()
      roundRectPath(ctx, r.x, r.y, r.w, r.h, o.radius)
      ctx.lineWidth = 3 / k
      ctx.strokeStyle = '#1976d2'
      ctx.stroke()
      ctx.restore()
    }
  })
  ctx.restore()
}
