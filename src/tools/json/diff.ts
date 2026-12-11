import { pathKey } from './lib.ts'

export type DiffKind = 'added' | 'removed' | 'changed'

export interface DiffEntry {
  path: string
  kind: DiffKind
  before?: unknown
  after?: unknown
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** So sánh theo cấu trúc: thứ tự khoá trong đối tượng không ảnh hưởng; mảng so theo vị trí. */
export function diffJson(a: unknown, b: unknown): DiffEntry[] {
  const out: DiffEntry[] = []
  const walk = (x: unknown, y: unknown, path: string) => {
    if (isObject(x) && isObject(y)) {
      for (const key of Object.keys(x)) {
        const p = path + pathKey(key)
        if (Object.hasOwn(y, key)) walk(x[key], y[key], p)
        else out.push({ path: p, kind: 'removed', before: x[key] })
      }
      for (const key of Object.keys(y)) {
        if (!Object.hasOwn(x, key)) out.push({ path: path + pathKey(key), kind: 'added', after: y[key] })
      }
      return
    }
    if (Array.isArray(x) && Array.isArray(y)) {
      const n = Math.max(x.length, y.length)
      for (let i = 0; i < n; i++) {
        const p = `${path}[${i}]`
        if (i >= y.length) out.push({ path: p, kind: 'removed', before: x[i] })
        else if (i >= x.length) out.push({ path: p, kind: 'added', after: y[i] })
        else walk(x[i], y[i], p)
      }
      return
    }
    if (x !== y) out.push({ path, kind: 'changed', before: x, after: y })
  }
  walk(a, b, '$')
  return out
}
