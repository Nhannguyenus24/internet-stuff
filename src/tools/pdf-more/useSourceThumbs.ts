import { useEffect, useRef, useState } from 'react'
import { canvasBlob, openPdfjs, renderToCanvas } from './pdfjs.ts'

export interface ThumbSource {
  id: number
  bytes: Uint8Array
  pageCount: number
}

/**
 * Ảnh thu nhỏ cho nhiều file PDF (danh sách chỉ thêm vào, hoặc xoá hết). Trả về `thumbs[sourceId][pageIndex]`;
 * undefined = đang dựng. URL được thu hồi khi file bị bỏ hoặc khi rời trang.
 */
export function useSourceThumbs(sources: ThumbSource[], width = 220): Record<number, (string | undefined)[]> {
  const [thumbs, setThumbs] = useState<Record<number, (string | undefined)[]>>({})
  const jobs = useRef(new Map<number, { cancel: () => void; urls: string[] }>())

  useEffect(() => {
    const live = new Set(sources.map((s) => s.id))
    // Bỏ file không còn dùng
    for (const [id, job] of jobs.current) {
      if (live.has(id)) continue
      job.cancel()
      job.urls.forEach((u) => URL.revokeObjectURL(u))
      jobs.current.delete(id)
    }
    for (const src of sources) {
      if (jobs.current.has(src.id)) continue
      let cancelled = false
      const job = { cancel: () => (cancelled = true), urls: [] as string[] }
      jobs.current.set(src.id, job)
      void (async () => {
        const { doc, close } = await openPdfjs(src.bytes)
        try {
          for (let i = 0; i < src.pageCount && !cancelled; i++) {
            const page = await doc.getPage(i + 1)
            let canvas: HTMLCanvasElement | undefined
            try {
              canvas = await renderToCanvas(page, width / page.getViewport({ scale: 1 }).width)
              const url = URL.createObjectURL(await canvasBlob(canvas, 'image/jpeg', 0.8))
              if (cancelled) {
                URL.revokeObjectURL(url)
                break
              }
              job.urls.push(url)
              setThumbs((s) => {
                const list = (s[src.id] ?? []).slice()
                list[i] = url
                return { ...s, [src.id]: list }
              })
            } catch {
              // trang lỗi: để trống
            } finally {
              if (canvas) canvas.width = canvas.height = 0
              page.cleanup()
            }
          }
        } finally {
          close()
        }
      })().catch(() => {})
    }
  }, [sources, width])

  useEffect(() => {
    const map = jobs.current
    return () => {
      for (const job of map.values()) {
        job.cancel()
        job.urls.forEach((u) => URL.revokeObjectURL(u))
      }
      map.clear()
    }
  }, [])

  return thumbs
}
