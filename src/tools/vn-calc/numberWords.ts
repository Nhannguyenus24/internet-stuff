/**
 * Đọc số thành chữ tiếng Việt (và tiếng Anh). Dùng chuỗi chữ số + BigInt nên không mất chính xác với số rất lớn.
 *
 * Quy tắc tiếng Việt:
 *  - hàng chục 0 (có hàng trăm đứng trước): "linh" hoặc "lẻ" — 105 = một trăm linh năm
 *  - hàng chục 1: "mười"; hàng chục ≥ 2: "… mươi"
 *  - đơn vị 1 sau "mươi": "mốt" (21 = hai mươi mốt); sau "mười" vẫn là "một" (11 = mười một)
 *  - đơn vị 5 sau "mười"/"mươi": "lăm" (hoặc "nhăm" sau "mươi" nếu chọn); sau "linh" vẫn là "năm"
 *  - đơn vị 4 sau "mươi": "bốn" (hoặc "tư" nếu chọn)
 *  - nhóm không đứng đầu mà hàng trăm = 0: "không trăm" (1.050 = một nghìn không trăm năm mươi)
 *  - nhóm toàn số 0 thì bỏ qua; "tỷ" lặp lại cho số lớn hơn: 10^12 = một nghìn tỷ, 10^18 = một tỷ tỷ
 */

export interface VnOptions {
  /** "linh" (mặc định, miền Bắc) hay "lẻ" (miền Nam) */
  zeroTens: 'linh' | 'lẻ'
  /** "nghìn" hay "ngàn" */
  thousand: 'nghìn' | 'ngàn'
  /** 25 = "hai mươi lăm" hay "hai mươi nhăm" */
  five: 'lăm' | 'nhăm'
  /** 24 = "hai mươi bốn" hay "hai mươi tư" */
  four: 'bốn' | 'tư'
}

export const DEFAULT_VN: VnOptions = { zeroTens: 'linh', thousand: 'nghìn', five: 'lăm', four: 'bốn' }

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

export interface ParsedNumber {
  negative: boolean
  /** Phần nguyên, không có số 0 ở đầu ("0" nếu bằng 0) */
  int: string
  /** Phần thập phân, đã bỏ số 0 ở cuối */
  frac: string
}

/** Số chữ số phần nguyên tối đa (10^33 − 1 — đủ cho cả tên tiếng Anh tới "decillion"). */
export const MAX_INT_DIGITS = 33
export const MAX_FRAC_DIGITS = 20

/**
 * Đọc số người dùng gõ theo kiểu Việt Nam lẫn quốc tế:
 * "1.234.567", "1 234 567", "1,234,567.5", "1.234,5", "12,5" (phẩy = thập phân), "1.500" (một dấu chấm + đúng 3 số = nghìn).
 */
