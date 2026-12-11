/** "90", "1:30", "01:02:03.5" → giây; NaN nếu không hợp lệ. */
export function parseTime(text: string): number {
  const s = text.trim().replace(',', '.')
  if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(s)) return NaN
  return s.split(':').reduce((acc, part) => acc * 60 + Number(part), 0)
}

/** Giây → "m:ss.d" hoặc "h:mm:ss.d" (bỏ phần thập phân nếu bằng 0). */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const tenths = Math.round(sec * 10)
  const h = Math.floor(tenths / 36000)
  const m = Math.floor((tenths % 36000) / 600)
  const s = Math.floor((tenths % 600) / 10)
  const d = tenths % 10
  const ss = String(s).padStart(2, '0') + (d ? `.${d}` : '')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
