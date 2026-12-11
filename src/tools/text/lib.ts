// Logic thuần cho nhóm Văn bản — không phụ thuộc DOM/React.

const wordSeg = new Intl.Segmenter('vi', { granularity: 'word' })
const sentenceSeg = new Intl.Segmenter('vi', { granularity: 'sentence' })
const graphemeSeg = new Intl.Segmenter('vi', { granularity: 'grapheme' })

export function words(text: string): string[] {
  const out: string[] = []
  for (const s of wordSeg.segment(text)) if (s.isWordLike) out.push(s.segment)
  return out
}

export function graphemeCount(text: string): number {
  let n = 0
  for (const _ of graphemeSeg.segment(text)) n++
  return n
}

export function lineCount(text: string): number {
  return text === '' ? 0 : text.split(/\r\n|\r|\n/).length
}

// Từ quá phổ biến, bỏ khỏi bảng "từ khoá hay gặp"
const STOPWORDS = new Set(
  (
    'và là của có cho các một những được trong với không này đã để khi thì mà ở ra về như cũng đó nên rất lại ' +
    'vào còn hay từ đến sẽ bị tôi bạn anh chị em nó họ ta chúng người gì nào đang vì nếu nhưng theo trên dưới ' +
    'the a an and or of to in is are was were be been it this that for on with as at by from not but have has ' +
    'had you your we our they their he she his her its i me my so if do does did can will would there what'
  ).split(' '),
)

export interface WordStats {
  words: number
  characters: number
  charactersNoSpaces: number
  sentences: number
  paragraphs: number
  lines: number
  /** phút, 200 từ/phút */
  readingMinutes: number
  /** phút, 130 từ/phút */
  speakingMinutes: number
  top: { word: string; count: number }[]
}

export function wordStats(text: string, topN = 10): WordStats {
  const ws = words(text)
  let sentences = 0
  for (const s of sentenceSeg.segment(text)) if (/[\p{L}\p{N}]/u.test(s.segment)) sentences++
  const paragraphs = text.split(/(?:\r\n|\r|\n)\s*(?:\r\n|\r|\n)/).filter((p) => p.trim() !== '').length
  const freq = new Map<string, number>()
  for (const w of ws) {
    const k = w.toLocaleLowerCase('vi').normalize('NFC')
    if (k.length < 2 || STOPWORDS.has(k) || /^[\p{N}.,]+$/u.test(k)) continue
    freq.set(k, (freq.get(k) ?? 0) + 1)
  }
  const top = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
    .slice(0, topN)
    .map(([word, count]) => ({ word, count }))
  return {
    words: ws.length,
    characters: graphemeCount(text),
    charactersNoSpaces: graphemeCount(text.replace(/\s/gu, '')),
    sentences,
    paragraphs,
    lines: lineCount(text),
    readingMinutes: ws.length / 200,
    speakingMinutes: ws.length / 130,
    top,
  }
}

export interface CharStats {
  graphemes: number
  graphemesNoSpaces: number
  codePoints: number
  utf16: number
  utf8Bytes: number
  letters: number
  digits: number
  whitespace: number
  punctuation: number
  symbols: number
  emoji: number
  lines: number
}

const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0

export function charStats(text: string): CharStats {
  return {
    graphemes: graphemeCount(text),
    graphemesNoSpaces: graphemeCount(text.replace(/\s/gu, '')),
    codePoints: [...text].length,
    utf16: text.length,
    utf8Bytes: new TextEncoder().encode(text).length,
    // NFC để chữ có dấu tổ hợp (a + ◌́) chỉ tính là một chữ cái
    letters: count(text.normalize('NFC'), /\p{L}/gu),
    digits: count(text, /\p{Nd}/gu),
    whitespace: count(text, /\s/gu),
    punctuation: count(text, /\p{P}/gu),
    symbols: count(text, /\p{S}/gu),
    emoji: count(text, /\p{Extended_Pictographic}/gu),
    lines: lineCount(text),
  }
}

// ───────────────────────── Đổi kiểu chữ ─────────────────────────

export function removeDiacritics(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFC')
}

const up = (s: string) => s.toLocaleUpperCase('vi')
const low = (s: string) => s.toLocaleLowerCase('vi')

function capitalize(word: string): string {
  const [first = '', ...rest] = [...word]
  return up(first) + low(rest.join(''))
}

/** Tách một dòng thành các từ cho camelCase/snake_case…: cắt ở ký tự không phải chữ/số và ranh giới aB, ABc. */
export function splitIdentifier(line: string): string[] {
  return line
    .normalize('NFC')
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
}

const perLine = (text: string, fn: (line: string) => string) =>
  text
    .split('\n')
    .map((l) => (l.trim() === '' ? l : fn(l)))
    .join('\n')

