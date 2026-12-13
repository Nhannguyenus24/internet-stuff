import { t } from '../../i18n/index.ts'

export interface PhotoPreset {
  id: string
  label: string
  hint: string
  /** Kích thước ảnh, mm */
  w: number
  h: number
  /** Chiều cao đầu (đỉnh đầu → cằm) so với chiều cao ảnh: tối thiểu / tối đa */
  head: [number, number]
  /** Khoảng từ mép trên tới đỉnh đầu, so với chiều cao ảnh */
  top: number
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  { id: '2x3', label: '2×3 cm', hint: t('Thẻ học sinh, thẻ dự thi'), w: 20, h: 30, head: [0.58, 0.68], top: 0.1 },
  { id: '3x4', label: '3×4 cm', hint: t('Hồ sơ, sơ yếu lý lịch, bằng cấp'), w: 30, h: 40, head: [0.6, 0.7], top: 0.1 },
  { id: '4x6', label: '4×6 cm', hint: t('Hộ chiếu Việt Nam, CCCD, bằng lái'), w: 40, h: 60, head: [0.55, 0.65], top: 0.1 },
  { id: '35x45', label: '3.5×4.5 cm', hint: t('Hộ chiếu, visa Schengen / Anh / Úc (chuẩn ICAO)'), w: 35, h: 45, head: [0.71, 0.8], top: 0.08 },
  { id: 'us', label: '5×5 cm (2×2 in)', hint: t('Visa / hộ chiếu Mỹ'), w: 50.8, h: 50.8, head: [0.5, 0.69], top: 0.12 },
]

export interface Paper {
  id: string
  label: string
  w: number
  h: number
}

export const PAPERS: Paper[] = [
  { id: '4r', label: t('10×15 cm (4R)'), w: 101.6, h: 152.4 },
  { id: 'a4', label: 'A4', w: 210, h: 297 },
]

export const mmToPx = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi)

/** Vị trí ảnh trong khung: phóng so với "vừa khít khung", dịch theo tỉ lệ khung, xoay theo độ. */
export interface View {
  zoom: number
  panX: number
  panY: number
  rotate: number
}

export const DEFAULT_VIEW: View = { zoom: 1, panX: 0, panY: 0, rotate: 0 }

/** Tỉ lệ ảnh gốc → khung sao cho ảnh phủ kín khung khi zoom = 1. */
export const coverScale = (srcW: number, srcH: number, outW: number, outH: number) => Math.max(outW / srcW, outH / srcH)

/** Vẽ ảnh thẻ: nền màu, rồi ảnh (đã tách nền hoặc gốc) theo `view`. */
export function drawPhoto(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource & { width: number; height: number },
  outW: number,
  outH: number,
  view: View,
  background: string | null,
) {
  ctx.save()
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, outW, outH)
  } else {
    ctx.clearRect(0, 0, outW, outH)
  }
  const s = coverScale(src.width, src.height, outW, outH) * view.zoom
  ctx.translate(outW / 2 + view.panX * outW, outH / 2 + view.panY * outH)
  ctx.rotate((view.rotate * Math.PI) / 180)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, (-src.width * s) / 2, (-src.height * s) / 2, src.width * s, src.height * s)
  ctx.restore()
}

