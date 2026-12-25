import { t } from '../../i18n/index.ts'

/**
 * Văn bản có mở đầu bằng <svg> không, sau khi bỏ khai báo XML, chú thích và DOCTYPE. Cắt dần từng phần thay vì một biểu thức
 * chính quy lồng nhau: file có nhiều "--><!--" từng làm biểu thức đó chạy lâu theo cấp số nhân và treo tab.
 */
function startsWithSvg(text: string): boolean {
  let rest = text
  for (;;) {
    const end = rest.startsWith('<?xml') ? '?>' : rest.startsWith('<!--') ? '-->' : /^<!doctype svg/i.test(rest) ? '>' : ''
    if (!end) return /^<svg[\s>]/i.test(rest)
    const at = rest.indexOf(end)
    if (at < 0) return false
    rest = rest.slice(at + end.length).trimStart()
  }
}

export interface ImageType {
  mime: string
  ext: string
  label: string
}

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len))

/** Nhận diện loại ảnh thật từ các byte đầu file (không tin vào phần khai báo trong data URI). */
export function sniffImage(b: Uint8Array): ImageType | null {
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return { mime: 'image/png', ext: 'png', label: 'PNG' }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg', label: 'JPG' }
  if (b.length >= 6 && /^GIF8[79]a$/.test(ascii(b, 0, 6))) return { mime: 'image/gif', ext: 'gif', label: 'GIF' }
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return { mime: 'image/webp', ext: 'webp', label: 'WebP' }
  if (b.length >= 12 && ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4)
    if (brand === 'avif' || brand === 'avis') return { mime: 'image/avif', ext: 'avif', label: 'AVIF' }
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) return { mime: 'image/heic', ext: 'heic', label: 'HEIC' }
  }
  if (b.length >= 14 && ascii(b, 0, 2) === 'BM') return { mime: 'image/bmp', ext: 'bmp', label: 'BMP' }
  if (b.length >= 6 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return { mime: 'image/x-icon', ext: 'ico', label: 'ICO' }
  if (b.length >= 4 && (ascii(b, 0, 4) === 'II*\0' || ascii(b, 0, 4) === 'MM\0*')) return { mime: 'image/tiff', ext: 'tiff', label: 'TIFF' }
  const head = new TextDecoder().decode(b.subarray(0, 2048)).replace(/^﻿/, '').trimStart()
  if (startsWithSvg(head)) {
    return { mime: 'image/svg+xml', ext: 'svg', label: 'SVG' }
  }
  return null
}

/** Giải mã Base64 thuần hoặc data URI thành byte. Ném lỗi (tiếng Việt) nếu chuỗi không hợp lệ. */
export function decodeBase64Input(input: string): Uint8Array<ArrayBuffer> {
  let text = input.trim().replace(/^["'`]|["'`]$/g, '')
  const uri = /^data:([^,]*),/i.exec(text)
  if (uri) {
    const body = text.slice(uri[0].length)
    if (!/;base64$/i.test(uri[1])) {
      // data URI dạng văn bản (thường là SVG mã hoá phần trăm)
      try {
        return new TextEncoder().encode(decodeURIComponent(body))
      } catch {
        throw new Error(t('Data URI không hợp lệ (phần mã hoá % bị lỗi).'))
      }
    }
    text = body
  }
  text = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (text === '') throw new Error(t('Chưa có dữ liệu Base64.'))
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) {
    throw new Error(t('Chuỗi có ký tự không thuộc bảng mã Base64 — kiểm tra lại xem có dán thiếu hoặc thừa không.'))
  }
  text = text.replace(/=+$/, '')
  if (text.length % 4 === 1) throw new Error(t('Độ dài chuỗi Base64 không hợp lệ — có vẻ bị cắt mất một phần.'))
  let binary: string
  try {
    binary = atob(text + '='.repeat((4 - (text.length % 4)) % 4))
  } catch {
    throw new Error(t('Không giải mã được chuỗi Base64 này.'))
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}
