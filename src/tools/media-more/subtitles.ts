/**
 * Đọc / ghi phụ đề SRT, WebVTT, ASS/SSA ở mức cơ bản (thời gian + chữ).
 * Chữ của mỗi câu giữ các thẻ <i>, <b>, <u> kiểu SRT; xuống dòng là "\n".
 */

export type SubFormat = 'srt' | 'vtt' | 'ass'

export interface Cue {
  /** mili-giây */
  start: number
  end: number
  text: string
}

export interface ParseResult {
  cues: Cue[]
  format: SubFormat
  /** Số khối không đọc được (bị bỏ qua) */
  skipped: number
}

/** Đoán định dạng theo nội dung. */
export function detectFormat(text: string): SubFormat {
  const head = text.replace(/^﻿/, '').trimStart()
  if (/^WEBVTT/.test(head)) return 'vtt'
  if (/^\[Script Info\]/im.test(head) || /^\s*Dialogue:/m.test(text)) return 'ass'
  return 'srt'
}

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,:](\d{1,3}))?`
const TIMING = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`)

function ms(h: string | undefined, m: string, s: string, frac: string | undefined): number {
  const f = frac ? Number(frac.padEnd(3, '0').slice(0, 3)) : 0
  return ((Number(h ?? 0) * 60 + Number(m)) * 60 + Number(s)) * 1000 + f
}

function parseTiming(line: string): { start: number; end: number } | null {
  const m = TIMING.exec(line)
  if (!m) return null
  return { start: ms(m[1], m[2], m[3], m[4]), end: ms(m[5], m[6], m[7], m[8]) }
}

/** Gom dòng thành các khối cách nhau bởi dòng trống. */
function blocks(text: string): string[][] {
  const out: string[][] = []
  let cur: string[] = []
  for (const line of text.replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
    if (line.trim() === '') {
      if (cur.length) out.push(cur)
      cur = []
    } else cur.push(line)
  }
  if (cur.length) out.push(cur)
  return out
}

function parseSrt(text: string): ParseResult {
  const cues: Cue[] = []
  let skipped = 0
  let last: Cue | null = null
  for (const block of blocks(text)) {
    const at = block.findIndex((l) => TIMING.test(l))
    if (at < 0 || at > 1) {
      // Không có dòng thời gian: có thể là câu bị ngắt bởi một dòng trống thừa — nối vào câu trước
      if (last && at < 0 && !/^\d+$/.test(block[0].trim())) last.text += `\n${block.join('\n')}`
      else skipped++
      continue
    }
    const tm = parseTiming(block[at])!
    last = { ...tm, text: block.slice(at + 1).join('\n') }
    cues.push(last)
  }
  return { cues, format: 'srt', skipped }
}

/** Bỏ các thẻ chỉ có trong WebVTT (giọng nói, lớp, mốc thời gian trong câu, ruby), giữ i/b/u. */
function cleanVttText(s: string): string {
  return s
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>/g, '')
    .replace(/<\/?(?:v|c|lang|ruby|rt)(?:[.\s][^>]*)?>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

function parseVtt(text: string): ParseResult {
  const cues: Cue[] = []
  let skipped = 0
  for (const block of blocks(text)) {
    const first = block[0].trim()
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(first)) continue
    const at = block.findIndex((l) => TIMING.test(l))
    if (at < 0 || at > 1) {
      skipped++
      continue
    }
    const tm = parseTiming(block[at])!
    cues.push({ ...tm, text: cleanVttText(block.slice(at + 1).join('\n')) })
  }
  return { cues, format: 'vtt', skipped }
}

/** Chữ trong ASS → chữ kiểu SRT: {\i1} → <i>, \N → xuống dòng, bỏ các lệnh định dạng khác. */
export function assTextToPlain(s: string): string {
  return s
    .replace(/\{([^}]*)\}/g, (_, tags: string) => {
      let out = ''
      for (const m of tags.matchAll(/\\([ibu])([01])(?![0-9])/g)) out += m[2] === '1' ? `<${m[1]}>` : `</${m[1]}>`
      return out
    })
    .replace(/\\N/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\h/g, ' ')
}

