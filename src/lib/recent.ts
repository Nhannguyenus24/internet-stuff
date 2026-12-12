/** Các công cụ dùng gần đây (lưu id trong localStorage), mới nhất đứng đầu. */
const KEY = 'internet-stuff-recent'
const MAX = 6

export function recentToolIds(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, MAX) : []
  } catch {
    return []
  }
}

export function rememberTool(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...recentToolIds().filter((x) => x !== id)].slice(0, MAX)))
  } catch {
    // không lưu được thì thôi
  }
}
