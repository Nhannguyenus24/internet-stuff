/**
 * Chuyển file từ công cụ này sang công cụ khác mà không phải tải về rồi chọn lại.
 * Công cụ nguồn gọi sendFiles(path, files) rồi điều hướng tới path;
 * FileDropzone của trang đích tự nhận file khi hiện ra. File chỉ nằm trong bộ nhớ của tab.
 */
import { trackEvent } from './analytics.ts'

let pending: { path: string; files: File[] } | null = null

export function sendFiles(path: string, files: File[]) {
  pending = files.length > 0 ? { path, files } : null
  if (pending) trackEvent('tool_handoff', { to_path: path })
}

/** Khớp file với chuỗi accept của input (vd "application/pdf,.pdf,image/*"). */
export function matchesAccept(file: File, accept: string): boolean {
  const name = file.name.toLowerCase()
  return accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith('.')) return name.endsWith(rule)
      if (rule.endsWith('/*')) return file.type.startsWith(rule.slice(0, -1))
      return file.type === rule
    })
}

/** Lấy (và xoá) các file đang chờ cho đúng trang này và đúng loại file. */
export function takeFiles(path: string, accept: string): File[] {
  if (!pending || pending.path !== path) return []
  const files = pending.files.filter((f) => matchesAccept(f, accept))
  if (files.length === 0) return []
  pending = null
  return files
}
