import { useState } from 'react'
import { locale } from '../../i18n/index.ts'
import { decimalSeparator, parseNumber } from '../math/number.ts'

/** Các loại tiền hay dùng; mã ISO 4217. */
export const CURRENCIES = ['VND', 'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'THB', 'SGD', 'AUD', 'CAD', 'INR', 'RUB', 'BRL', 'AED'] as const
export type Currency = (typeof CURRENCIES)[number]

/** Tiền không có phần lẻ trong thực tế */
const NO_DECIMALS = new Set<string>(['VND', 'JPY', 'KRW'])

const STORE_KEY = 'finance.currency'

function defaultCurrency(): Currency {
  try {
    const saved = localStorage.getItem(STORE_KEY)
    if (saved && (CURRENCIES as readonly string[]).includes(saved)) return saved as Currency
  } catch {
    /* không có localStorage */
  }
  return 'VND'
}

/** Loại tiền đang chọn, nhớ giữa các lần mở trang. */
export function useCurrency(): [Currency, (c: Currency) => void] {
  const [cur, setCur] = useState<Currency>(defaultCurrency)
  return [
    cur,
    (c) => {
      setCur(c)
      try {
        localStorage.setItem(STORE_KEY, c)
      } catch {
        /* bỏ qua */
      }
    },
  ]
}

export function formatMoney(n: number, currency: string): string {
  if (!Number.isFinite(n)) return '—'
  const digits = NO_DECIMALS.has(currency) ? 0 : 2
  return new Intl.NumberFormat(locale(), {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .format(n)
    .replace('-', '−')
}

/** Số tiền dạng thuần để chép (làm tròn theo loại tiền, không phân cách nghìn). */
export function plainMoney(n: number, currency: string): string {
  if (!Number.isFinite(n)) return ''
  return NO_DECIMALS.has(currency) ? String(Math.round(n)) : n.toFixed(2)
}

/**
 * Giá trị số của ô nhập (NaN nếu trống / sai). Khác parseNumber ở chỗ hiểu cách viết tiền chỉ có một dấu phân cách:
 * tiếng Việt gõ "850.000" (tiếng Anh gõ "850,000") là tám trăm năm mươi nghìn chứ không phải 850. "0.125" vẫn là số lẻ.
 */
export function num(s: string): number {
  if (s.trim() === '') return NaN
  const group = decimalSeparator() === ',' ? '.' : ','
  const m = /^\s*([1-9]\d{0,2})([.,])(\d{3})\s*$/.exec(s)
  return m && m[2] === group ? Number(m[1] + m[3]) : parseNumber(s)
}

/** Hai tham số hợp lệ & không âm? */
export const ok = (...xs: number[]) => xs.every((x) => Number.isFinite(x) && x >= 0)

/** Ghép CSV (dấu phẩy, có ngoặc kép khi cần) kèm BOM để Excel đọc đúng tiếng Việt. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
