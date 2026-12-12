import { locale } from '../../i18n/index.ts'

/** Dấu thập phân của ngôn ngữ đang dùng ("," hoặc ".") */
export function decimalSeparator(): ',' | '.' {
  const sep = new Intl.NumberFormat(locale()).formatToParts(1.5).find((p) => p.type === 'decimal')?.value
  return sep === ',' ? ',' : '.'
}

/**
 * Đọc số người dùng gõ: chấp nhận cả dấu phẩy lẫn dấu chấm thập phân
 * ("1,5", "1.5", "1.234,56", "1,234.56", "1 000"). Trả NaN nếu không hợp lệ.
 */
export function parseNumber(raw: string): number {
  let s = raw.trim().replace(/[\s_ ]/g, '').replace(/−/g, '-')
  if (s === '') return NaN
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma !== -1 && lastDot !== -1) {
    // Dấu đứng sau cùng là dấu thập phân, dấu còn lại là phân cách nghìn
    const [dec, group] = lastComma > lastDot ? [',', '.'] : ['.', ',']
    s = s.split(group).join('').replace(dec, '.')
  } else if (lastComma !== -1) {
    s = s.indexOf(',') === lastComma ? s.replace(',', '.') : s.split(',').join('')
  } else if (lastDot !== -1 && s.indexOf('.') !== lastDot) {
    s = s.split('.').join('')
  }
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN
}

/** Hiển thị số theo ngôn ngữ đang dùng (vi: 1.234,56), tối đa `digits` chữ số có nghĩa; số quá lớn/nhỏ dùng dạng mũ. */
export function formatNumber(n: number, digits = 10): string {
  if (Number.isNaN(n)) return '—'
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '−∞'
  if (n === 0) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e15 || abs < 1e-7) {
    const [mant, exp] = n.toExponential(Math.min(digits, 8) - 1).split('e')
    return `${new Intl.NumberFormat(locale(), { maximumSignificantDigits: 8 }).format(Number(mant)).replace('-', '−')} × 10^${Number(exp)}`
  }
  return new Intl.NumberFormat(locale(), { maximumSignificantDigits: digits }).format(n).replace('-', '−')
}

/** Dạng số thuần để chép (dấu chấm thập phân, không phân cách nghìn). */
export function plainNumber(n: number, digits = 12): string {
  if (!Number.isFinite(n)) return ''
  return String(Number(n.toPrecision(digits)))
}
