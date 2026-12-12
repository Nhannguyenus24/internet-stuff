import { zipSync, type Zippable } from 'fflate'
import { downloadBlob } from '../../lib/download.ts'

/** Gói nhiều file thành một .zip rồi tải về; tên trùng được thêm hậu tố -2, -3… */
export async function downloadZip(files: { name: string; blob: Blob }[], zipName: string): Promise<void> {
  const entries: Zippable = {}
  const used = new Set<string>()
  for (const f of files) {
    let name = f.name
    const dot = name.lastIndexOf('.')
    const stem = dot > 0 ? name.slice(0, dot) : name
    const ext = dot > 0 ? name.slice(dot) : ''
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${stem}-${i}${ext}`
    used.add(name.toLowerCase())
    // Ảnh đã nén sẵn → lưu thẳng, không nén lại cho nhanh
    entries[name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }]
  }
  const zipped = zipSync(entries)
  downloadBlob(new Blob([zipped as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), zipName)
}
