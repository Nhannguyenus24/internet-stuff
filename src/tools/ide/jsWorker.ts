/// <reference lib="webworker" />
// Chạy JavaScript của người dùng trong một Web Worker riêng (không đụng được trang, dừng được bất cứ lúc nào).

type Kind = 'out' | 'err'
const post = (kind: Kind, text: string) => postMessage({ type: 'output', kind, text })

function inspect(v: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (typeof v === 'string') return depth === 0 ? v : JSON.stringify(v)
  if (typeof v === 'bigint') return `${v}n`
  if (typeof v === 'symbol' || typeof v === 'number' || typeof v === 'boolean' || v == null) return String(v)
  if (typeof v === 'function') return `[Function ${v.name || '(anonymous)'}]`
  if (v instanceof Error) return v.stack?.split('\n').slice(0, 1).join('\n') ?? `${v.name}: ${v.message}`
  if (typeof v !== 'object') return String(v)
  if (seen.has(v)) return '[Circular]'
  if (depth > 3) return Array.isArray(v) ? '[Array]' : '[Object]'
  seen.add(v)
  const inner = (x: unknown) => inspect(x, depth + 1, seen)
  if (Array.isArray(v)) {
    const items = v.slice(0, 100).map(inner)
    if (v.length > 100) items.push(`… ${v.length - 100} more`)
    return `[ ${items.join(', ')} ]`
  }
  if (v instanceof Map) return `Map(${v.size}) { ${[...v].map(([k, x]) => `${inner(k)} => ${inner(x)}`).join(', ')} }`
  if (v instanceof Set) return `Set(${v.size}) { ${[...v].map(inner).join(', ')} }`
  if (v instanceof Date) return v.toISOString()
  if (v instanceof RegExp) return String(v)
  const name = (v as object).constructor?.name
  const body = Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${inner(x)}`)
    .join(', ')
  return `${name && name !== 'Object' ? name + ' ' : ''}{ ${body} }`
}

const fmt = (args: unknown[]) => args.map((a) => inspect(a)).join(' ')

function table(data: unknown) {
  if (!data || typeof data !== 'object') return post('out', inspect(data))
  const rows = Object.entries(data as Record<string, unknown>)
  const cols = [...new Set(rows.flatMap(([, r]) => (r && typeof r === 'object' ? Object.keys(r) : ['Values'])))]
  const head = ['(index)', ...cols]
  const body = rows.map(([k, r]) => [
    k,
    ...cols.map((c) =>
      r && typeof r === 'object' ? inspect((r as Record<string, unknown>)[c], 1) : c === 'Values' ? inspect(r, 1) : '',
    ),
  ])
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)))
  const line = (cells: string[]) => '│ ' + cells.map((c, i) => c.padEnd(widths[i])).join(' │ ') + ' │'
  const sep = (l: string, m: string, r: string) => l + widths.map((w) => '─'.repeat(w + 2)).join(m) + r
  post('out', [sep('┌', '┬', '┐'), line(head), sep('├', '┼', '┤'), ...body.map(line), sep('└', '┴', '┘')].join('\n'))
}

let pending = 0
let resolveIdle: (() => void) | null = null
const settle = () => {
  if (pending === 0 && resolveIdle) resolveIdle()
}

self.onmessage = async (e: MessageEvent<{ code: string; stdin: string }>) => {
  const { code, stdin } = e.data
  const lines = stdin.replace(/\r\n/g, '\n').split('\n')
  if (lines.at(-1) === '') lines.pop()
  const readLine = () => (lines.length ? lines.shift()! : null)

  const c = console as unknown as Record<string, (...a: unknown[]) => void>
  c.log = c.info = c.debug = (...a) => post('out', fmt(a))
  c.warn = c.error = (...a) => post('err', fmt(a))
  c.table = (d) => table(d)
  c.dir = (d) => post('out', inspect(d, 1))
  const g = self as unknown as Record<string, unknown>
  g.input =
    g.readline =
    g.readLine =
    g.prompt =
      (q?: unknown) => {
        if (q) post('out', String(q))
        return readLine()
      }

  // đếm hẹn giờ để biết khi nào chương trình thật sự xong
  const st = self.setTimeout.bind(self)
  const ct = self.clearTimeout.bind(self)
  const si = self.setInterval.bind(self)
  const ci = self.clearInterval.bind(self)
  const live = new Set<number>()
  g.setTimeout = (fn: (...x: unknown[]) => void, ms?: number, ...rest: unknown[]) => {
    pending++
    const id: number = st(() => {
      if (live.delete(id)) pending--
      try {
        fn(...rest)
      } finally {
        settle()
      }
    }, ms)
    live.add(id)
    return id
  }
  g.clearTimeout = (id: number) => {
    if (live.delete(id)) pending--
    ct(id)
    settle()
  }
  g.setInterval = (fn: (...x: unknown[]) => void, ms?: number, ...rest: unknown[]) => {
    pending++
    const id: number = si(() => fn(...rest), ms)
    live.add(id)
    return id
  }
  g.clearInterval = (id: number) => {
    if (live.delete(id)) pending--
    ci(id)
    settle()
  }

  const report = (err: unknown) => {
    if (err instanceof Error) {
      // dòng lỗi trong code người dùng: hàm bọc thêm 3 dòng ở đầu ("async function anonymous(", ") {", "use strict")
      const m = /<anonymous>:(\d+):(\d+)/.exec(err.stack ?? '')
      const where = m ? ` (${Number(m[1]) - 3}:${m[2]})` : ''
      post('err', `${err.name}: ${err.message}${where}`)
    } else post('err', `Uncaught ${inspect(err)}`)
  }
  self.onerror = (ev) => {
    report((ev as ErrorEvent).error ?? (ev as ErrorEvent).message)
    return true
  }
  self.onunhandledrejection = (ev) => report(ev.reason)

  let exit = 0
  try {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
      body: string,
    ) => () => Promise<unknown>
    const fn = new AsyncFunction(`"use strict";\n${code}\n`)
    await fn()
    if (pending > 0) await new Promise<void>((r) => (resolveIdle = r))
  } catch (err) {
    report(err)
    exit = 1
  }
  postMessage({ type: 'done', code: exit })
}
