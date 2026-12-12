/** So sánh văn bản: diff theo dòng (Myers), rồi diff theo từ/ký tự trong các dòng bị sửa. */

export type Op = 'equal' | 'insert' | 'delete'

export interface Edit {
  op: Op
  /** Chỉ số trong a (equal/delete) */
  ai?: number
  /** Chỉ số trong b (equal/insert) */
  bi?: number
}

/** Quá số bước này thì dừng tìm đường ngắn nhất và coi phần giữa là "xoá hết, thêm hết". */
const MAX_D = 4000

/**
 * Thuật toán Myers O((N+M)·D). Phần đầu/cuối giống nhau được cắt trước cho nhanh.
 * `eq` so sánh theo chỉ số để gọi được trên khoá đã chuẩn hoá.
 */
export function myers(n: number, m: number, eq: (i: number, j: number) => boolean): Edit[] {
  let start = 0
  while (start < n && start < m && eq(start, start)) start++
  let endA = n
  let endB = m
  while (endA > start && endB > start && eq(endA - 1, endB - 1)) {
    endA--
    endB--
  }
  const head: Edit[] = Array.from({ length: start }, (_, i) => ({ op: 'equal', ai: i, bi: i }))
  const tail: Edit[] = Array.from({ length: n - endA }, (_, k) => ({ op: 'equal', ai: endA + k, bi: endB + k }))
  const N = endA - start
  const M = endB - start
  const middle: Edit[] = []

  if (N === 0 || M === 0) {
    for (let i = 0; i < N; i++) middle.push({ op: 'delete', ai: start + i })
    for (let j = 0; j < M; j++) middle.push({ op: 'insert', bi: start + j })
    return [...head, ...middle, ...tail]
  }

  const max = N + M
  const offset = max
  const v = new Int32Array(2 * max + 2)
  const trace: Int32Array[] = []
  let found = -1
  const limit = Math.min(max, MAX_D)
  outer: for (let d = 0; d <= limit; d++) {
    trace.push(v.slice(offset - d - 1, offset + d + 2))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1]) ? v[offset + k + 1] : v[offset + k - 1] + 1
      let y = x - k
      while (x < N && y < M && eq(start + x, start + y)) {
        x++
        y++
      }
      v[offset + k] = x
      if (x >= N && y >= M) {
        found = d
        break outer
      }
    }
  }

  if (found < 0) {
    // Quá khác nhau: không tìm đường tối ưu nữa
    for (let i = 0; i < N; i++) middle.push({ op: 'delete', ai: start + i })
    for (let j = 0; j < M; j++) middle.push({ op: 'insert', bi: start + j })
    return [...head, ...middle, ...tail]
  }

  // Lần ngược trace để dựng danh sách thao tác
  let x = N
  let y = M
  const rev: Edit[] = []
  for (let d = found; d > 0; d--) {
    const vd = trace[d] // v ở đầu bước d, chỉ số k ↦ k + d + 1
    const get = (k: number) => vd[k + d + 1]
    const k = x - y
    const prevK = k === -d || (k !== d && get(k - 1) < get(k + 1)) ? k + 1 : k - 1
    const prevX = get(prevK)
    const prevY = prevX - prevK
    while (x > prevX && y > prevY) {
      x--
      y--
      rev.push({ op: 'equal', ai: start + x, bi: start + y })
    }
    if (x === prevX) {
      y--
      rev.push({ op: 'insert', bi: start + y })
    } else {
      x--
      rev.push({ op: 'delete', ai: start + x })
    }
  }
  while (x > 0 && y > 0) {
    x--
    y--
    rev.push({ op: 'equal', ai: start + x, bi: start + y })
  }
  return [...head, ...rev.reverse(), ...tail]
}

export interface DiffOptions {
  ignoreWhitespace: boolean
  ignoreCase: boolean
}

export interface InlinePart {
  text: string
  changed: boolean
}

export type DiffRow =
  | { kind: 'equal'; a: number; b: number; text: string; textB: string }
  | { kind: 'delete'; a: number; text: string; parts?: InlinePart[] }
  | { kind: 'insert'; b: number; text: string; parts?: InlinePart[] }

export interface DiffResult {
  rows: DiffRow[]
  added: number
  removed: number
  unchanged: number
}

const splitLines = (s: string) => (s === '' ? [] : s.replace(/\r\n?/g, '\n').split('\n'))

function keyOf(line: string, o: DiffOptions): string {
  let s = line
  if (o.ignoreWhitespace) s = s.replace(/\s+/g, ' ').trim()
  if (o.ignoreCase) s = s.toLowerCase()
  return s
}

