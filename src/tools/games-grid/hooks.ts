import { useCallback, useEffect, useRef, useState } from 'react'
import type { GenRequest, GenResponse } from './gen.worker.ts'

/** Đọc / ghi JSON vào localStorage, bỏ qua lỗi (chế độ riêng tư, hết chỗ…). */
export function loadJson<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key)
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // bỏ qua
  }
}

/** 75 000 → "1:15"; có giờ thì "1:02:03". */
export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Đồng hồ bấm giờ: chạy khi `running` và tab đang hiện; trả về số ms đã chơi. */
export function useStopwatch(running: boolean, initial: number) {
  const [elapsed, setElapsed] = useState(initial)
  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      if (!document.hidden) setElapsed((e) => e + (now - last))
      last = now
    }, 250)
    return () => clearInterval(id)
  }, [running])
  return [elapsed, setElapsed] as const
}

/** Worker sinh đề dùng chung; tự huỷ khi rời trang. */
export function useGenerator() {
  const workerRef = useRef<Worker | null>(null)
  const seqRef = useRef(0)
  const pendingRef = useRef(new Map<number, (r: GenResponse) => void>())

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )

  return useCallback((req: GenRequest) => {
    const worker = (workerRef.current ??= (() => {
      const w = new Worker(new URL('./gen.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (ev: MessageEvent<GenResponse>) => {
        const done = pendingRef.current.get(ev.data.id)
        pendingRef.current.delete(ev.data.id)
        done?.(ev.data)
      }
      return w
    })())
    const id = ++seqRef.current
    return new Promise<GenResponse>((resolve) => {
      pendingRef.current.set(id, resolve)
      worker.postMessage({ ...req, id })
    })
  }, [])
}

/** Màu nền nhạt khác nhau cho từng vùng / hình (góc vàng để các màu kề nhau khác hẳn nhau). */
export const tint = (i: number, alpha = 0.18): string => `hsl(${Math.round((i * 137.508) % 360)} 70% 50% / ${alpha})`
