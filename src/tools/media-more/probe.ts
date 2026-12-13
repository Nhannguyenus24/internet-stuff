export interface BrowserMeta {
  duration: number
  width: number
  height: number
}

/** Đọc độ dài + kích thước bằng thẻ <video> của trình duyệt; null nếu trình duyệt không mở được file. */
export function probeVideo(file: File): Promise<BrowserMeta | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const el = document.createElement('video')
    el.preload = 'metadata'
    el.muted = true
    let timer = 0
    const done = (meta: BrowserMeta | null) => {
      clearTimeout(timer)
      el.removeAttribute('src')
      el.load()
      URL.revokeObjectURL(url)
      resolve(meta)
    }
    el.onloadedmetadata = () =>
      done({ duration: Number.isFinite(el.duration) ? el.duration : 0, width: el.videoWidth, height: el.videoHeight })
    el.onerror = () => done(null)
    timer = window.setTimeout(() => done(null), 15000)
    el.src = url
  })
}

export const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
