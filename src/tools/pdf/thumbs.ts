import { useEffect, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { LoadedPdf } from './lib.ts'
import { t } from '../../i18n/index.ts'

GlobalWorkerOptions.workerSrc = workerUrl

async function open(bytes: Uint8Array): Promise<{ doc: PDFDocumentProxy; close: () => void }> {
  // pdf.js chiếm quyền buffer được truyền vào → đưa bản sao
  const task = getDocument({ data: bytes.slice(), verbosity: 0 })
  return { doc: await task.promise, close: () => void task.destroy() }
}

async function renderPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  width: number,
  opts: { scale?: number; type?: 'image/jpeg' | 'image/png'; quality?: number } = {},
): Promise<Blob> {
  const page = await doc.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  let scale = opts.scale ?? width / base.width
  // Trình duyệt giới hạn kích thước canvas — trang khổ lớn ở DPI cao thì hạ tỉ lệ cho vừa
  const MAX_SIDE = 12_000
  scale = Math.min(scale, MAX_SIDE / Math.max(base.width, base.height))
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(viewport.width))
  canvas.height = Math.max(1, Math.round(viewport.height))
  try {
    await page.render({ canvas, viewport, background: '#ffffff' }).promise
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, opts.type ?? 'image/jpeg', opts.quality ?? 0.8))
    if (!blob) throw new Error(t('Không dựng được ảnh trang.'))
    return blob
  } finally {
    canvas.width = canvas.height = 0
    page.cleanup()
  }
}

/** Dựng một trang của PDF (dạng bytes) thành ảnh JPEG. */
export async function renderPdfPage(bytes: Uint8Array, pageNumber: number, width: number): Promise<Blob> {
  const { doc, close } = await open(bytes)
  try {
    return await renderPage(doc, pageNumber, width)
  } finally {
    close()
  }
}

export interface PageImageOptions {
  /** 1 = 72 DPI */
  scale: number
  type: 'image/jpeg' | 'image/png'
  /** 0..1, chỉ dùng cho JPEG */
  quality: number
}

/**
 * Dựng lần lượt các trang (số trang từ 1) thành ảnh; gọi `onPage` sau mỗi trang.
 * `isCancelled()` trả về true thì dừng sớm.
 */
export async function renderPdfPages(
  bytes: Uint8Array,
  pageNumbers: number[],
  opts: PageImageOptions,
  onPage: (pageNumber: number, blob: Blob) => void,
  isCancelled: () => boolean = () => false,
): Promise<void> {
  const { doc, close } = await open(bytes)
  try {
    for (const n of pageNumbers) {
      if (isCancelled()) return
      onPage(n, await renderPage(doc, n, 0, opts))
    }
  } finally {
    close()
  }
}

/** Ảnh thu nhỏ từng trang, dựng dần; phần tử undefined = chưa xong. Tự thu hồi URL khi đổi file. */
export function useThumbnails(pdf: LoadedPdf | null, width = 240): (string | undefined)[] {
  const [state, setState] = useState<{ pdf: LoadedPdf | null; urls: (string | undefined)[] }>({
    pdf: null,
    urls: [],
  })

  useEffect(() => {
    if (!pdf) return
    let cancelled = false
    const made: string[] = []
    void (async () => {
      const { doc, close } = await open(pdf.bytes)
      try {
        for (let i = 0; i < pdf.pageCount && !cancelled; i++) {
          let url: string | undefined
          try {
            url = URL.createObjectURL(await renderPage(doc, i + 1, width))
          } catch {
            continue // trang lỗi: để trống, vẫn chọn được theo số trang
          }
          if (cancelled) {
            URL.revokeObjectURL(url)
            break
          }
          made.push(url)
          setState((s) => {
            const urls = s.pdf === pdf ? s.urls.slice() : []
            urls[i] = url
            return { pdf, urls }
          })
        }
      } finally {
        close()
      }
    })().catch(() => {})
    return () => {
      cancelled = true
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [pdf, width])

  return pdf && state.pdf === pdf ? state.urls : []
}