/** Khung căn mặt: hình bầu dục đầu, vạch mắt, trục giữa — chỉ vẽ ở bản xem trước. */
export function drawGuide(ctx: CanvasRenderingContext2D, w: number, h: number, preset: PhotoPreset) {
  const headMid = ((preset.head[0] + preset.head[1]) / 2) * h
  const top = preset.top * h
  const cx = w / 2
  const rx = headMid * 0.39
  const ry = headMid / 2
  ctx.save()
  ctx.lineWidth = Math.max(1, w / 220)
  ctx.setLineDash([w / 40, w / 60])
  // Vùng cho phép của đỉnh đầu và cằm (theo chiều cao đầu tối thiểu / tối đa)
  ctx.fillStyle = 'rgba(255, 196, 0, 0.18)'
  const chinMin = top + preset.head[0] * h
  const chinMax = top + preset.head[1] * h
  ctx.fillRect(0, chinMin, w, chinMax - chinMin)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 3
  ctx.beginPath()
  ctx.ellipse(cx, top + ry, rx, ry, 0, 0, Math.PI * 2)
  ctx.stroke()
  // Đỉnh đầu
  ctx.beginPath()
  ctx.moveTo(cx - rx * 1.3, top)
  ctx.lineTo(cx + rx * 1.3, top)
  ctx.stroke()
  // Vạch mắt (~ giữa đầu)
  ctx.strokeStyle = 'rgba(0, 200, 255, 0.95)'
  const eye = top + headMid * 0.47
  ctx.beginPath()
  ctx.moveTo(cx - rx * 1.25, eye)
  ctx.lineTo(cx + rx * 1.25, eye)
  ctx.stroke()
  // Trục giữa
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.beginPath()
  ctx.moveTo(cx, 0)
  ctx.lineTo(cx, h)
  ctx.stroke()
  ctx.restore()
}

export interface HeadBox {
  /** Toạ độ trên ảnh gốc (px) */
  crown: number
  centerX: number
  height: number
}

/**
 * Đoán vị trí đầu từ mặt nạ trong suốt của ảnh đã tách nền:
 * đỉnh đầu = hàng đầu tiên có người; bề ngang đầu = rộng nhất trước khi tới vai; đầu cao ≈ 1.35 × bề ngang.
 */
export function findHead(alpha: Uint8ClampedArray, w: number, h: number): HeadBox | null {
  const rows: { left: number; right: number; count: number; sumX: number }[] = []
  for (let y = 0; y < h; y++) {
    let left = -1
    let right = -1
    let count = 0
    let sumX = 0
    for (let x = 0; x < w; x++) {
      if (alpha[(y * w + x) * 4 + 3] > 128) {
        if (left < 0) left = x
        right = x
        count++
        sumX += x
      }
    }
    rows.push({ left, right, count, sumX })
  }
  const minRun = Math.max(2, w * 0.02)
  const crown = rows.findIndex((r) => r.count >= minRun)
  if (crown < 0) return null
  let headW = 0
  let sumX = 0
  let n = 0
  let narrowest = Infinity
  for (let y = crown; y < h; y++) {
    const r = rows[y]
    const width = r.count
    // Qua cổ (hẹp lại) rồi tới vai (rộng ra hẳn) thì dừng
    if (y - crown > headW * 0.8 && headW > 0) {
      narrowest = Math.min(narrowest, width)
      if (width > Math.max(headW * 1.25, narrowest * 1.4)) break
    }
    if (y - crown > h * 0.6) break
    if (width > headW) headW = width
    if (y - crown < headW * 1.1) {
      sumX += r.sumX
      n += r.count
    }
  }
  if (headW < minRun || n === 0) return null
  return { crown, centerX: sumX / n, height: Math.min(h - crown, headW * 1.35) }
}

/** View đặt đầu vào đúng khung của mẫu ảnh (head: toạ độ trên ảnh nguồn kích thước srcW×srcH). */
export function viewForHead(head: HeadBox, srcW: number, srcH: number, preset: PhotoPreset): View {
  const outW = preset.w
  const outH = preset.h
  const targetHead = ((preset.head[0] + preset.head[1]) / 2) * outH
  const s = targetHead / head.height
  const s0 = coverScale(srcW, srcH, outW, outH)
  const cx = outW / 2 - (head.centerX - srcW / 2) * s
  const cy = preset.top * outH - (head.crown - srcH / 2) * s
  return {
    zoom: Math.min(8, Math.max(0.2, s / s0)),
    panX: (cx - outW / 2) / outW,
    panY: (cy - outH / 2) / outH,
    rotate: 0,
  }
}

