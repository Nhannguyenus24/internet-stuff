/**
 * Chữ kiểu bằng ký tự Unicode (Mathematical Alphanumeric Symbols, chữ khoanh tròn, toàn khổ…).
 * Chữ tiếng Việt có dấu không có bản "kiểu" riêng: ta tách dấu (NFD), đổi kiểu chữ cái gốc rồi giữ nguyên
 * dấu kết hợp phía sau — đa số phông hiện được, vài phông đặt dấu hơi lệch.
 */

export type StyleId =
  | 'bold'
  | 'italic'
  | 'boldItalic'
  | 'script'
  | 'boldScript'
  | 'fraktur'
  | 'boldFraktur'
  | 'doubleStruck'
  | 'sans'
  | 'sansBold'
  | 'sansItalic'
  | 'monospace'
  | 'circled'
  | 'circledNegative'
  | 'squared'
  | 'squaredNegative'
  | 'fullwidth'
  | 'smallCaps'
  | 'upsideDown'
  | 'strike'
  | 'underline'
  | 'doubleUnderline'
  | 'overline'
  | 'slash'

type Mapper = (ch: string) => string | undefined

const A = 65
const a = 97
const ZERO = 48

/** Bảng chữ trong khối Mathematical Alphanumeric: điểm bắt đầu cho A, a, 0 + các "lỗ" đã có ký tự riêng từ trước. */
function mathAlpha(upper: number, lower: number, digit?: number, holes: Record<string, string> = {}): Mapper {
  return (ch) => {
    if (holes[ch]) return holes[ch]
    const c = ch.codePointAt(0)!
    if (c >= A && c <= A + 25) return String.fromCodePoint(upper + c - A)
    if (c >= a && c <= a + 25) return String.fromCodePoint(lower + c - a)
    if (digit !== undefined && c >= ZERO && c <= ZERO + 9) return String.fromCodePoint(digit + c - ZERO)
    return undefined
  }
}

/** Chỉ có chữ hoa (🅐, 🄰, 🅰): chữ thường được đổi sang chữ hoa trước. */
function upperOnly(start: number): Mapper {
  return (ch) => {
    const c = ch.toUpperCase().codePointAt(0)!
    if (ch.length === 1 && c >= A && c <= A + 25) return String.fromCodePoint(start + c - A)
    return undefined
  }
}

const fromTable =
  (table: string, chars = 'abcdefghijklmnopqrstuvwxyz'): Mapper =>
  (ch) => {
    const i = chars.indexOf(ch)
    return i >= 0 ? Array.from(table)[i] : undefined
  }

const SMALL_CAPS = fromTable('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ')

const FLIP: Record<string, string> = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ',
  n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: 'ꓭ', C: 'Ɔ', D: 'ꓷ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '˥', M: 'W',
  N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ꓤ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0',
  '.': '˙', ',': "'", "'": ',', '"': '„', '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[',
  '{': '}', '}': '{', '<': '>', '>': '<', _: '‾', '&': '⅋', ';': '؛',
}

const CIRCLED: Mapper = (ch) => {
  const c = ch.codePointAt(0)!
  if (c >= A && c <= A + 25) return String.fromCodePoint(0x24b6 + c - A)
  if (c >= a && c <= a + 25) return String.fromCodePoint(0x24d0 + c - a)
  if (ch === '0') return '⓪'
  if (c >= ZERO + 1 && c <= ZERO + 9) return String.fromCodePoint(0x2460 + c - ZERO - 1)
  return undefined
}

const FULLWIDTH: Mapper = (ch) => {
  const c = ch.codePointAt(0)!
  if (ch === ' ') return '　'
  if (c >= 0x21 && c <= 0x7e) return String.fromCodePoint(c + 0xfee0)
  return undefined
}

const MAPPERS: Partial<Record<StyleId, Mapper>> = {
  bold: mathAlpha(0x1d400, 0x1d41a, 0x1d7ce),
  italic: mathAlpha(0x1d434, 0x1d44e, undefined, { h: 'ℎ' }),
  boldItalic: mathAlpha(0x1d468, 0x1d482),
  script: mathAlpha(0x1d49c, 0x1d4b6, undefined, {
    B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ',
  }),
  boldScript: mathAlpha(0x1d4d0, 0x1d4ea),
  fraktur: mathAlpha(0x1d504, 0x1d51e, undefined, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }),
  boldFraktur: mathAlpha(0x1d56c, 0x1d586),
  doubleStruck: mathAlpha(0x1d538, 0x1d552, 0x1d7d8, {
    C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ',
  }),
  sans: mathAlpha(0x1d5a0, 0x1d5ba, 0x1d7e2),
  sansBold: mathAlpha(0x1d5d4, 0x1d5ee, 0x1d7ec),
  sansItalic: mathAlpha(0x1d608, 0x1d622),
  monospace: mathAlpha(0x1d670, 0x1d68a, 0x1d7f6),
  circled: CIRCLED,
  circledNegative: upperOnly(0x1f150),
  squared: upperOnly(0x1f130),
  squaredNegative: upperOnly(0x1f170),
  fullwidth: FULLWIDTH,
  smallCaps: (ch) => SMALL_CAPS(ch.toLowerCase()),
}

const COMBINING: Partial<Record<StyleId, string>> = {
  strike: '̶',
  underline: '̲',
  doubleUnderline: '̳',
  overline: '̅',
  slash: '̸',
}

const isMark = (cp: string) => /\p{M}/u.test(cp)

/** Tách thành cụm "chữ cái gốc + các dấu kết hợp" (sau NFD). */
function clusters(text: string): { base: string; marks: string }[] {
  const out: { base: string; marks: string }[] = []
  for (const cp of Array.from(text.normalize('NFD'))) {
    if (isMark(cp) && out.length) out[out.length - 1].marks += cp
    else out.push({ base: cp, marks: '' })
  }
  return out
}

export function stylize(text: string, style: StyleId): string {
  if (!text) return ''
  const mark = COMBINING[style]
  if (mark) {
    return clusters(text)
      .map((c) => (/\s/.test(c.base) ? c.base : c.base + c.marks + mark))
      .join('')
  }
  if (style === 'upsideDown') {
    // Đảo ngược thứ tự từng cụm (giữ dấu đi cùng chữ của nó) rồi lật từng chữ
    return clusters(text)
      .reverse()
      .map((c) => (FLIP[c.base] ?? c.base) + c.marks)
      .join('')
  }
  const map = MAPPERS[style]!
  return clusters(text)
    .map((c) => {
      const styled = map(c.base)
      // Không có bản kiểu (đ, chữ Hán, dấu câu…) → giữ nguyên chữ dựng sẵn như gốc
      return styled === undefined ? (c.base + c.marks).normalize('NFC') : styled + c.marks
    })
    .join('')
}

export const STYLE_IDS: StyleId[] = [
  'bold',
  'italic',
  'boldItalic',
  'sans',
  'sansBold',
  'sansItalic',
  'script',
  'boldScript',
  'fraktur',
  'boldFraktur',
  'doubleStruck',
  'monospace',
  'circled',
  'circledNegative',
  'squared',
  'squaredNegative',
  'fullwidth',
  'smallCaps',
  'upsideDown',
  'strike',
  'underline',
  'doubleUnderline',
  'overline',
  'slash',
]
