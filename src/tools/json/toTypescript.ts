type Prim = 'string' | 'number' | 'boolean' | 'null'

type T =
  | { k: 'prim'; name: Prim }
  /** Mảng rỗng: chưa biết kiểu phần tử, sẽ bị kiểu khác "nuốt" khi gộp */
  | { k: 'empty' }
  | { k: 'arr'; el: T }
  | { k: 'obj'; fields: Map<string, { type: T; optional: boolean }> }
  | { k: 'union'; types: T[] }

export interface TsOptions {
  rootName: string
  kind: 'interface' | 'type'
  exportTypes: boolean
}

function infer(v: unknown): T {
  if (v === null) return { k: 'prim', name: 'null' }
  if (Array.isArray(v)) {
    let el: T = { k: 'empty' }
    for (const item of v) el = merge(el, infer(item))
    return { k: 'arr', el }
  }
  if (typeof v === 'object') {
    const fields = new Map<string, { type: T; optional: boolean }>()
    for (const [key, val] of Object.entries(v)) fields.set(key, { type: infer(val), optional: false })
    return { k: 'obj', fields }
  }
  return { k: 'prim', name: typeof v as Prim }
}

/** Gộp hai kiểu: object gộp theo khoá (khoá thiếu → optional), mảng gộp kiểu phần tử, còn lại thành union. */
function merge(a: T, b: T): T {
  if (a.k === 'empty') return b
  if (b.k === 'empty') return a
  const parts = [...(a.k === 'union' ? a.types : [a]), ...(b.k === 'union' ? b.types : [b])]
  const out: T[] = []
  for (const p of parts) {
    const i = out.findIndex((o) => o.k === p.k && (o.k !== 'prim' || o.name === (p as typeof o).name))
    if (i === -1) {
      out.push(p)
      continue
    }
    const o = out[i]
    if (o.k === 'arr' && p.k === 'arr') out[i] = { k: 'arr', el: merge(o.el, p.el) }
    else if (o.k === 'obj' && p.k === 'obj') out[i] = mergeObjects(o, p)
  }
  return out.length === 1 ? out[0] : { k: 'union', types: out }
}

function mergeObjects(a: Extract<T, { k: 'obj' }>, b: Extract<T, { k: 'obj' }>): T {
  const fields = new Map<string, { type: T; optional: boolean }>()
  for (const [key, f] of a.fields) {
    const g = b.fields.get(key)
    fields.set(key, g ? { type: merge(f.type, g.type), optional: f.optional || g.optional } : { ...f, optional: true })
  }
  for (const [key, g] of b.fields) if (!a.fields.has(key)) fields.set(key, { ...g, optional: true })
  return { k: 'obj', fields }
}

function pascal(s: string): string {
  const words = s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .split(/[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])/)
    .filter(Boolean)
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('')
  return /^[0-9]/.test(name) ? `_${name}` : name
}

function singular(name: string): string {
  if (/ies$/.test(name)) return name.replace(/ies$/, 'y')
  if (/(ses|xes|zes|ches|shes)$/.test(name)) return name.replace(/es$/, '')
  if (/[^s]s$/.test(name)) return name.slice(0, -1)
  return `${name}Item`
}

const IDENT = /^[A-Za-z_$][\w$]*$/

export function jsonToTypescript(value: unknown, options: TsOptions): string {
  const rootName = pascal(options.rootName) || 'Root'
  const decls: (string | null)[] = []
  const bySignature = new Map<string, string>()
  const used = new Set<string>()
  const prefix = options.exportTypes ? 'export ' : ''

  const uniqueName = (hint: string): string => {
    const base = pascal(hint) || 'Item'
    let name = base
    for (let i = 2; used.has(name); i++) name = `${base}${i}`
    return name
  }

  const declare = (t: Extract<T, { k: 'obj' }>, hint: string): string => {
    const slot = decls.length
    decls.push(null)
    // Giữ chỗ tên trước để kiểu con không lấy trùng tên của cha
    const name = uniqueName(hint)
    used.add(name)
    const lines: string[] = []
    for (const [key, f] of t.fields) {
      const prop = IDENT.test(key) ? key : JSON.stringify(key)
      lines.push(`  ${prop}${f.optional ? '?' : ''}: ${str(f.type, key)};`)
    }
    const signature = lines.join('\n')
    const existing = bySignature.get(signature)
    if (existing !== undefined) {
      used.delete(name)
      return existing
    }
    bySignature.set(signature, name)
    const body = lines.length ? `{\n${signature}\n}` : '{}'
    decls[slot] =
      options.kind === 'interface' ? `${prefix}interface ${name} ${body}` : `${prefix}type ${name} = ${body};`
    return name
  }

  const str = (t: T, hint: string): string => {
    switch (t.k) {
      case 'prim':
        return t.name
      case 'empty':
        return 'unknown'
      case 'arr': {
        const el = str(t.el, singular(pascal(hint) || 'Item'))
        return t.el.k === 'union' ? `(${el})[]` : `${el}[]`
      }
      case 'obj':
        return declare(t, hint)
      case 'union':
        return [...t.types]
          .sort((a, b) => Number(a.k === 'prim' && a.name === 'null') - Number(b.k === 'prim' && b.name === 'null'))
          .map((x) => str(x, hint))
          .join(' | ')
    }
  }

  const root = infer(value)
  if (root.k === 'obj') {
    declare(root, rootName)
  } else {
    used.add(rootName)
    const slot = decls.length
    decls.push(null)
    decls[slot] = `${prefix}type ${rootName} = ${str(root, rootName)};`
  }
  return decls.filter((d) => d !== null).join('\n\n') + '\n'
}
