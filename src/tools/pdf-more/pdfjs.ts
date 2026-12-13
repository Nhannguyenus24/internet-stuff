import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { t } from '../../i18n/index.ts'

GlobalWorkerOptions.workerSrc = workerUrl

/** Trình duyệt giới hạn kích thước canvas — trang khổ lớn ở DPI cao thì hạ tỉ lệ cho vừa. */
const MAX_SIDE = 8000

export interface OpenedPdf {
  doc: PDFDocumentProxy
  close: () => void
}

/** Mở PDF bằng pdf.js (đưa bản sao vì pdf.js chiếm quyền buffer). */
export async function openPdfjs(bytes: Uint8Array): Promise<OpenedPdf> {
  const task = getDocument({ data: bytes.slice(), verbosity: 0 })
  return { doc: await task.promise, close: () => void task.destroy() }
}

/** Dựng trang lên canvas mới; `scale` 1 = 72 DPI. Người gọi tự giải phóng canvas (width = 0). */
export async function renderToCanvas(page: PDFPageProxy, scale: number): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1 })
  const s = Math.min(scale, MAX_SIDE / Math.max(base.width, base.height))
  const viewport = page.getViewport({ scale: s })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(viewport.width))
  canvas.height = Math.max(1, Math.round(viewport.height))
  await page.render({ canvas, viewport, background: '#ffffff' }).promise
  return canvas
}

export async function canvasBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.9): Promise<Blob> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality))
  if (!blob) throw new Error(t('Không dựng được ảnh trang.'))
  return blob
}

/** Chữ của một trang, giữ ngắt dòng theo pdf.js (hasEOL). */
export async function pageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent()
  let out = ''
  for (const item of content.items) {
    if (!('str' in item)) continue
    out += item.str
    if (item.hasEOL) out += '\n'
  }
  return out
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
