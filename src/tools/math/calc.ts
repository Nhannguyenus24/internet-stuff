// Máy tính khoa học: tự phân tích cú pháp (recursive descent), không dùng eval.

import { t } from '../../i18n/index.ts'

export class CalcError extends Error {}

export interface CalcContext {
  /** Đơn vị góc cho hàm lượng giác */
  angle: 'deg' | 'rad'
  /** Kết quả trước đó (Ans) */
  ans: number
}

type Token =
  | { t: 'num'; v: number; pos: number }
  | { t: 'id'; v: string; pos: number }
  | { t: 'op'; v: string; pos: number }

const OP_ALIASES: Record<string, string> = { '×': '*', '·': '*', '⋅': '*', x: '*', '÷': '/', ':': '/', '−': '-', '–': '-', '√': 'sqrt' }

function tokenize(src: string): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    if (/[\d.,]/.test(ch)) {
      // Số: chấp nhận dấu phẩy thập phân và dạng 1.5e-3
      const m = /^(\d+[.,]?\d*|[.,]\d+)(e[+-]?\d+)?/i.exec(src.slice(i))
      if (!m) throw new CalcError(t('Số không hợp lệ ở vị trí {position}', { position: i + 1 }))
      out.push({ t: 'num', v: Number(m[0].replace(',', '.')), pos: i })
      i += m[0].length
      continue
    }
    if (ch === 'π') {
      out.push({ t: 'id', v: 'pi', pos: i++ })
      continue
    }
    if (ch === '√') {
      out.push({ t: 'id', v: 'sqrt', pos: i++ })
      continue
    }
    if (/[a-zA-Z]/.test(ch)) {
      const m = /^[a-zA-Z]+\d*/.exec(src.slice(i))!
      const word = m[0].toLowerCase()
      // "x" đứng riêng giữa hai vế là dấu nhân (2 x 3)
      if (word === 'x') out.push({ t: 'op', v: '*', pos: i })
      else out.push({ t: 'id', v: word, pos: i })
      i += m[0].length
      continue
    }
    const op = OP_ALIASES[ch] ?? ch
    if ('+-*/^()!%'.includes(op)) {
      out.push({ t: 'op', v: op, pos: i++ })
      continue
    }
    throw new CalcError(t('Ký tự lạ “{char}” ở vị trí {position}', { char: ch, position: i + 1 }))
  }
  return out
}

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 }

/** Làm sạch sai số dấu phẩy động của hàm lượng giác (sin 180° = 0 chứ không phải 1.2e-16). */
const snap = (v: number) => Math.round(v * 1e15) / 1e15

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) throw new CalcError(t('Giai thừa chỉ áp dụng cho số nguyên không âm'))
  if (n > 170) throw new CalcError(t('Kết quả quá lớn'))
  let r = 1
  for (let i = 2; i <= n; i++) r *= i
  return r
}

function callFunction(name: string, x: number, ctx: CalcContext): number {
  const toRad = (v: number) => (ctx.angle === 'deg' ? (v * Math.PI) / 180 : v)
  const fromRad = (v: number) => (ctx.angle === 'deg' ? (v * 180) / Math.PI : v)
  switch (name) {
    case 'sin':
      return snap(Math.sin(toRad(x)))
    case 'cos':
      return snap(Math.cos(toRad(x)))
    case 'tan': {
      const r = toRad(x)
      if (Math.abs(snap(Math.cos(r))) === 0) throw new CalcError(t('tan không xác định tại góc này'))
      return snap(Math.tan(r))
    }
    case 'asin':
    case 'acos':
      if (x < -1 || x > 1) throw new CalcError(t('{name} chỉ nhận giá trị từ −1 đến 1', { name }))
      return snap(fromRad(name === 'asin' ? Math.asin(x) : Math.acos(x)))
    case 'atan':
      return snap(fromRad(Math.atan(x)))
    case 'sinh':
      return Math.sinh(x)
    case 'cosh':
      return Math.cosh(x)
    case 'tanh':
      return Math.tanh(x)
    case 'ln':
    case 'log':
    case 'log2':
      if (x <= 0) throw new CalcError(t('Logarit chỉ xác định với số dương'))
      return name === 'ln' ? Math.log(x) : name === 'log' ? Math.log10(x) : Math.log2(x)
    case 'sqrt':
      if (x < 0) throw new CalcError(t('Không lấy được căn bậc hai của số âm'))
      return Math.sqrt(x)
    case 'cbrt':
      return Math.cbrt(x)
    case 'abs':
      return Math.abs(x)
    case 'exp':
      return Math.exp(x)
    case 'floor':
      return Math.floor(x)
    case 'ceil':
      return Math.ceil(x)
    case 'round':
      return Math.round(x)
    default:
      throw new CalcError(t('Không biết hàm “{name}”', { name }))
  }
}

