import { PDFDocument } from 'pdf-lib'
import { t } from '../../i18n/index.ts'

export interface LoadedPdf {
  file: File
  bytes: Uint8Array
  pageCount: number
}

export const isPdfFile = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

function friendly(e: unknown): Error {
  const msg = e instanceof Error ? e.message : String(e)
  if (/encrypt/i.test(msg)) {
    return new Error(t('File PDF có mật khẩu bảo vệ — hãy gỡ mật khẩu trước rồi thử lại.'))
  }
  return new Error(t('File bị hỏng hoặc không phải PDF hợp lệ.'))
}

/** Mở PDF bằng pdf-lib, báo lỗi dễ hiểu nếu file có mật khẩu hoặc hỏng. */
export async function openPdf(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes)
    doc.getPageCount() // file hỏng nặng có thể chỉ lỗi ở bước này
    return doc
  } catch (e) {
    throw friendly(e)
  }
}

export async function readPdf(file: File): Promise<LoadedPdf> {
  if (!isPdfFile(file)) throw new Error(t('Đây không phải file PDF.'))
  const bytes = new Uint8Array(await file.arrayBuffer())
  const doc = await openPdf(bytes)
  const pageCount = doc.getPageCount()
  if (pageCount === 0) throw new Error(t('PDF không có trang nào.'))
  return { file, bytes, pageCount }
}

export function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}

export const baseName = (name: string) => name.replace(/\.pdf$/i, '')

export interface ParsedRanges {
  /** Mỗi nhóm là danh sách chỉ số trang (từ 0) theo đúng thứ tự người dùng gõ */
  groups: number[][]
  error?: string
}

/**
 * Đọc chuỗi kiểu "1-3, 5, 8-10". Hỗ trợ "7-" (đến hết), "-4" (từ đầu) và khoảng ngược "5-2".
 * Số trang tính từ 1 khi nhập, trả về chỉ số từ 0.
 */
export function parseRanges(text: string, pageCount: number): ParsedRanges {
  const groups: number[][] = []
  const parts = text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)
  if (parts.length === 0) return { groups, error: t('Chưa nhập trang nào.') }
  for (const part of parts) {
    const m = /^(\d*)\s*(?:([-–—])\s*(\d*))?$/.exec(part)
    if (!m || (m[1] === '' && (m[3] ?? '') === '')) {
      return { groups: [], error: t('Không hiểu “{part}”. Viết dạng 1-3, 5, 8-10.', { part }) }
    }
    const isRange = m[2] !== undefined
    const from = m[1] === '' ? 1 : Number(m[1])
    const to = !isRange ? from : m[3] === '' ? pageCount : Number(m[3])
    for (const n of [from, to]) {
      if (n < 1 || n > pageCount) {
        return { groups: [], error: t('Trang {n} nằm ngoài tài liệu (có {pageCount} trang).', { n, pageCount }) }
      }
    }
    const group: number[] = []
    const step = from <= to ? 1 : -1
    for (let n = from; n !== to + step; n += step) group.push(n - 1)
    groups.push(group)
  }
  return { groups }
}

/** [0,1,2,4] → "1-3, 5" (giữ thứ tự, gộp các đoạn liên tiếp tăng dần) */
export function formatPages(indices: number[]): string {
  const out: string[] = []
  let i = 0
  while (i < indices.length) {
    let j = i
    while (j + 1 < indices.length && indices[j + 1] === indices[j] + 1) j++
    out.push(j > i ? `${indices[i] + 1}-${indices[j] + 1}` : `${indices[i] + 1}`)
    i = j + 1
  }
  return out.join(', ')
}

/** Tạo PDF mới chỉ gồm các trang đã cho (theo đúng thứ tự). */
export async function pickPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const src = await openPdf(bytes)
  const out = await PDFDocument.create()
  const pages = await out.copyPages(src, indices)
  pages.forEach((p) => out.addPage(p))
  return out.save()
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e))
