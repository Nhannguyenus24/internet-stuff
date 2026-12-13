import { useEffect, useRef } from 'react'

/** Nhận ảnh dán từ clipboard (Ctrl+V) khi con trỏ không nằm trong ô nhập. */
export function usePasteImages(onFiles: (files: File[]) => void) {
  const ref = useRef(onFiles)
  useEffect(() => {
    ref.current = onFiles
  })
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      e.preventDefault()
      ref.current(
        files.map(
          (f, i) =>
            new File([f], f.name && f.name !== 'image.png' ? f.name : `clipboard-${Date.now()}-${i}.png`, { type: f.type }),
        ),
      )
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])
}

/** "Như ảnh gốc": JPG/PNG/WebP giữ định dạng, loại khác thành PNG. */
export function sameFormat(file: File): { mime: string; ext: string } {
  if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) return { mime: 'image/jpeg', ext: 'jpg' }
  if (file.type === 'image/webp' || /\.webp$/i.test(file.name)) return { mime: 'image/webp', ext: 'webp' }
  return { mime: 'image/png', ext: 'png' }
}
