/**
 * Ghi độ phân giải in (DPI) vào file ảnh để phần mềm in / tiệm ảnh biết kích thước thật.
 * Canvas luôn xuất 72/96 DPI; ở đây chỉ sửa phần đầu file, không giải mã lại ảnh.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** JPEG: sửa khối JFIF APP0 (đơn vị = inch, mật độ = dpi). Không có JFIF thì trả nguyên. */
export function setJpegDpi(bytes: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  const isJfif =
    bytes.length > 18 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    String.fromCharCode(bytes[6], bytes[7], bytes[8], bytes[9]) === 'JFIF' &&
    bytes[10] === 0
  if (!isJfif) return bytes
  const out = bytes.slice()
  const d = Math.max(1, Math.min(65535, Math.round(dpi)))
  out[13] = 1 // đơn vị: điểm / inch
  out[14] = d >> 8
  out[15] = d & 0xff
  out[16] = d >> 8
  out[17] = d & 0xff
  return out
}

/** PNG: chèn khối pHYs (điểm / mét) ngay sau IHDR, thay khối pHYs cũ nếu có. */
export function setPngDpi(bytes: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 33 || SIG.some((b, i) => bytes[i] !== b)) return bytes
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // Bỏ pHYs cũ (nếu có), giữ nguyên các khối khác
  const chunks: Uint8Array[] = []
  let p = 8
  while (p + 12 <= bytes.length) {
    const len = view.getUint32(p)
    const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7])
    const end = p + 12 + len
    if (end > bytes.length) return bytes
    if (type !== 'pHYs') chunks.push(bytes.subarray(p, end))
    if (type === 'IHDR') chunks.push(physChunk(dpi))
    p = end
    if (type === 'IEND') break
  }
  const total = 8 + chunks.reduce((n, c) => n + c.length, 0)
  const out = new Uint8Array(total)
  out.set(SIG, 0)
  let o = 8
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

function physChunk(dpi: number): Uint8Array {
  const ppm = Math.round(dpi / 0.0254)
  const chunk = new Uint8Array(4 + 4 + 9 + 4)
  const v = new DataView(chunk.buffer)
  v.setUint32(0, 9)
  chunk.set([0x70, 0x48, 0x59, 0x73], 4) // "pHYs"
  v.setUint32(8, ppm)
  v.setUint32(12, ppm)
  chunk[16] = 1 // đơn vị: mét
  v.setUint32(17, crc32(chunk.subarray(4, 17)))
  return chunk
}

/** Xuất canvas ra JPG/PNG có ghi DPI. */
export async function canvasToPrintBlob(
  canvas: HTMLCanvasElement,
  type: 'image/jpeg' | 'image/png',
  dpi: number,
): Promise<Blob | null> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.95))
  if (!blob) return null
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const fixed = type === 'image/jpeg' ? setJpegDpi(bytes, dpi) : setPngDpi(bytes, dpi)
  return new Blob([fixed], { type })
}