export const CASES = {
  upper: { label: 'CHỮ HOA', fn: (t: string) => up(t) },
  lower: { label: 'chữ thường', fn: (t: string) => low(t) },
  title: {
    label: 'Viết Hoa Mỗi Từ',
    fn: (t: string) => t.normalize('NFC').replace(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’]*/gu, capitalize),
  },
  sentence: {
    label: 'Viết hoa đầu câu',
    fn: (t: string) =>
      low(t.normalize('NFC')).replace(/(^|[.!?…]\s+|\n\s*)(\p{L})/gu, (_, pre: string, ch: string) => pre + up(ch)),
  },
  toggle: {
    label: 'đẢO hOA tHƯỜNG',
    fn: (t: string) =>
      [...t.normalize('NFC')].map((ch) => (ch === low(ch) ? up(ch) : low(ch))).join(''),
  },
  camel: {
    label: 'camelCase',
    fn: (t: string) =>
      perLine(t, (l) =>
        splitIdentifier(l)
          .map((w, i) => (i === 0 ? low(w) : capitalize(w)))
          .join(''),
      ),
  },
  pascal: {
    label: 'PascalCase',
    fn: (t: string) => perLine(t, (l) => splitIdentifier(l).map(capitalize).join('')),
  },
  snake: {
    label: 'snake_case',
    fn: (t: string) => perLine(t, (l) => splitIdentifier(l).map(low).join('_')),
  },
  kebab: {
    label: 'kebab-case',
    fn: (t: string) => perLine(t, (l) => splitIdentifier(l).map(low).join('-')),
  },
  constant: {
    label: 'CONSTANT_CASE',
    fn: (t: string) => perLine(t, (l) => splitIdentifier(l).map(up).join('_')),
  },
  noAccent: { label: 'Bỏ dấu tiếng Việt', fn: removeDiacritics },
} as const

export type CaseId = keyof typeof CASES

// ───────────────────────── Dòng ─────────────────────────

const splitLines = (text: string) => text.split(/\r\n|\r|\n/)

export interface DedupeOptions {
  ignoreCase: boolean
  trim: boolean
  keep: 'first' | 'last'
  dropEmpty: boolean
}

export interface DedupeResult {
  text: string
  total: number
  kept: number
  removedDuplicates: number
  removedEmpty: number
}

export function dedupeLines(text: string, o: DedupeOptions): DedupeResult {
  if (text === '') return { text: '', total: 0, kept: 0, removedDuplicates: 0, removedEmpty: 0 }
  let lines = splitLines(text)
  const total = lines.length
  if (o.trim) lines = lines.map((l) => l.trim())
  let removedEmpty = 0
  if (o.dropEmpty) {
    const before = lines.length
    lines = lines.filter((l) => l.trim() !== '')
    removedEmpty = before - lines.length
  }
  const key = (l: string) => {
    const k = l.normalize('NFC')
    return o.ignoreCase ? k.toLocaleLowerCase('vi') : k
  }
  const seen = new Set<string>()
  const out: string[] = []
  const ordered = o.keep === 'last' ? lines.toReversed() : lines
  for (const l of ordered) {
    const k = key(l)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(l)
  }
  if (o.keep === 'last') out.reverse()
  return {
    text: out.join('\n'),
    total,
    kept: out.length,
    removedDuplicates: lines.length - out.length,
    removedEmpty,
  }
}

export type SortMode = 'az' | 'za' | 'natural' | 'naturalDesc' | 'lengthAsc' | 'lengthDesc' | 'reverse' | 'shuffle'

export const SORT_MODES: Record<SortMode, string> = {
  az: 'A → Z',
  za: 'Z → A',
  natural: 'Số tăng dần',
  naturalDesc: 'Số giảm dần',
  lengthAsc: 'Ngắn → dài',
  lengthDesc: 'Dài → ngắn',
  reverse: 'Đảo ngược thứ tự',
  shuffle: 'Xáo trộn',
}

export interface SortOptions {
  mode: SortMode
  ignoreCase: boolean
  unique: boolean
  dropEmpty: boolean
}

