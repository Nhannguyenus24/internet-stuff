/**
 * Nạp một file tĩnh có thể đã bị scripts/split-assets.mjs cắt thành nhiều phần (Cloudflare Pages giới hạn 25 MiB/file).
 * Có file `<url>.parts` thì ghép các phần thành Blob và trả về object URL; không có (lúc dev) thì trả lại `url`.
 */
export async function assembledUrl(url: string, type: string): Promise<string> {
  try {
    const res = await fetch(`${url}.parts`)
    // Host tĩnh trả index.html cho đường dẫn không tồn tại, nên phải kiểm tra nội dung là một con số
    const count = res.ok ? Number((await res.text()).trim()) : NaN
    if (!Number.isInteger(count) || count < 1 || count > 20) return url
    const parts = await Promise.all(
      Array.from({ length: count }, async (_, i) => {
        const part = await fetch(`${url}.part${i}`)
        if (!part.ok) throw new Error(`${url}.part${i}: ${part.status}`)
        return part.arrayBuffer()
      }),
    )
    return URL.createObjectURL(new Blob(parts, { type }))
  } catch (e) {
    if (e instanceof Error && e.message.includes('.part')) throw e
    return url
  }
}
