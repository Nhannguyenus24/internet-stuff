import { useEffect, useState } from 'react'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { LoadedPdf } from '../pdf/lib.ts'

GlobalWorkerOptions.workerSrc = workerUrl

export interface PageInfo {
  /** Kích thước trang khi hiển thị (đã xoay), pt */
  width: number
  height: number
  /** URL ảnh trang; undefined = đang dựng */
  url?: string
}

/** Kích thước và ảnh từng trang, dựng dần bằng pdf.js. */
export function usePages(pdf: LoadedPdf | null, renderWidth = 1100): PageInfo[] {
  const [state, setState] = useState<{ pdf: LoadedPdf | null; pages: PageInfo[] }>({ pdf: null, pages: [] })
  useEffect(() => {
    if (!pdf) return
    let cancelled = false
    const made: string[] = []
    const task = getDocument({ data: pdf.bytes.slice(), verbosity: 0 })
    void (async () => {
      const doc = await task.promise
      const sizes: PageInfo[] = []
      for (let i = 1; i <= doc.numPages; i++) {
        const vp = (await doc.getPage(i)).getViewport({ scale: 1 })
        sizes.push({ width: vp.width, height: vp.height })
      }
      if (cancelled) return
      setState({ pdf, pages: sizes })
      for (let i = 1; i <= doc.numPages && !cancelled; i++) {
        const page = await doc.getPage(i)
        const base = page.getViewport({ scale: 1 })
        const scale = Math.min(renderWidth / base.width, 4000 / Math.max(base.width, base.height))
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(viewport.width))
        canvas.height = Math.max(1, Math.round(viewport.height))
        try {
          await page.render({ canvas, viewport, background: '#ffffff' }).promise
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
          if (!blob || cancelled) continue
          const url = URL.createObjectURL(blob)
          made.push(url)
          setState((s) => {
            if (s.pdf !== pdf) return s
            const pages = s.pages.slice()
            pages[i - 1] = { ...pages[i - 1], url }
            return { pdf, pages }
          })
        } catch {
          // trang lỗi: để khung trắng, vẫn đặt đối tượng được
        } finally {
          canvas.width = canvas.height = 0
          page.cleanup()
        }
      }
    })().catch(() => {})
    return () => {
      cancelled = true
      void task.destroy()
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [pdf, renderWidth])
  return pdf && state.pdf === pdf ? state.pages : []
}

