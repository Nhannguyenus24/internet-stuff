import { useEffect, useState } from 'react'
import { loadText, saveText } from '../random/lines.ts'

/** useState có nhớ trong localStorage; dữ liệu hỏng hoặc sai dạng (theo `valid`) thì dùng giá trị ban đầu. */
export function useStored<T>(key: string, initial: T, valid: (v: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => {
    try {
      const v: unknown = JSON.parse(loadText(key, 'null'))
      return valid(v) ? (v as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => saveText(key, JSON.stringify(value)), [key, value])
  return [value, setValue] as const
}

/** Mảng không rỗng gồm các object có đủ những khoá này. */
export const rowsOf = (...keys: string[]) => (v: unknown) =>
  Array.isArray(v) && v.length > 0 && v.every((r) => r !== null && typeof r === 'object' && keys.every((k) => k in r))
