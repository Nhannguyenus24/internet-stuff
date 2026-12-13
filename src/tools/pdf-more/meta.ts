import { PDFDict, PDFHexString, PDFName, PDFRef, PDFString, type PDFDocument } from 'pdf-lib'

export interface PdfMeta {
  title: string
  author: string
  subject: string
  keywords: string
  creator: string
  producer: string
  /** Giá trị cho ô datetime-local ("YYYY-MM-DDTHH:mm"), rỗng = không có */
  created: string
  modified: string
  /** Các mục tự đặt khác trong Info */
  custom: { key: string; value: string }[]
}

const STANDARD = new Set(['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate', 'Trapped'])

/** Tên mục trong Info là PDF Name: chỉ giữ chữ/số ASCII (bỏ dấu tiếng Việt), gạch dưới và gạch ngang. */
export function sanitizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9_-]/g, '')
}

const pad2 = (n: number) => String(n).padStart(2, '0')

export function toLocalInput(d: Date | undefined): string {
  if (!d || Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function fromLocalInput(s: string): Date | undefined {
  if (!s) return undefined
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? undefined : d
}

function infoDict(doc: PDFDocument): PDFDict | undefined {
  const info = doc.context.lookup(doc.context.trailerInfo.Info)
  return info instanceof PDFDict ? info : undefined
}

export function readMeta(doc: PDFDocument): PdfMeta {
  const custom: PdfMeta['custom'] = []
  const info = infoDict(doc)
  if (info) {
    for (const [k, v] of info.entries()) {
      const key = k.decodeText()
      if (STANDARD.has(key)) continue
      const val = doc.context.lookup(v)
      if (val instanceof PDFString || val instanceof PDFHexString) custom.push({ key, value: val.decodeText() })
    }
  }
  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    created: toLocalInput(doc.getCreationDate()),
    modified: toLocalInput(doc.getModificationDate()),
    custom,
  }
}

/** Có luồng XMP (/Metadata trong Catalog) không — XMP được nhiều trình đọc ưu tiên hơn Info. */
export function hasXmp(doc: PDFDocument): boolean {
  return doc.catalog.has(PDFName.of('Metadata'))
}

/** Bỏ toàn bộ Info và XMP. Gọi collectGarbage sau đó để đối tượng cũ không còn trong file. */
export function clearMetadata(doc: PDFDocument) {
  const ref = doc.context.trailerInfo.Info
  if (ref instanceof PDFRef) doc.context.delete(ref)
  doc.context.trailerInfo.Info = undefined
  doc.catalog.delete(PDFName.of('Metadata'))
  doc.catalog.delete(PDFName.of('PieceInfo'))
}

/** Ghi lại Info từ đầu theo `m` (ô trống = bỏ mục đó). XMP cũ bị bỏ để không mâu thuẫn với Info mới. */
export function writeMeta(doc: PDFDocument, m: PdfMeta) {
  clearMetadata(doc)
  if (m.title.trim()) doc.setTitle(m.title.trim())
  if (m.author.trim()) doc.setAuthor(m.author.trim())
  if (m.subject.trim()) doc.setSubject(m.subject.trim())
  if (m.creator.trim()) doc.setCreator(m.creator.trim())
  if (m.producer.trim()) doc.setProducer(m.producer.trim())
  const created = fromLocalInput(m.created)
  if (created) doc.setCreationDate(created)
  const modified = fromLocalInput(m.modified)
  if (modified) doc.setModificationDate(modified)
  const extra: [string, string][] = [['Keywords', m.keywords.trim()]]
  for (const { key, value } of m.custom) {
    const k = sanitizeKey(key)
    if (k && !STANDARD.has(k)) extra.push([k, value.trim()])
  }
  for (const [k, v] of extra) {
    if (!v) continue
    let info = infoDict(doc)
    if (!info) {
      info = doc.context.obj({})
      doc.context.trailerInfo.Info = doc.context.register(info)
    }
    // Từ khoá ghi nguyên văn (pdf-lib nối bằng dấu cách, làm mất dấu phẩy người dùng gõ)
    info.set(PDFName.of(k), PDFHexString.fromText(v))
  }
}