export function parseNumberText(raw: string): ParsedNumber | 'invalid' | 'too-long' | null {
  let s = raw.trim().replace(/[\s_ ']/g, '').replace(/[−–]/g, '-')
  if (s === '') return null
  let negative = false
  if (/^[+-]/.test(s)) {
    negative = s[0] === '-'
    s = s.slice(1)
  }
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return 'invalid'
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  let intPart = s
  let fracPart = ''
  if (lastComma !== -1 && lastDot !== -1) {
    // Có cả hai dấu: dấu đứng sau cùng là dấu thập phân, dấu kia là phân cách nghìn
    const [dec, group] = lastComma > lastDot ? [',', '.'] : ['.', ',']
    const i = s.lastIndexOf(dec)
    if (s.slice(0, i).includes(dec)) return 'invalid'
    intPart = s.slice(0, i).split(group).join('')
    fracPart = s.slice(i + 1)
  } else if (lastComma !== -1 || lastDot !== -1) {
    const sep = lastComma !== -1 ? ',' : '.'
    const pieces = s.split(sep)
    // Nhiều dấu → phân cách nghìn. Một dấu chấm + đúng 3 số → nghìn (kiểu Việt Nam). Một dấu phẩy → thập phân.
    if (pieces.length > 2 || (sep === '.' && pieces[1].length === 3)) {
      if (!pieces.slice(1).every((g) => g.length === 3)) return 'invalid'
      intPart = pieces.join('')
    } else {
      intPart = pieces[0]
      fracPart = pieces[1]
    }
  }
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) return 'invalid'
  const int = intPart.replace(/^0+/, '') || '0'
  const frac = fracPart.replace(/0+$/, '')
  if (int.length > MAX_INT_DIGITS || frac.length > MAX_FRAC_DIGITS) return 'too-long'
  return { negative: negative && (int !== '0' || frac !== ''), int, frac }
}

/** Đọc một nhóm 3 chữ số. `full`: nhóm không đứng đầu — đọc cả "không trăm". */
function readTriple(n: number, full: boolean, o: VnOptions): string[] {
  const h = Math.floor(n / 100)
  const tens = Math.floor(n / 10) % 10
  const u = n % 10
  const out: string[] = []
  const hasHundred = full || h > 0
  if (hasHundred) out.push(DIGITS[h], 'trăm')
  if (tens === 0) {
    if (u > 0) {
      if (hasHundred) out.push(o.zeroTens)
      out.push(DIGITS[u])
    }
  } else if (tens === 1) {
    out.push('mười')
    if (u === 5) out.push('lăm')
    else if (u > 0) out.push(DIGITS[u])
  } else {
    out.push(DIGITS[tens], 'mươi')
    if (u === 1) out.push('mốt')
    else if (u === 4) out.push(o.four)
    else if (u === 5) out.push(o.five)
    else if (u > 0) out.push(DIGITS[u])
  }
  return out
}

/** Đọc số < 10^9. `full`: đây là phần sau "tỷ" nên nhóm đầu cũng đọc đủ 3 chữ số. */
function readBelowBillion(n: number, full: boolean, o: VnOptions): string[] {
  const groups = [Math.floor(n / 1e6), Math.floor(n / 1e3) % 1000, n % 1000]
  const names = ['triệu', o.thousand, '']
  const out: string[] = []
  let started = full
  groups.forEach((g, i) => {
    if (g === 0) return
    out.push(...readTriple(g, started, o))
    if (names[i]) out.push(names[i])
    started = true
  })
  return out
}

const BILLION = 1_000_000_000n

function readInteger(n: bigint, o: VnOptions): string[] {
  if (n < BILLION) return readBelowBillion(Number(n), false, o)
  const high = n / BILLION
  const low = Number(n % BILLION)
  const out = [...readInteger(high, o), 'tỷ']
  if (low > 0) out.push(...readBelowBillion(low, true, o))
  return out
}

/**
 * Phần sau dấu phẩy: ngắn thì đọc như một số (3,14 = ba phẩy mười bốn; 1,05 = một phẩy không năm),
 * dài thì đọc từng chữ số (3,14159 = ba phẩy một bốn một năm chín).
 */
function readFraction(frac: string, o: VnOptions): string[] {
  const zeros = frac.match(/^0*/)![0].length
  const rest = frac.slice(zeros)
  if (rest.length <= (zeros ? 2 : 3)) return [...Array<string>(zeros).fill('không'), ...readBelowBillion(Number(rest), false, o)]
  return frac.split('').map((d) => DIGITS[Number(d)])
}

export type MoneySuffix = 'none' | 'dong' | 'dong-chan'

export function capitalize(s: string): string {
  return s ? s[0].toLocaleUpperCase('vi') + s.slice(1) : s
}

export function toVietnameseWords(p: ParsedNumber, o: VnOptions = DEFAULT_VN, suffix: MoneySuffix = 'none'): string {
  const words: string[] = []
  if (p.negative) words.push('âm')
  const int = BigInt(p.int)
  words.push(...(int === 0n ? ['không'] : readInteger(int, o)))
  if (p.frac) words.push('phẩy', ...readFraction(p.frac, o))
  if (suffix === 'dong') words.push('đồng')
  if (suffix === 'dong-chan') words.push(p.frac ? 'đồng' : 'đồng chẵn')
  return capitalize(words.join(' '))
}

// ---------- Tiếng Anh (thang ngắn, kiểu Mỹ) ----------

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
]
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const EN_SCALES = [
  '', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion',
  'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion',
]

function enTriple(n: number): string {
  const h = Math.floor(n / 100)
  const r = n % 100
  const parts: string[] = []
  if (h) parts.push(`${EN_ONES[h]} hundred`)
  if (r) parts.push(r < 20 ? EN_ONES[r] : EN_TENS[Math.floor(r / 10)] + (r % 10 ? `-${EN_ONES[r % 10]}` : ''))
  return parts.join(' ')
}

export function toEnglishWords(p: ParsedNumber, suffix: MoneySuffix = 'none'): string {
  const words: string[] = []
  if (p.negative) words.push('minus')
  if (p.int === '0') words.push('zero')
  else {
    const groups: number[] = []
    for (let end = p.int.length; end > 0; end -= 3) groups.unshift(Number(p.int.slice(Math.max(0, end - 3), end)))
    groups.forEach((g, i) => {
      if (!g) return
      const scale = EN_SCALES[groups.length - 1 - i]
      words.push(enTriple(g) + (scale ? ` ${scale}` : ''))
    })
  }
  if (p.frac) words.push('point', ...p.frac.split('').map((d) => EN_ONES[Number(d)]))
  if (suffix !== 'none') words.push('dong')
  return capitalize(words.join(' '))
}

/** Hiển thị lại số đã hiểu theo kiểu Việt Nam: 1.234.567,89 */
export function formatParsed(p: ParsedNumber): string {
  const int = p.int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return (p.negative ? '−' : '') + int + (p.frac ? `,${p.frac}` : '')
}
