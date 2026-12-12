import { t } from '../../i18n/index.ts'

/** Nén văn bản bằng deflate rồi mã hoá base64url để nhét vào phần # của liên kết. */

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream, limit = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      await reader.cancel()
      throw new Error(t('Dữ liệu trong liên kết quá lớn.'))
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

export const canShare = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined'

export async function encodeShare(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  return toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))
}

/** Giới hạn 20 MB sau giải nén để một liên kết xấu không làm treo trình duyệt. */
export async function decodeShare(data: string): Promise<string> {
  const bytes = await pipe(fromBase64Url(data), new DecompressionStream('deflate-raw'), 20 * 1024 * 1024)
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}
