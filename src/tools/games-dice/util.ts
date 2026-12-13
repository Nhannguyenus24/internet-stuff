import { useEffect, useState } from 'react'
import { randomInt } from '../random/rng.ts'

/** Một mặt xúc xắc 6 mặt, ngẫu nhiên an toàn và đều. */
export const rollDie = () => randomInt(1, 6)

/** Đọc JSON từ localStorage; `check` trả false thì dùng `fallback` (dữ liệu cũ / hỏng). */
export function loadJson<T>(key: string, fallback: T, check: (v: unknown) => boolean = () => true): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const v: unknown = JSON.parse(raw)
    return check(v) ? (v as T) : fallback
  } catch {
    return fallback
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // bỏ qua (chế độ riêng tư, hết chỗ…)
  }
}

/** useState có lưu vào localStorage. */
export function useStored<T>(key: string, fallback: () => T, check?: (v: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => loadJson(key, fallback(), check))
  useEffect(() => saveJson(key, value), [key, value])
  return [value, setValue] as const
}

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Chờ `ms` mili giây (dùng cho nhịp hoạt hình / máy suy nghĩ). */
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