export interface SheetLayout {
  /** Kích thước giấy theo hướng đã chọn (mm) */
  pageW: number
  pageH: number
  cols: number
  rows: number
  /** Góc trên-trái của từng ảnh (mm) */
  slots: { x: number; y: number }[]
}

const MARGIN = 3
const GAP = 2

/** Xếp tối đa bao nhiêu ảnh lên giấy (thử cả giấy dọc lẫn ngang), lấy `copies` ảnh đầu. */
export function layoutSheet(paper: Paper, photoW: number, photoH: number, copies: number): SheetLayout {
  const fit = (pw: number, ph: number) => {
    const cols = Math.max(0, Math.floor((pw - 2 * MARGIN + GAP) / (photoW + GAP)))
    const rows = Math.max(0, Math.floor((ph - 2 * MARGIN + GAP) / (photoH + GAP)))
    return { pw, ph, cols, rows }
  }
  const a = fit(paper.w, paper.h)
  const b = fit(paper.h, paper.w)
  const best = b.cols * b.rows > a.cols * a.rows ? b : a
  const max = best.cols * best.rows
  const n = Math.max(0, Math.min(copies, max))
  // Căn giữa cả khối ảnh trên giấy
  const usedRows = best.cols > 0 ? Math.ceil(n / best.cols) : 0
  const usedCols = Math.min(best.cols, n)
  const blockW = usedCols * photoW + Math.max(0, usedCols - 1) * GAP
  const blockH = usedRows * photoH + Math.max(0, usedRows - 1) * GAP
  const x0 = (best.pw - blockW) / 2
  // Giấy nhỏ: căn giữa; giấy lớn ít ảnh: dồn lên trên cho đỡ phí giấy
  const y0 = Math.min((best.ph - blockH) / 2, 10)
  const slots = Array.from({ length: n }, (_, i) => ({
    x: x0 + (i % best.cols) * (photoW + GAP),
    y: y0 + Math.floor(i / best.cols) * (photoH + GAP),
  }))
  return { pageW: best.pw, pageH: best.ph, cols: best.cols, rows: best.rows, slots }
}

export const sheetCapacity = (paper: Paper, photoW: number, photoH: number) => {
  const l = layoutSheet(paper, photoW, photoH, Number.MAX_SAFE_INTEGER)
  return l.cols * l.rows
}

/** Vẽ tờ in: nền trắng, đường cắt mảnh, rồi các ảnh. */
export function drawSheet(
  ctx: CanvasRenderingContext2D,
  layout: SheetLayout,
  photo: CanvasImageSource,
  photoW: number,
  photoH: number,
  dpi: number,
) {
  const px = (mm: number) => (mm / 25.4) * dpi
  const W = Math.round(px(layout.pageW))
  const H = Math.round(px(layout.pageH))
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  // Đường cắt: kéo dài từng mép ảnh ra hết tờ giấy, nét đứt xám nhạt (ảnh đè lên sau nên chỉ thấy ở khe hở)
  ctx.strokeStyle = '#b0b0b0'
  ctx.lineWidth = Math.max(1, px(0.15))
  ctx.setLineDash([px(1.5), px(1)])
  const xs = new Set<number>()
  const ys = new Set<number>()
  for (const s of layout.slots) {
    xs.add(Math.round(px(s.x)))
    xs.add(Math.round(px(s.x + photoW)))
    ys.add(Math.round(px(s.y)))
    ys.add(Math.round(px(s.y + photoH)))
  }
  ctx.beginPath()
  xs.forEach((x) => {
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, H)
  })
  ys.forEach((y) => {
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(W, y + 0.5)
  })
  ctx.stroke()
  ctx.setLineDash([])
  for (const s of layout.slots) {
    const x = Math.round(px(s.x))
    const y = Math.round(px(s.y))
    ctx.drawImage(photo, x, y, Math.round(px(s.x + photoW)) - x, Math.round(px(s.y + photoH)) - y)
  }
}