export const FUNCTIONS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'log2', 'sqrt', 'cbrt', 'abs', 'exp', 'floor', 'ceil', 'round']

/**
 * Tính một biểu thức. Thứ tự ưu tiên: ! và % (hậu tố) > ^ (kết hợp phải) > dấu âm > × ÷ > + −.
 * Nhân ẩn được hỗ trợ: 2π, 2(3+4), (1+2)(3+4), 3sin(30).
 */
export function evaluate(src: string, ctx: CalcContext): number {
  const tokens = tokenize(src)
  if (tokens.length === 0) throw new CalcError(t('Chưa nhập biểu thức'))
  let p = 0
  const peek = () => tokens[p] as Token | undefined
  const isOp = (v: string) => {
    const tok = peek()
    return tok?.t === 'op' && tok.v === v
  }
  const fail = (): never => {
    const tok = peek()
    if (!tok) throw new CalcError(t('Biểu thức chưa hoàn chỉnh'))
    throw new CalcError(t('Lỗi cú pháp ở vị trí {position}', { position: tok.pos + 1 }))
  }

  function expr(): number {
    let v = term()
    for (;;) {
      if (isOp('+')) {
        p++
        v += term()
      } else if (isOp('-')) {
        p++
        v -= term()
      } else return v
    }
  }

  function term(): number {
    let v = unary()
    for (;;) {
      if (isOp('*')) {
        p++
        v *= unary()
      } else if (isOp('/')) {
        p++
        const d = unary()
        if (d === 0) throw new CalcError(t('Không thể chia cho 0'))
        v /= d
      } else {
        // Nhân ẩn: theo sau là tên (hàm/hằng) hoặc dấu mở ngoặc
        const tok = peek()
        if (tok && (tok.t === 'id' || (tok.t === 'op' && tok.v === '('))) v *= power()
        else return v
      }
    }
  }

  function unary(): number {
    if (isOp('-')) {
      p++
      return -unary()
    }
    if (isOp('+')) {
      p++
      return unary()
    }
    return power()
  }

  function power(): number {
    const base = postfix()
    if (isOp('^')) {
      p++
      const exp = unary() // kết hợp phải, cho phép 2^-3
      const r = Math.pow(base, exp)
      if (Number.isNaN(r)) throw new CalcError(t('Luỹ thừa không xác định (cơ số âm với số mũ lẻ)'))
      return r
    }
    return base
  }

  function postfix(): number {
    let v = primary()
    for (;;) {
      if (isOp('!')) {
        p++
        v = factorial(v)
      } else if (isOp('%')) {
        p++
        v /= 100
      } else return v
    }
  }

  function primary(): number {
    const tok = peek()
    if (!tok) return fail()
    if (tok.t === 'num') {
      p++
      return tok.v
    }
    if (tok.t === 'op' && tok.v === '(') {
      p++
      const v = expr()
      if (!isOp(')')) {
        if (!peek()) throw new CalcError(t('Thiếu dấu đóng ngoặc )'))
        fail()
      }
      p++
      return v
    }
    if (tok.t === 'id') {
      p++
      if (tok.v === 'ans') return ctx.ans
      if (tok.v in CONSTANTS) return CONSTANTS[tok.v]
      if (!FUNCTIONS.includes(tok.v)) throw new CalcError(t('Không biết “{name}”', { name: tok.v }))
      // Hàm: sin(…) hoặc √9, sin 30 (đối số là một thừa số)
      const arg = isOp('(') ? primary() : unary()
      return callFunction(tok.v, arg, ctx)
    }
    return fail()
  }

  const result = expr()
  if (p < tokens.length) fail()
  if (Number.isNaN(result)) throw new CalcError(t('Kết quả không xác định'))
  if (!Number.isFinite(result)) throw new CalcError(t('Kết quả quá lớn'))
  return result
}

/** Làm tròn 12 chữ số có nghĩa để 0.1 + 0.2 hiện 0.3. */
export function tidy(n: number): number {
  return Number(n.toPrecision(12))
}