export function sortLines(text: string, o: SortOptions, random: () => number = Math.random): string {
  if (text === '') return ''
  let lines = splitLines(text)
  if (o.dropEmpty) lines = lines.filter((l) => l.trim() !== '')
  if (o.unique) {
    const seen = new Set<string>()
    lines = lines.filter((l) => {
      const k = o.ignoreCase ? l.normalize('NFC').toLocaleLowerCase('vi') : l.normalize('NFC')
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  }
  const sensitivity = o.ignoreCase ? 'accent' : 'variant'
  const alpha = new Intl.Collator('vi', { sensitivity, caseFirst: 'upper' })
  const natural = new Intl.Collator('vi', { sensitivity, numeric: true })
  // Dòng bắt đầu bằng số thì so theo giá trị số (kể cả số âm, thập phân); còn lại so tự nhiên
  const num = (l: string) => {
    const m = /^\s*[-+]?(\d+([.,]\d+)?|[.,]\d+)/.exec(l)
    return m ? Number(m[0].replace(',', '.')) : NaN
  }
  const byNumber = (a: string, b: string) => {
    const x = num(a)
    const y = num(b)
    if (!Number.isNaN(x) && !Number.isNaN(y) && x !== y) return x - y
    if (Number.isNaN(x) !== Number.isNaN(y)) return Number.isNaN(x) ? 1 : -1
    return natural.compare(a, b)
  }
  const len = (l: string) => graphemeCount(l)
  switch (o.mode) {
    case 'az':
      return lines.toSorted(alpha.compare).join('\n')
    case 'za':
      return lines.toSorted((a, b) => alpha.compare(b, a)).join('\n')
    case 'natural':
      return lines.toSorted(byNumber).join('\n')
    case 'naturalDesc':
      return lines.toSorted((a, b) => byNumber(b, a)).join('\n')
    case 'lengthAsc':
      return lines.toSorted((a, b) => len(a) - len(b) || alpha.compare(a, b)).join('\n')
    case 'lengthDesc':
      return lines.toSorted((a, b) => len(b) - len(a) || alpha.compare(a, b)).join('\n')
    case 'reverse':
      return lines.toReversed().join('\n')
    case 'shuffle': {
      const out = [...lines]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out.join('\n')
    }
  }
}

// ───────────────────────── Tìm & thay thế ─────────────────────────

export interface FindOptions {
  regex: boolean
  /** Thay tất cả (g) hay chỉ kết quả đầu tiên */
  all: boolean
  ignoreCase: boolean
  /** m: ^ và $ khớp từng dòng */
  multiline: boolean
  /** s: dấu chấm khớp cả xuống dòng */
  dotAll: boolean
  wholeWord: boolean
}

export interface Segment {
  text: string
  match: boolean
}

export interface FindResult {
  output: string
  count: number
  /** Đoạn văn bản gốc đã đánh dấu chỗ khớp (có thể bị cắt bớt) */
  segments: Segment[]
  /** Phần xem trước bị cắt vì văn bản/kết quả quá nhiều */
  truncated: boolean
  error?: string
}

/** Giới hạn phần xem trước có tô sáng, để trang không bị đơ với văn bản rất lớn. */
export const PREVIEW_MAX_CHARS = 20_000
export const PREVIEW_MAX_MATCHES = 2_000

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function buildRegExp(find: string, o: FindOptions, global: boolean): RegExp {
  let source = o.regex ? find : escapeRegExp(find)
  let flags = (global ? 'g' : '') + (o.ignoreCase ? 'i' : '') + (o.multiline ? 'm' : '') + (o.dotAll ? 's' : '')
  if (o.wholeWord) {
    source = `(?<![\\p{L}\\p{M}\\p{N}_])(?:${source})(?![\\p{L}\\p{M}\\p{N}_])`
    flags += 'u'
  } else if (!o.regex) {
    flags += 'u'
  }
  return new RegExp(source, flags)
}

export function findReplace(text: string, find: string, replacement: string, o: FindOptions): FindResult {
  const empty: FindResult = { output: text, count: 0, segments: [{ text: text.slice(0, PREVIEW_MAX_CHARS), match: false }], truncated: text.length > PREVIEW_MAX_CHARS }
  if (find === '') return empty
  let counter: RegExp
  let replacer: RegExp
  try {
    counter = buildRegExp(find, o, true)
    replacer = buildRegExp(find, o, o.all)
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : String(e) }
  }
  const segments: Segment[] = []
  let count = 0
  let pos = 0
  let truncated = false
  for (const m of text.matchAll(counter)) {
    count++
    if (truncated) continue
    const start = m.index
    if (count > PREVIEW_MAX_MATCHES || start > PREVIEW_MAX_CHARS) {
      truncated = true
      continue
    }
    if (m[0] === '') continue // khớp rỗng: vẫn đếm nhưng không có gì để tô
    if (start > pos) segments.push({ text: text.slice(pos, start), match: false })
    segments.push({ text: m[0], match: true })
    pos = start + m[0].length
  }
  const end = Math.min(text.length, Math.max(pos, PREVIEW_MAX_CHARS))
  if (pos < end) segments.push({ text: text.slice(pos, end), match: false })
  if (end < text.length) truncated = true
  // Chế độ thường: thay đúng nguyên văn (không diễn giải $1, $&)
  const output = o.regex ? text.replace(replacer, replacement) : text.replace(replacer, () => replacement)
  return { output, count, segments, truncated }
}