function parseAss(text: string): ParseResult {
  const cues: Cue[] = []
  let skipped = 0
  let inEvents = false
  let fields = ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text']
  for (const raw of text.replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (/^\[.*\]$/.test(line)) {
      inEvents = /^\[Events\]$/i.test(line)
      continue
    }
    if (!inEvents) continue
    if (/^Format:/i.test(line)) {
      fields = line.slice(7).split(',').map((f) => f.trim().toLowerCase())
      continue
    }
    if (!/^Dialogue:/i.test(line)) continue
    const parts = line.slice(9).split(',')
    const n = fields.length
    if (parts.length < n) {
      skipped++
      continue
    }
    const values = [...parts.slice(0, n - 1), parts.slice(n - 1).join(',')]
    const get = (k: string) => values[fields.indexOf(k)]?.trim() ?? ''
    const s = /^(\d+):(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/.exec(get('start'))
    const e = /^(\d+):(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/.exec(get('end'))
    if (!s || !e) {
      skipped++
      continue
    }
    // Phần lẻ của ASS là phần trăm giây (2 chữ số)
    const frac = (f?: string) => (f ? Math.round(Number(`0.${f}`) * 1000) : 0)
    const start = ((Number(s[1]) * 60 + Number(s[2])) * 60 + Number(s[3])) * 1000 + frac(s[4])
    const end = ((Number(e[1]) * 60 + Number(e[2])) * 60 + Number(e[3])) * 1000 + frac(e[4])
    const textField = values[fields.indexOf('text')] ?? values[values.length - 1]
    cues.push({ start, end, text: assTextToPlain(textField) })
  }
  cues.sort((a, b) => a.start - b.start)
  return { cues, format: 'ass', skipped }
}

export function parseSubtitles(text: string, format: SubFormat = detectFormat(text)): ParseResult {
  if (format === 'vtt') return parseVtt(text)
  if (format === 'ass') return parseAss(text)
  return parseSrt(text)
}

/* ---------- Ghi ---------- */

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** ms → "HH:MM:SS,mmm" (SRT) hoặc "HH:MM:SS.mmm" (VTT) */
export function formatTimestamp(t: number, sep: ',' | '.' = ','): string {
  const v = Math.max(0, Math.round(t))
  const h = Math.floor(v / 3600000)
  const m = Math.floor((v % 3600000) / 60000)
  const s = Math.floor((v % 60000) / 1000)
  return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(v % 1000, 3)}`
}

/** ms → "H:MM:SS.cc" (ASS) */
function assTime(t: number): string {
  const cs = Math.max(0, Math.round(t / 10))
  const h = Math.floor(cs / 360000)
  const m = Math.floor((cs % 360000) / 6000)
  const s = Math.floor((cs % 6000) / 100)
  return `${h}:${pad(m)}:${pad(s)}.${pad(cs % 100)}`
}

function toSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${formatTimestamp(c.start)} --> ${formatTimestamp(c.end)}\n${c.text}\n`).join('\n')
}

