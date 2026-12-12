import { locale, t } from '../../i18n/index.ts'

/** Logic thuần cho JSON Sorter và JSON Counter. */

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

export interface SortOptions {
  descending: boolean
  /** Sắp cả các đối tượng lồng bên trong */
  recursive: boolean
  /** Sắp mảng chỉ gồm số/chuỗi/boolean/null */
  sortPrimitiveArrays: boolean
  /** Sắp mảng đối tượng theo giá trị của khoá này ('' = không sắp) */
  arrayKey: string
}

const collator = new Intl.Collator(locale(), { numeric: true, sensitivity: 'variant' })

function comparePrimitive(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  const rank = (v: unknown) => (v === null || v === undefined ? 0 : typeof v === 'boolean' ? 1 : typeof v === 'number' ? 2 : 3)
  const d = rank(a) - rank(b)
  if (d !== 0) return d
  return collator.compare(String(a), String(b))
}

export function sortJson(value: unknown, o: SortOptions, top = true): unknown {
  if (!top && !o.recursive) return value
  const sign = o.descending ? -1 : 1
  if (Array.isArray(value)) {
    let items: unknown[] = value
    if (o.sortPrimitiveArrays && items.every((v) => typeof v !== 'object' || v === null)) {
      items = [...items].sort((a, b) => sign * comparePrimitive(a, b))
    } else if (o.arrayKey && items.length > 0 && items.every(isObject)) {
      const key = o.arrayKey
      items = [...(items as Record<string, unknown>[])].sort((a, b) => sign * comparePrimitive(a[key], b[key]))
    }
    return items.map((v) => sortJson(v, o, false))
  }
  if (isObject(value)) {
    const keys = Object.keys(value).sort((a, b) => sign * collator.compare(a, b))
    // Map giữ đúng thứ tự chèn kể cả với khoá dạng số (object thường sẽ tự đẩy khoá số lên đầu)
    const out = new Map<string, unknown>()
    for (const k of keys) out.set(k, sortJson(value[k], o, false))
    return out
  }
  return value
}

/** In giá trị (có thể chứa Map từ sortJson) thành JSON, giữ đúng thứ tự khoá. */
export function printOrdered(value: unknown, indent: string): string {
  const out: string[] = []
  const walk = (v: unknown, pad: string) => {
    const inner = pad + indent
    const nl = indent ? '\n' : ''
    if (Array.isArray(v)) {
      if (v.length === 0) return void out.push('[]')
      out.push('[')
      v.forEach((item, i) => {
        if (i) out.push(',')
        out.push(nl, indent ? inner : '')
        walk(item, inner)
      })
      out.push(nl, indent ? pad : '', ']')
      return
    }
    const entries = v instanceof Map ? [...v] : isObject(v) ? Object.entries(v) : null
    if (entries) {
      if (entries.length === 0) return void out.push('{}')
      out.push('{')
      entries.forEach(([k, item], i) => {
        if (i) out.push(',')
        out.push(nl, indent ? inner : '', JSON.stringify(k), indent ? ': ' : ':')
        walk(item, inner)
      })
      out.push(nl, indent ? pad : '', '}')
      return
    }
    out.push(JSON.stringify(v) ?? 'null')
  }
  walk(value, '')
  return out.join('')
}

export interface Counts {
  rootType: string
  objects: number
  arrays: number
  strings: number
  numbers: number
  booleans: number
  nulls: number
  /** Tổng số cặp khoá–giá trị */
  keys: number
  uniqueKeys: number
  arrayItems: number
  depth: number
  longestArray: { length: number; path: string } | null
  longestString: { length: number; path: string } | null
  emptyValues: number
  /** Khoá xuất hiện nhiều nhất */
  topKeys: { key: string; count: number }[]
}

const pathKey = (key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`)

export function typeLabel(v: unknown): string {
  if (v === null) return 'null'
  if (Array.isArray(v)) return t('mảng')
  if (typeof v === 'object') return t('đối tượng')
  if (typeof v === 'string') return t('chuỗi')
  if (typeof v === 'number') return t('số')
  return 'boolean'
}

export function countJson(root: unknown): Counts {
  const c: Counts = {
    rootType: typeLabel(root),
    objects: 0,
    arrays: 0,
    strings: 0,
    numbers: 0,
    booleans: 0,
    nulls: 0,
    keys: 0,
    uniqueKeys: 0,
    arrayItems: 0,
    depth: 0,
    longestArray: null,
    longestString: null,
    emptyValues: 0,
    topKeys: [],
  }
  const freq = new Map<string, number>()
  // Duyệt bằng ngăn xếp để tài liệu lồng rất sâu không làm tràn call stack
  const stack: { v: unknown; depth: number; path: string }[] = [{ v: root, depth: 0, path: '$' }]
  while (stack.length) {
    const { v, depth, path } = stack.pop()!
    if (Array.isArray(v)) {
      c.arrays++
      c.arrayItems += v.length
      if (depth + 1 > c.depth) c.depth = depth + 1
      if (v.length === 0) c.emptyValues++
      if (!c.longestArray || v.length > c.longestArray.length) c.longestArray = { length: v.length, path }
      for (let i = v.length - 1; i >= 0; i--) stack.push({ v: v[i], depth: depth + 1, path: `${path}[${i}]` })
    } else if (isObject(v)) {
      c.objects++
      if (depth + 1 > c.depth) c.depth = depth + 1
      const keys = Object.keys(v)
      if (keys.length === 0) c.emptyValues++
      c.keys += keys.length
      for (let i = keys.length - 1; i >= 0; i--) {
        const k = keys[i]
        freq.set(k, (freq.get(k) ?? 0) + 1)
        stack.push({ v: v[k], depth: depth + 1, path: path + pathKey(k) })
      }
    } else if (typeof v === 'string') {
      c.strings++
      if (v === '') c.emptyValues++
      if (!c.longestString || v.length > c.longestString.length) c.longestString = { length: v.length, path }
    } else if (typeof v === 'number') {
      c.numbers++
    } else if (typeof v === 'boolean') {
      c.booleans++
    } else {
      c.nulls++
      c.emptyValues++
    }
  }
  c.uniqueKeys = freq.size
  c.topKeys = [...freq]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 15)
    .map(([key, count]) => ({ key, count }))
  return c
}
