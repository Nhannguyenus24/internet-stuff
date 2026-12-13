// Logic thuần cho các công cụ Văn bản mở rộng — không phụ thuộc DOM/React/i18n.
import { removeDiacritics } from '../text/lib.ts'

export { removeDiacritics }

// ───────────────────────── Bỏ dấu / slug ─────────────────────────

export interface StripOptions {
  /** 'text': chỉ bỏ dấu; 'slug': chuỗi dùng cho URL / tên file */
  mode: 'text' | 'slug'
  lowercase: boolean
  separator: string
  /** 0 = không giới hạn */
  maxLength: number
  /** Xử lý từng dòng riêng */
  perLine: boolean
}

export function slugify(s: string, separator: string, lowercase: boolean, maxLength: number): string {
  const words = removeDiacritics(s)
    .replace(/['’`]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => (lowercase ? w.toLowerCase() : w))
  let out = words.join(separator)
  if (maxLength > 0 && out.length > maxLength) {
    // Cắt ở ranh giới từ nếu được, để slug không bị cụt giữa chữ
    let cut = ''
    for (const w of words) {
      const next = cut ? cut + separator + w : w
      if (next.length > maxLength) break
      cut = next
    }
    out = cut || out.slice(0, maxLength)
  }
  return out
}

export function stripText(text: string, o: StripOptions): string {
  const one = (s: string) => {
    if (o.mode === 'slug') return slugify(s, o.separator, o.lowercase, o.maxLength)
    let r = removeDiacritics(s)
    if (o.lowercase) r = r.toLowerCase()
    if (o.maxLength > 0 && r.length > o.maxLength) r = r.slice(0, o.maxLength)
    return r
  }
  if (o.perLine || o.mode === 'slug') return text.split(/\r\n|\r|\n/).map(one).join('\n')
  return one(text)
}

// ───────────────────────── Trích xuất email / link / số điện thoại ─────────────────────────

export interface Extracted {
  /** Giá trị đã chuẩn hoá (bỏ trùng theo giá trị này) */
  value: string
  /** Số lần xuất hiện */
  count: number
}

function tally(items: string[], key: (s: string) => string = (s) => s): Extracted[] {
  const map = new Map<string, Extracted>()
  for (const it of items) {
    const k = key(it)
    const e = map.get(k)
    if (e) e.count++
    else map.set(k, { value: it, count: 1 })
  }
  return [...map.values()]
}

const EMAIL_RE = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu

export function extractEmails(text: string): Extracted[] {
  const found = (text.match(EMAIL_RE) ?? []).map((e) => e.replace(/^[._%+-]+/, ''))
  // Phần tên miền không phân biệt hoa/thường; phần trước @ hầu như cũng vậy trên thực tế
  return tally(found, (e) => e.toLowerCase())
}

const URL_RE = /\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'`{}|\\^]+/giu

/** Bỏ dấu câu dính ở cuối link: "…/trang)." → "…/trang" (giữ ")" nếu link có "(" tương ứng). */
function trimUrl(u: string): string {
  let s = u
  for (;;) {
    const last = s.at(-1) ?? ''
    if (/[.,;:!?'"’”»…]/.test(last)) s = s.slice(0, -1)
    else if (last === ')' && (s.match(/\(/g)?.length ?? 0) < (s.match(/\)/g)?.length ?? 0)) s = s.slice(0, -1)
    else if (last === ']' && !s.includes('[')) s = s.slice(0, -1)
    else return s
  }
}

export function extractUrls(text: string): Extracted[] {
  const found: string[] = []
  for (const m of text.matchAll(URL_RE)) {
    // Bỏ qua "www." nằm trong địa chỉ email
    if (m.index > 0 && text[m.index - 1] === '@') continue
    const u = trimUrl(m[0])
    if (u.length > 4 && !/^(https?|ftp):\/\/$/i.test(u)) found.push(u)
  }
  return tally(found, (u) => u.replace(/\/$/, ''))
}

export type PhoneFormat = 'original' | 'local' | 'e164'

export interface Phone extends Extracted {
  kind: 'vn-mobile' | 'vn-landline' | 'vn-hotline' | 'intl'
}

// Di động 10 số (03x, 05x, 07x, 08x, 09x), cố định 11 số (02x…), cho cả dạng +84 / 84 / (+84)
const SEP = String.raw`(?:[ .\-]|\) ?)?`
const VN_PHONE_RE = new RegExp(
  String.raw`(?<![\d+\w])(?:\(?(?:\+|00)?84\)?[ .\-]?\(?0?|\(?0)(?:[35789](?:${SEP}\d){8}|2(?:${SEP}\d){9})(?!\d)`,
  'g',
)
const VN_HOTLINE_RE = /(?<![\d+\w])1[89]00(?:[ .-]?\d){4}(?:(?:[ .-]?\d){2})?(?!\d)/g
const INTL_RE = /(?<![\w+])(?:\+|\b00)(?!84)[1-9](?:[ .-]?\(?\d\)?){6,13}(?!\d)/g

function formatVn(digits: string, kind: Phone['kind'], format: PhoneFormat, original: string): string {
  if (format === 'original') return original.trim()
  if (kind === 'vn-hotline') return digits
  if (format === 'local') return digits
  return '+84' + digits.slice(1)
}

export function extractPhones(text: string, format: PhoneFormat): Phone[] {
  const out: { value: string; key: string; kind: Phone['kind'] }[] = []
  const taken: [number, number][] = []
  const overlaps = (a: number, b: number) => taken.some(([x, y]) => a < y && b > x)

  for (const m of text.matchAll(VN_PHONE_RE)) {
    let digits = m[0].replace(/\D/g, '')
    if (digits.startsWith('0084')) digits = '0' + digits.slice(4)
    else if (digits.startsWith('84') && digits.length >= 11) digits = '0' + digits.slice(2)
    if (digits.startsWith('00')) digits = digits.slice(1)
    if (!digits.startsWith('0')) digits = '0' + digits
    const kind = digits[1] === '2' ? 'vn-landline' : 'vn-mobile'
    if ((kind === 'vn-mobile' && digits.length !== 10) || (kind === 'vn-landline' && digits.length !== 11)) continue
    taken.push([m.index, m.index + m[0].length])
    out.push({ value: formatVn(digits, kind, format, m[0]), key: digits, kind })
  }
  for (const m of text.matchAll(VN_HOTLINE_RE)) {
    if (overlaps(m.index, m.index + m[0].length)) continue
    const digits = m[0].replace(/\D/g, '')
    taken.push([m.index, m.index + m[0].length])
    out.push({ value: formatVn(digits, 'vn-hotline', format, m[0]), key: digits, kind: 'vn-hotline' })
  }
  for (const m of text.matchAll(INTL_RE)) {
    if (overlaps(m.index, m.index + m[0].length)) continue
    const digits = m[0].replace(/\D/g, '').replace(/^00/, '')
    if (digits.length < 8 || digits.length > 15) continue
    out.push({ value: format === 'original' ? m[0].trim() : '+' + digits, key: '+' + digits, kind: 'intl' })
  }
  const map = new Map<string, Phone>()
  for (const p of out) {
    const e = map.get(p.key)
    if (e) e.count++
    else map.set(p.key, { value: p.value, count: 1, kind: p.kind })
  }
  return [...map.values()]
}

// ───────────────────────── Gộp dòng ─────────────────────────

export interface JoinOptions {
  /** 'all': gộp hết thành một dòng; 'paragraphs': gộp trong từng đoạn, giữ dòng trống giữa các đoạn; 'lines': giữ nguyên dòng */
  mode: 'all' | 'paragraphs' | 'lines'
  separator: string
  trim: boolean
  collapseSpaces: boolean
  removeEmpty: boolean
  /** Nối lại chữ bị ngắt bằng gạch nối cuối dòng ("thông-\ntin" → "thông tin" / "infor-\nmation" → "information") */
  dehyphenate: boolean
  prefix: string
  suffix: string
}

/** "\t", "\n" gõ trong ô dấu ngăn cách → ký tự thật */
export function unescapeSeparator(s: string): string {
  return s.replace(/\\([tn\\])/g, (_, c: string) => (c === 't' ? '\t' : c === 'n' ? '\n' : '\\'))
}

export function joinLines(text: string, o: JoinOptions): string {
  if (text === '') return ''
  const prep = (line: string) => {
    let l = line
    if (o.collapseSpaces) l = l.replace(/[ \t ]+/g, ' ')
    if (o.trim) l = l.trim()
    return l
  }
  const decorate = (lines: string[]) => lines.map((l) => o.prefix + l + o.suffix)
  const joinBlock = (lines: string[]) => {
    let ls = lines.map(prep)
    if (o.removeEmpty || o.mode !== 'lines') ls = ls.filter((l) => l.trim() !== '')
    if (o.dehyphenate && o.mode !== 'lines') {
      const merged: string[] = []
      for (const l of ls) {
        const prev = merged.at(-1)
        if (prev !== undefined && /\p{L}-$/u.test(prev) && /^\p{L}/u.test(l)) merged[merged.length - 1] = prev.slice(0, -1) + l
        else merged.push(l)
      }
      ls = merged
    }
    return decorate(ls)
  }
  const lines = text.split(/\r\n|\r|\n/)
  if (o.mode === 'lines') return joinBlock(lines).join('\n')
  if (o.mode === 'all') return joinBlock(lines).join(o.separator)
  const paragraphs = text
    .split(/(?:\r\n|\r|\n)[ \t]*(?:\r\n|\r|\n)\s*/)
    .map((p) => joinBlock(p.split(/\r\n|\r|\n/)).join(o.separator))
    .filter((p) => p !== '')
  return paragraphs.join('\n\n')
}

// ───────────────────────── Thời gian đọc ─────────────────────────

const wordSeg = new Intl.Segmenter('vi', { granularity: 'word' })
const sentenceSeg = new Intl.Segmenter('vi', { granularity: 'sentence' })

const VI_MARK = /[ăâêôơưđàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i

/** Ước lượng số âm tiết của một từ tiếng Anh. */
export function englishSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!w) return 0
  if (w.length <= 3) return 1
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '').replace(/^y/, '')
  const groups = w.match(/[aeiouy]{1,2}/g)?.length ?? 0
  return Math.max(1, groups)
}

export interface Sentence {
  text: string
  words: number
}

export interface ReadingStats {
  words: number
  /** Tiếng / âm tiết: tiếng Việt mỗi tiếng cách nhau một khoảng trắng; tiếng Anh ước lượng theo nguyên âm */
  syllables: number
  characters: number
  sentences: number
  paragraphs: number
  /** Văn bản có vẻ là tiếng Việt */
  vietnamese: boolean
  avgWordsPerSentence: number
  avgSyllablesPerWord: number
  avgCharsPerWord: number
  longSentences: number
  longest: Sentence[]
  /** Flesch Reading Ease (0–100, chỉ có nghĩa với tiếng Anh) */
  flesch: number
  /** Flesch–Kincaid grade level */
  gradeLevel: number
}

export const LONG_SENTENCE = 25

export function readingStats(text: string): ReadingStats {
  const wordList: string[] = []
  for (const s of wordSeg.segment(text)) if (s.isWordLike) wordList.push(s.segment)
  const words = wordList.length
  const viWords = wordList.filter((w) => VI_MARK.test(w)).length
  const vietnamese = words > 0 && viWords / words > 0.12
  let syllables = 0
  for (const w of wordList) {
    if (VI_MARK.test(w) || vietnamese || /^\p{N}+$/u.test(w)) syllables += 1
    else if (/[a-z]/i.test(w)) syllables += englishSyllables(w)
    else syllables += 1
  }
  const sentences: Sentence[] = []
  for (const s of sentenceSeg.segment(text)) {
    if (!/[\p{L}\p{N}]/u.test(s.segment)) continue
    let n = 0
    for (const w of wordSeg.segment(s.segment)) if (w.isWordLike) n++
    sentences.push({ text: s.segment.trim().replace(/\s+/g, ' '), words: n })
  }
  const paragraphs = text.split(/(?:\r\n|\r|\n)\s*(?:\r\n|\r|\n)/).filter((p) => p.trim() !== '').length
  const letters = wordList.reduce((sum, w) => sum + [...w].length, 0)
  const sc = Math.max(1, sentences.length)
  const wc = Math.max(1, words)
  const asl = words / sc
  const asw = syllables / wc
  return {
    words,
    syllables,
    characters: [...text].length,
    sentences: sentences.length,
    paragraphs,
    vietnamese,
    avgWordsPerSentence: words ? asl : 0,
    avgSyllablesPerWord: words ? asw : 0,
    avgCharsPerWord: words ? letters / wc : 0,
    longSentences: sentences.filter((s) => s.words > LONG_SENTENCE).length,
    longest: [...sentences].sort((a, b) => b.words - a.words).slice(0, 5).filter((s) => s.words > 0),
    flesch: words ? 206.835 - 1.015 * asl - 84.6 * asw : 0,
    gradeLevel: words ? 0.39 * asl + 11.8 * asw - 15.59 : 0,
  }
}
