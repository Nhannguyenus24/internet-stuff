/** Tách ô nhập thành danh sách mục: mỗi dòng một mục, bỏ khoảng trắng thừa và dòng trống. */
export function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
}

/** Đọc / ghi chuỗi vào localStorage, bỏ qua lỗi (chế độ riêng tư, bị chặn…). */
export function loadText(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

export function saveText(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // bỏ qua
  }
}
