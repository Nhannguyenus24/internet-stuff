import { stripTags, type Cue } from './subtitles.ts'

/**
 * Gắn cứng phụ đề: vẽ chữ bằng canvas của trình duyệt (dùng phông có sẵn trên máy, hiển thị đúng tiếng Việt),
 * xuất mỗi câu thành một ảnh PNG trong suốt, rồi cho ffmpeg đọc chuỗi ảnh qua concat demuxer
 * (mỗi ảnh kéo dài đúng thời lượng câu) và phủ lên video bằng MỘT bộ lọc overlay.
 *
 * Vì sao không dùng bộ lọc subtitles/libass có sẵn trong @ffmpeg/core: bản đó không có fontconfig và không kèm phông nào,
 * libass chỉ tìm được phông nếu ta tự nạp file phông — thêm vài MB tải xuống và người dùng không chọn được phông.
 */

export type SubPosition = 'bottom' | 'middle' | 'top'

export interface SubStyle {
  /** Giá trị CSS font-family */
  font: string
  /** Cỡ chữ theo % cạnh ngắn của video */
  sizePct: number
  color: string
  outlineColor: string
  /** Độ dày viền theo % cỡ chữ */
  outlinePct: number
  bold: boolean
  /** Nền mờ sau chữ */
  box: boolean
  position: SubPosition
  /** Khoảng cách tới mép theo % chiều cao video */
  marginPct: number
}

export const DEFAULT_STYLE: SubStyle = {
  font: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
  sizePct: 5.5,
  color: '#ffffff',
  outlineColor: '#000000',
  outlinePct: 9,
  bold: true,
  box: false,
  position: 'bottom',
  marginPct: 6,
}

/** Một quãng thời gian trên dòng thời gian: chữ hiển thị (rỗng = không có phụ đề) */
export interface Segment {
  start: number
  end: number
  text: string
}

/**
 * Chia dòng thời gian thành các quãng liền nhau, mỗi quãng có đúng một nội dung hiển thị.
 * Câu chồng lên nhau được xếp chồng (câu bắt đầu trước nằm trên).
 */
export function timeline(cues: Cue[]): Segment[] {
  const valid = cues.filter((c) => c.end > c.start && stripTags(c.text).trim() !== '')
  const points = [...new Set(valid.flatMap((c) => [c.start, c.end]))].sort((a, b) => a - b)
  const segs: Segment[] = []
  let cursor = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const active = valid
      .filter((c) => c.start <= a && c.end >= b)
      .sort((x, y) => x.start - y.start)
    const text = active.map((c) => c.text).join('\n')
    if (a > cursor) segs.push({ start: cursor, end: a, text: '' })
    const last = segs[segs.length - 1]
    if (last && last.text === text && last.end === a) last.end = b
    else segs.push({ start: a, end: b, text })
    cursor = b
  }
  return segs.filter((s) => s.end > s.start)
}

/** Danh sách concat cho ffmpeg: mỗi quãng là một ảnh; quãng trống dùng ảnh trong suốt. */
export function concatList(segs: Segment[], fileOf: (text: string) => string, blank: string): string {
  const lines = ['ffconcat version 1.0']
  for (const s of segs) {
    lines.push(`file '${s.text ? fileOf(s.text) : blank}'`, `duration ${((s.end - s.start) / 1000).toFixed(3)}`)
  }
  // Phần còn lại tới hết video; mục cuối phải lặp lại một lần (thời lượng của mục cuối bị bỏ qua)
  lines.push(`file '${blank}'`, 'duration 86400', `file '${blank}'`)
  return `${lines.join('\n')}\n`
}

/* ---------- Vẽ ---------- */

interface Line {
  text: string
  italic: boolean
}

function fontPx(style: SubStyle, w: number, h: number) {
  return Math.max(8, Math.round((Math.min(w, h) * style.sizePct) / 100))
}

function fontCss(style: SubStyle, px: number, italic: boolean) {
  return `${italic ? 'italic ' : ''}${style.bold ? 'bold ' : ''}${px}px ${style.font}`
}

/** Tách chữ thành các dòng vừa `maxWidth`, giữ xuống dòng có sẵn. */
function layout(g: CanvasRenderingContext2D, text: string, style: SubStyle, px: number, maxWidth: number): Line[] {
  const italicAll = /^\s*<i>/i.test(text)
  const out: Line[] = []
  for (const raw of stripTags(text).split('\n')) {
    const words = raw.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) continue
    const italic = italicAll
    g.font = fontCss(style, px, italic)
    let cur = ''
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w
      if (cur && g.measureText(next).width > maxWidth) {
        out.push({ text: cur, italic })
        cur = w
      } else cur = next
    }
    if (cur) out.push({ text: cur, italic })
  }
  return out
}

export interface BandMetrics {
  px: number
  lineHeight: number
  pad: number
}

export function metrics(style: SubStyle, w: number, h: number): BandMetrics {
  const px = fontPx(style, w, h)
  const outline = (px * style.outlinePct) / 100
  return { px, lineHeight: Math.round(px * 1.28), pad: Math.ceil(outline + (style.box ? px * 0.3 : 0) + 2) }
}

/** Chiều cao cần cho một đoạn chữ (px). */
export function measureHeight(g: CanvasRenderingContext2D, text: string, style: SubStyle, w: number, h: number): number {
  const m = metrics(style, w, h)
  const lines = layout(g, text, style, m.px, w * 0.9)
  return lines.length * m.lineHeight + m.pad * 2
}

/**
 * Vẽ một đoạn chữ lên canvas rộng `w` (bằng video), cao `bandH`.
 * Chữ bám đáy dải khi ở dưới, bám đỉnh khi ở trên, giữa khi ở giữa — để các dòng luôn sát mép như phụ đề thật.
 */
export function drawBand(canvas: HTMLCanvasElement, text: string, style: SubStyle, w: number, h: number, bandH: number) {
  canvas.width = w
  canvas.height = bandH
  const g = canvas.getContext('2d')!
  g.clearRect(0, 0, w, bandH)
  if (!text) return
  const m = metrics(style, w, h)
  const lines = layout(g, text, style, m.px, w * 0.9)
  const blockH = lines.length * m.lineHeight
  const top = style.position === 'bottom' ? bandH - m.pad - blockH : style.position === 'top' ? m.pad : (bandH - blockH) / 2
  const outline = (m.px * style.outlinePct) / 100
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.miterLimit = 2
  lines.forEach((line, i) => {
    g.font = fontCss(style, m.px, line.italic)
    const y = top + i * m.lineHeight + m.lineHeight / 2
    if (style.box) {
      const tw = g.measureText(line.text).width
      const padX = m.px * 0.35
      g.fillStyle = 'rgba(0, 0, 0, 0.6)'
      g.fillRect(w / 2 - tw / 2 - padX, y - m.lineHeight / 2, tw + padX * 2, m.lineHeight)
    }
    if (outline > 0) {
      g.strokeStyle = style.outlineColor
      g.lineWidth = outline * 2
      g.strokeText(line.text, w / 2, y)
    }
    g.fillStyle = style.color
    g.fillText(line.text, w / 2, y)
  })
}

/** Vị trí y của dải phụ đề trên khung hình. */
export function bandTop(style: SubStyle, h: number, bandH: number): number {
  const margin = Math.round((h * style.marginPct) / 100)
  const y = style.position === 'bottom' ? h - margin - bandH : style.position === 'top' ? margin : Math.round((h - bandH) / 2)
  return Math.max(0, Math.min(h - bandH, y))
}

export function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? b.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject) : reject(new Error('toBlob'))), 'image/png'),
  )
}
