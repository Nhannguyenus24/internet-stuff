import { useRef, useState } from 'react'
import { locale } from '../../../i18n/index.ts'

/** Chạy một tác vụ bất đồng bộ; chỉ giữ kết quả của lần gọi mới nhất. */
export function useAsync<T>() {
  const [state, setState] = useState<{ loading: boolean; data?: T; error?: string }>({ loading: false })
  const seq = useRef(0)
  const run = async (task: () => Promise<T>) => {
    const id = ++seq.current
    setState({ loading: true })
    try {
      const data = await task()
      if (seq.current === id) setState({ loading: false, data })
    } catch (e) {
      if (seq.current === id) setState({ loading: false, error: e instanceof Error ? e.message : String(e) })
    }
  }
  return { ...state, run }
}

export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' })
}

/** Số ngày từ thời điểm `now` (ms) tới `iso`; âm = đã qua. */
export function daysUntil(iso: string, now: number): number {
  return Math.floor((new Date(iso).getTime() - now) / 86_400_000)
}

export const statusColor = (s: number) =>
  s >= 500 ? 'error' : s >= 400 ? 'warning' : s >= 300 ? 'info' : s >= 200 ? 'success' : 'default'
