import type { PDFPageProxy } from 'pdfjs-dist'
import type { NormRect } from './geom.ts'

export interface SearchOptions {
  matchCase: boolean
  ignoreDiacritics: boolean
}

/** Chuẩn hoá từng ký tự, giữ bảng ánh xạ vị trí về chuỗi gốc. */
export function normalizeWithMap(s: string, o: SearchOptions): { text: string; map: number[] } {
  let text = ''
  const map: number[] = []
  let i = 0
  for (const ch of s) {
    let c = o.matchCase ? ch : ch.toLowerCase()
    if (o.ignoreDiacritics) c = c.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    for (const out of c) {
      text += out
      map.push(i)
    }
    i += ch.length
  }
  map.push(i)
  return { text, map }
}

/** Mọi vị trí [đầu, cuối) của `query` trong `s` (theo chỉ số của chuỗi gốc). */
export function findAll(s: string, query: string, o: SearchOptions): [number, number][] {
  const q = normalizeWithMap(query.trim(), o).text
  if (!q) return []
  const { text, map } = normalizeWithMap(s, o)
  const out: [number, number][] = []
  let from = 0
  for (;;) {
    const at = text.indexOf(q, from)
    if (at < 0) break
    out.push([map[at], map[at + q.length]])
    from = at + q.length
  }
  return out
}

/**
 * Vùng (chuẩn hoá theo trang hiển thị) của mọi chỗ khớp `query` trên trang. Vị trí trong một mục chữ được ước theo
 * tỉ lệ số ký tự, rồi nới rộng một chút cho chắc — người dùng xem lại và chỉnh được trước khi lưu.
 */
export async function findOnPage(page: PDFPageProxy, query: string, o: SearchOptions): Promise<NormRect[]> {
  const vp = page.getViewport({ scale: 1 })
  const content = await page.getTextContent()
  const rects: NormRect[] = []
  for (const item of content.items) {
    if (!('str' in item) || !item.str) continue
    const hits = findAll(item.str, query, o)
    if (hits.length === 0) continue
    const [a, b, c, d, e, f] = item.transform as number[]
    const scaleX = Math.hypot(a, b) || 1
    const scaleY = Math.hypot(c, d) || 1
    const dir = [a / scaleX, b / scaleX]
    const up = [c / scaleY, d / scaleY]
    const h = item.height || scaleY
    const len = item.str.length
    for (const [s0, s1] of hits) {
      const padX = h * 0.12
      const t0 = (item.width * s0) / len - padX
      const t1 = (item.width * s1) / len + padX
      const corners = [
        [t0, -0.28 * h],
        [t0, 1.0 * h],
        [t1, -0.28 * h],
        [t1, 1.0 * h],
      ].map(([along, across]) =>
        vp.convertToViewportPoint(e + dir[0] * along + up[0] * across, f + dir[1] * along + up[1] * across),
      )
      const xs = corners.map((p) => p[0])
      const ys = corners.map((p) => p[1])
      const x0 = Math.max(0, Math.min(...xs))
      const y0 = Math.max(0, Math.min(...ys))
      const x1 = Math.min(vp.width, Math.max(...xs))
      const y1 = Math.min(vp.height, Math.max(...ys))
      if (x1 <= x0 || y1 <= y0) continue
      rects.push({ x: x0 / vp.width, y: y0 / vp.height, w: (x1 - x0) / vp.width, h: (y1 - y0) / vp.height })
    }
  }
  return rects
}

/** Hai khung gần như trùng nhau (tìm cùng một từ hai lần) */
export function sameRect(p: NormRect, q: NormRect): boolean {
  const eps = 0.002
  return Math.abs(p.x - q.x) < eps && Math.abs(p.y - q.y) < eps && Math.abs(p.w - q.w) < eps && Math.abs(p.h - q.h) < eps
}