function vttEscape(s: string): string {
  // Giữ các thẻ <i> <b> <u> hợp lệ; mọi dấu < khác và & phải viết dạng thực thể
  return s
    .replace(/&(?![a-z]+;|#\d+;)/gi, '&amp;')
    .replace(/<(?!\/?[ibu]>)/g, '&lt;')
    .replace(/-->/g, '--&gt;')
}

function toVtt(cues: Cue[]): string {
  const body = cues
    .map((c) => `${formatTimestamp(c.start, '.')} --> ${formatTimestamp(c.end, '.')}\n${vttEscape(stripUnsupported(c.text))}\n`)
    .join('\n')
  return `WEBVTT\n\n${body}`
}

/** VTT không có <font>; bỏ mọi thẻ trừ i/b/u. */
function stripUnsupported(s: string): string {
  return s.replace(/<\/?(?![ibu]>)[a-z][^>]*>/gi, '')
}

function plainToAss(s: string): string {
  return stripUnsupported(s)
    .replace(/<([ibu])>/g, '{\\$11}')
    .replace(/<\/([ibu])>/g, '{\\$10}')
    .replace(/\r?\n/g, '\\N')
}

function toAss(cues: Cue[]): string {
  const head = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1920',
    'PlayResY: 1080',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,50,1',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ]
  const lines = cues.map((c) => `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Default,,0,0,0,,${plainToAss(c.text)}`)
  return `${[...head, ...lines].join('\n')}\n`
}

export function serialize(cues: Cue[], format: SubFormat): string {
  if (format === 'vtt') return toVtt(cues)
  if (format === 'ass') return toAss(cues)
  return toSrt(cues)
}

export const MIME: Record<SubFormat, string> = {
  srt: 'application/x-subrip;charset=utf-8',
  vtt: 'text/vtt;charset=utf-8',
  ass: 'text/x-ssa;charset=utf-8',
}

/* ---------- Chỉnh sửa ---------- */

/** Bỏ mọi thẻ HTML và lệnh ASS còn sót. */
export function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '')
}

export interface Adjust {
  /** Dời toàn bộ (ms, có thể âm) */
  shift: number
  /** Nhân mọi mốc thời gian với hệ số này (đổi khung hình/giây) — áp dụng trước khi dời */
  factor: number
  stripTags: boolean
  /** Sắp theo thời gian bắt đầu, bỏ câu rỗng / thời lượng ≤ 0 */
  cleanup: boolean
}

export interface AdjustResult {
  cues: Cue[]
  /** Số câu bị bỏ vì rơi hẳn về trước 0 hoặc rỗng */
  dropped: number
}

export function adjust(cues: Cue[], a: Adjust): AdjustResult {
  let dropped = 0
  const out: Cue[] = []
  for (const c of cues) {
    let start = Math.round(c.start * a.factor + a.shift)
    const end = Math.round(c.end * a.factor + a.shift)
    if (end <= 0) {
      dropped++
      continue
    }
    if (start < 0) start = 0
    let text = a.stripTags ? stripTags(c.text) : c.text
    if (a.cleanup) {
      text = text
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.trim() !== '')
        .join('\n')
      if (text === '' || end <= start) {
        dropped++
        continue
      }
    }
    out.push({ start, end, text })
  }
  if (a.cleanup) out.sort((x, y) => x.start - y.start || x.end - y.end)
  return { cues: out, dropped }
}

/** Đọc "-1500", "+2.5s", "1:02.5", "-00:00:01,200" → ms; NaN nếu sai. */
export function parseOffset(text: string): number {
  const s = text.trim().replace(/\s+/g, '')
  const m = /^([+-]?)(.*?)(ms|s)?$/i.exec(s)
  if (!m || m[2] === '') return NaN
  const sign = m[1] === '-' ? -1 : 1
  const body = m[2].replace(',', '.')
  if (/^\d+(\.\d+)?$/.test(body)) {
    const n = Number(body)
    return sign * (m[3]?.toLowerCase() === 's' ? n * 1000 : n)
  }
  if (m[3]) return NaN
  if (!/^(\d+:){1,2}\d+(\.\d+)?$/.test(body)) return NaN
  return sign * Math.round(body.split(':').reduce((acc, p) => acc * 60 + Number(p), 0) * 1000)
}

/* ---------- Đọc file ---------- */

/** Giải mã file phụ đề: UTF-8 (có/không BOM), UTF-16 theo BOM; không phải UTF-8 thì thử bảng mã đã chọn. */
export function decodeSubtitle(bytes: Uint8Array, fallback = 'windows-1258'): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '')
  } catch {
    return new TextDecoder(fallback).decode(bytes).normalize('NFC')
  }
}