/** Tách dòng thành token: từ, khoảng trắng, từng ký hiệu riêng. */
const tokenize = (s: string) => s.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) ?? []

/** Diff hai dòng ở mức từ; trả về các phần của dòng cũ và dòng mới. */
export function inlineDiff(a: string, b: string, o: DiffOptions): { a: InlinePart[]; b: InlinePart[] } {
  const ta = tokenize(a)
  const tb = tokenize(b)
  const ka = ta.map((x) => keyOf(x, o))
  const kb = tb.map((x) => keyOf(x, o))
  const edits = myers(ta.length, tb.length, (i, j) => ka[i] === kb[j])
  const pa: InlinePart[] = []
  const pb: InlinePart[] = []
  const push = (list: InlinePart[], text: string, changed: boolean) => {
    const last = list[list.length - 1]
    if (last && last.changed === changed) last.text += text
    else list.push({ text, changed })
  }
  for (const e of edits) {
    if (e.op === 'equal') {
      push(pa, ta[e.ai!], false)
      push(pb, tb[e.bi!], false)
    } else if (e.op === 'delete') push(pa, ta[e.ai!], true)
    else push(pb, tb[e.bi!], true)
  }
  return { a: pa, b: pb }
}

export function diffText(left: string, right: string, o: DiffOptions): DiffResult {
  const a = splitLines(left)
  const b = splitLines(right)
  const ka = a.map((l) => keyOf(l, o))
  const kb = b.map((l) => keyOf(l, o))
  const edits = myers(a.length, b.length, (i, j) => ka[i] === kb[j])

  const rows: DiffRow[] = []
  let added = 0
  let removed = 0
  let unchanged = 0
  let i = 0
  while (i < edits.length) {
    const e = edits[i]
    if (e.op === 'equal') {
      rows.push({ kind: 'equal', a: e.ai!, b: e.bi!, text: a[e.ai!], textB: b[e.bi!] })
      unchanged++
      i++
      continue
    }
    // Gom một khối thay đổi liền nhau, rồi ghép cặp dòng xoá/thêm để tô phần khác trong dòng
    const dels: number[] = []
    const ins: number[] = []
    while (i < edits.length && edits[i].op !== 'equal') {
      const x = edits[i]
      if (x.op === 'delete') dels.push(x.ai!)
      else ins.push(x.bi!)
      i++
    }
    removed += dels.length
    added += ins.length
    const pairs = Math.min(dels.length, ins.length)
    const inline = Array.from({ length: pairs }, (_, p) =>
      a[dels[p]].length + b[ins[p]].length < 4000 ? inlineDiff(a[dels[p]], b[ins[p]], o) : undefined,
    )
    dels.forEach((ai, p) => rows.push({ kind: 'delete', a: ai, text: a[ai], parts: inline[p]?.a }))
    ins.forEach((bi, p) => rows.push({ kind: 'insert', b: bi, text: b[bi], parts: inline[p]?.b }))
  }
  return { rows, added, removed, unchanged }
}

export interface SideRow {
  left?: { n: number; text: string; kind: 'equal' | 'delete'; parts?: InlinePart[] }
  right?: { n: number; text: string; kind: 'equal' | 'insert'; parts?: InlinePart[] }
}

/** Xếp kết quả thành hai cột: dòng xoá và dòng thêm của cùng một khối nằm cạnh nhau. */
export function sideBySide(rows: DiffRow[]): SideRow[] {
  const out: SideRow[] = []
  let i = 0
  while (i < rows.length) {
    const r = rows[i]
    if (r.kind === 'equal') {
      out.push({ left: { n: r.a + 1, text: r.text, kind: 'equal' }, right: { n: r.b + 1, text: r.textB, kind: 'equal' } })
      i++
      continue
    }
    const dels: Extract<DiffRow, { kind: 'delete' }>[] = []
    const ins: Extract<DiffRow, { kind: 'insert' }>[] = []
    while (i < rows.length && rows[i].kind !== 'equal') {
      const x = rows[i]
      if (x.kind === 'delete') dels.push(x)
      else if (x.kind === 'insert') ins.push(x)
      i++
    }
    for (let k = 0; k < Math.max(dels.length, ins.length); k++) {
      const d = dels[k]
      const n = ins[k]
      out.push({
        left: d && { n: d.a + 1, text: d.text, kind: 'delete', parts: d.parts },
        right: n && { n: n.b + 1, text: n.text, kind: 'insert', parts: n.parts },
      })
    }
  }
  return out
}
