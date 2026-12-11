import type { RefObject } from 'react'

/** Đưa con trỏ trong textarea (nằm trong `wrapper`) tới vị trí lỗi. */
export function jumpTo(wrapper: RefObject<HTMLElement | null>, offset: number) {
  const ta = wrapper.current?.querySelector('textarea:not([aria-hidden])') as HTMLTextAreaElement | null
  if (!ta) return
  ta.focus()
  ta.setSelectionRange(offset, Math.min(offset + 1, ta.value.length))
  // Cuộn textarea tới dòng lỗi
  const line = ta.value.slice(0, offset).split('\n').length
  const lineHeight = parseFloat(getComputedStyle(ta).lineHeight) || 20
  ta.scrollTop = Math.max(0, (line - 4) * lineHeight)
}

export const twoColumns = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
  alignItems: 'start',
} as const
