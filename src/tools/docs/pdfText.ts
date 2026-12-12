import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { t } from '../../i18n/index.ts'

GlobalWorkerOptions.workerSrc = workerUrl

export interface Run {
  text: string
  bold: boolean
  italic: boolean
}

export interface Block {
  kind: 'heading' | 'paragraph'
  /** 1–3, chỉ có với heading */
  level?: 1 | 2 | 3
  runs: Run[]
}

export interface PdfPage {
  number: number
  blocks: Block[]
}

export interface PdfText {
  pages: PdfPage[]
  title: string
  author: string
  /** Số trang không có lớp chữ (nhiều khả năng là ảnh scan) */
  emptyPages: number
  chars: number
}

interface Piece {
  text: string
  x: number
  y: number
  width: number
  size: number
  bold: boolean
  italic: boolean
}

interface Line {
  x0: number
  x1: number
  y: number
  size: number
  pieces: Piece[]
}

export class PdfPasswordError extends Error {
  constructor() {
    super(t('File PDF có mật khẩu — hãy gỡ mật khẩu trước.'))
  }
}

const BULLET = /^(•|●|◦|▪|[-–—*]|\d{1,3}[.)]|[a-zA-Z][.)])\s/

/** Bỏ các tiêu đề rác mà phần mềm xuất PDF hay tự điền. */
function cleanTitle(raw: unknown): string {
  const t = typeof raw === 'string' ? raw.trim() : ''
  return /^(about:blank|untitled|untitled document|document\d*)$/i.test(t) ? '' : t.replace(/^Microsoft Word - /i, '')
}

export const blockText = (b: Block) => b.runs.map((r) => r.text).join('')

function buildLines(pieces: Piece[]): Line[] {
  const sorted = [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: Line[] = []
  for (const p of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.y - p.y) <= Math.max(last.size, p.size) * 0.45) last.pieces.push(p)
    else lines.push({ x0: 0, x1: 0, y: p.y, size: p.size, pieces: [p] })
  }
  for (const line of lines) {
    line.pieces.sort((a, b) => a.x - b.x)
    line.x0 = line.pieces[0].x
    line.x1 = Math.max(...line.pieces.map((p) => p.x + p.width))
    // Cỡ chữ của dòng = cỡ chiếm nhiều ký tự nhất
    const bySize = new Map<number, number>()
    for (const p of line.pieces) {
      const k = Math.round(p.size * 2) / 2
      bySize.set(k, (bySize.get(k) ?? 0) + p.text.length)
    }
    line.size = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0][0]
  }
  return lines
}

function lineRuns(line: Line): Run[] {
  const runs: Run[] = []
  let prev: Piece | undefined
  for (const p of line.pieces) {
    let text = p.text
    if (prev) {
      const gap = p.x - (prev.x + prev.width)
      const lastRun = runs[runs.length - 1]
      if (gap > p.size * 0.18 && !/\s$/.test(lastRun.text) && !/^\s/.test(text)) text = ' ' + text
    }
    const lastRun = runs[runs.length - 1]
    if (lastRun && lastRun.bold === p.bold && lastRun.italic === p.italic) lastRun.text += text
    else runs.push({ text, bold: p.bold, italic: p.italic })
    prev = p
  }
  return runs
}

function appendRuns(target: Run[], extra: Run[]) {
  const last = target[target.length - 1]
  if (last && !/\s$/.test(last.text) && extra[0] && !/^\s/.test(extra[0].text)) last.text += ' '
  for (const r of extra) {
    const tail = target[target.length - 1]
    if (tail && tail.bold === r.bold && tail.italic === r.italic) tail.text += r.text
    else target.push({ ...r })
  }
}

function headingLevel(size: number, body: number): 1 | 2 | 3 | undefined {
  const ratio = size / body
  if (ratio >= 1.6) return 1
  if (ratio >= 1.3) return 2
  if (ratio >= 1.12) return 3
  return undefined
}

