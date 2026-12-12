import { getDocument, GlobalWorkerOptions, PasswordResponses, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { PDFDocument } from 'pdf-lib'
import { t } from '../../i18n/index.ts'

GlobalWorkerOptions.workerSrc = workerUrl

export const isPdfFile = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

export interface PdfInfo {
  file: File
  bytes: Uint8Array
  /** File có mã hoá (mật khẩu mở và/hoặc mật khẩu chủ sở hữu) */
  encrypted: boolean
  /** Cần mật khẩu mới mở được */
  needsPassword: boolean
  /** Số trang — chỉ biết khi mở được file */
  pageCount?: number
  /** Có hạn chế quyền (in, sao chép, sửa…) */
  restricted: boolean
}

export class WrongPasswordError extends Error {
  constructor() {
    super(t('Mật khẩu không đúng.'))
  }
}

/** pdf.js "ăn" mất bộ đệm truyền vào nên luôn đưa bản sao. */
export async function openWithPdfjs(bytes: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  try {
    return await getDocument({ data: bytes.slice(), password, verbosity: 0 }).promise
  } catch (e) {
    if (e instanceof Error && e.name === 'PasswordException') {
      const code = (e as Error & { code?: number }).code
      if (code === PasswordResponses.INCORRECT_PASSWORD) throw new WrongPasswordError()
      throw new PasswordNeededError()
    }
    throw new Error(t('File bị hỏng hoặc không phải PDF hợp lệ.'), { cause: e })
  }
}

export class PasswordNeededError extends Error {
  constructor() {
    super(t('File này cần mật khẩu để mở.'))
  }
}

/** Đọc thông tin bảo mật của một file PDF (không cần mật khẩu). */
export async function inspectPdf(file: File): Promise<PdfInfo> {
  if (!isPdfFile(file)) throw new Error(t('Đây không phải file PDF.'))
  const bytes = new Uint8Array(await file.arrayBuffer())
  let encrypted = false
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })
    encrypted = doc.isEncrypted
  } catch {
    // pdf-lib không đọc được — để pdf.js quyết định
  }
  try {
    const doc = await openWithPdfjs(bytes)
    const perms = await doc.getPermissions()
    const info: PdfInfo = {
      file,
      bytes,
      encrypted,
      needsPassword: false,
      pageCount: doc.numPages,
      restricted: perms !== null,
    }
    await doc.loadingTask.destroy()
    return info
  } catch (e) {
    if (e instanceof PasswordNeededError) {
      return { file, bytes, encrypted: true, needsPassword: true, restricted: true }
    }
    throw e
  }
}

export const baseName = (name: string) => name.replace(/\.pdf$/i, '')

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e))
