import type { ReactNode } from 'react'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import { t } from '../../i18n/index.ts'
import { formatNumber, parseNumber } from '../math/number.ts'
import { CURRENCIES, formatMoney, type Currency } from './money.ts'

export function CurrencySelect({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <TextField
      select
      size="small"
      label={t('Loại tiền')}
      value={value}
      onChange={(e) => onChange(e.target.value as Currency)}
      sx={{ minWidth: 120 }}
    >
      {CURRENCIES.map((c) => (
        <MenuItem key={c} value={c}>
          {c}
        </MenuItem>
      ))}
    </TextField>
  )
}

interface NumFieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  /** Chữ nhỏ bên phải ô (đơn vị) */
  unit?: ReactNode
  placeholder?: string
  /** Hiện số đã định dạng bên dưới (hữu ích cho số tiền lớn) */
  currency?: string
  helper?: ReactNode
  min?: number
  max?: number
  /** Cho phép số âm */
  allowNegative?: boolean
  fullWidth?: boolean
}

/** Ô nhập số: nhận cả dấu phẩy lẫn dấu chấm, báo lỗi khi không phải số, hiện số tiền đã định dạng. */
export function NumField({
  label,
  value,
  onChange,
  unit,
  placeholder,
  currency,
  helper,
  min,
  max,
  allowNegative,
  fullWidth = true,
}: NumFieldProps) {
  const n = parseNumber(value)
  const empty = value.trim() === ''
  let error: string | null = null
  if (!empty) {
    if (Number.isNaN(n)) error = t('Hãy nhập một số')
    else if (!allowNegative && n < 0) error = t('Không được là số âm')
    else if (min !== undefined && n < min) error = t('Nhỏ nhất là {min}', { min: formatNumber(min) })
    else if (max !== undefined && n > max) error = t('Lớn nhất là {max}', { max: formatNumber(max) })
  }
  const shown = !empty && !error && currency && Math.abs(n) >= 1000 ? `= ${formatMoney(n, currency)}` : undefined
  return (
    <TextField
      label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      error={!!error}
      helperText={error ?? shown ?? helper}
      fullWidth={fullWidth}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: { inputMode: 'decimal' },
        input: unit ? { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> } : undefined,
      }}
    />
  )
}