function buildBlocks(lines: Line[], body: number): Block[] {
  if (lines.length === 0) return []
  const right = Math.max(...lines.map((l) => l.x1))
  const left = Math.min(...lines.map((l) => l.x0))
  const width = Math.max(1, right - left)
  const blocks: Block[] = []
  let prev: Line | undefined
  let prevLevel: number | undefined

  for (const line of lines) {
    const runs = lineRuns(line)
    const text = runs.map((r) => r.text).join('').trim()
    if (!text) continue
    const level = text.length <= 200 ? headingLevel(line.size, body) : undefined
    const current = blocks[blocks.length - 1]

    let join = false
    if (prev && current) {
      const gap = prev.y - line.y
      const sameSize = Math.abs(prev.size - line.size) <= 0.6
      const closeEnough = gap > 0 && gap <= Math.max(prev.size, line.size) * 1.55
      const prevIsFull = prev.x1 >= left + width * 0.82
      const indented = line.x0 > prev.x0 + line.size * 0.8
      join =
        sameSize &&
        closeEnough &&
        level === prevLevel &&
        !BULLET.test(text) &&
        // heading nhiều dòng thì cứ nối; đoạn văn chỉ nối khi dòng trước chạy hết bề ngang
        (level !== undefined || (prevIsFull && !indented))
    }

    if (join && current) appendRuns(current.runs, runs)
    else blocks.push(level ? { kind: 'heading', level, runs } : { kind: 'paragraph', runs })
    prev = line
    prevLevel = level
  }

  for (const b of blocks) {
    b.runs = b.runs.filter((r) => r.text.length > 0)
    if (b.runs.length > 0) {
      b.runs[0].text = b.runs[0].text.trimStart()
      b.runs[b.runs.length - 1].text = b.runs[b.runs.length - 1].text.trimEnd()
    }
  }
  return blocks.filter((b) => blockText(b).length > 0)
}

/**
 * Đọc lớp chữ của PDF và dựng lại thành heading / đoạn văn.
 * Không OCR: trang scan (chỉ có ảnh) sẽ ra rỗng và được đếm trong `emptyPages`.
 */
export async function extractPdfText(
  file: File,
  onProgress?: (page: number, total: number) => void,
): Promise<PdfText> {
  // fontExtraProperties: để lấy được tên font gốc (đoán chữ đậm/nghiêng)
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), fontExtraProperties: true })
  let pdf
  try {
    pdf = await task.promise
  } catch (e) {
    await task.destroy().catch(() => {})
    if (e instanceof Error && e.name === 'PasswordException') throw new PdfPasswordError()
    throw new Error(t('Không đọc được file — file hỏng hoặc không phải PDF hợp lệ.'), { cause: e })
  }

  try {
    const meta = await pdf.getMetadata().catch(() => null)
    const info = (meta?.info ?? {}) as { Title?: unknown; Author?: unknown }
    const perPage: Line[][] = []
    const sizeWeight = new Map<number, number>()
    let chars = 0
    let emptyPages = 0

    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const content = await page.getTextContent()
      // Tên font thật (để đoán đậm/nghiêng) chỉ có sau khi pdf.js nạp font của trang
      const fontStyle = new Map<string, { bold: boolean; italic: boolean }>()
      const fontNames = new Set<string>()
      for (const it of content.items) if ('str' in it) fontNames.add(it.fontName)
      if (fontNames.size > 0) {
        await page.getOperatorList().catch(() => null)
        for (const name of fontNames) {
          let real = ''
          try {
            if (page.commonObjs.has(name)) {
              const font = page.commonObjs.get(name) as { name?: string } | null
              real = font?.name ?? ''
            }
          } catch {
            // font chưa nạp được — coi như chữ thường
          }
          real += ' ' + (content.styles[name]?.fontFamily ?? '')
          fontStyle.set(name, {
            bold: /bold|black|heavy|semibold|demi/i.test(real),
            italic: /italic|oblique/i.test(real),
          })
        }
      }

      const pieces: Piece[] = []
      for (const it of content.items) {
        if (!('str' in it) || it.str.length === 0) continue
        const [a, b, , , x, y] = it.transform as number[]
        const size = Math.hypot(a, b) || it.height || 10
        const style = fontStyle.get(it.fontName)
        pieces.push({
          text: it.str,
          x,
          y,
          width: it.width,
          size,
          bold: style?.bold ?? false,
          italic: style?.italic ?? false,
        })
      }
      const pageChars = pieces.reduce((s, p) => s + p.text.trim().length, 0)
      chars += pageChars
      if (pageChars === 0) emptyPages++
      const lines = buildLines(pieces.filter((p) => p.text.trim().length > 0 || p.width > 0))
      for (const l of lines) {
        const len = l.pieces.reduce((s, p) => s + p.text.length, 0)
        sizeWeight.set(l.size, (sizeWeight.get(l.size) ?? 0) + len)
      }
      perPage.push(lines)
      page.cleanup()
      onProgress?.(n, pdf.numPages)
    }

    const body = [...sizeWeight.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11
    return {
      pages: perPage.map((lines, i) => ({ number: i + 1, blocks: buildBlocks(lines, body) })),
      title: cleanTitle(info.Title),
      author: typeof info.Author === 'string' ? info.Author.trim() : '',
      emptyPages,
      chars,
    }
  } finally {
    await task.destroy().catch(() => {})
  }
}
