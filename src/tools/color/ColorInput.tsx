import { useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { parseColor, toHex } from './colorMath.ts'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'

interface Props {
  label: string
  /** #rrggbb hoặc #rrggbbaa */
  value: string
  onChange: (hex: string) => void
  /** Cho phép alpha (gõ #rrggbbaa hay rgb(... / 50%)). Mặc định false: alpha bị bỏ. */
  alpha?: boolean
  size?: 'small' | 'medium'
  disabled?: boolean
}

/** Ô chọn màu: ô màu hệ thống + ô gõ mã (nhận hex, rgb(), hsl()). Mã sai được đánh dấu, không ghi đè giá trị cũ. */
export default function ColorInput({ label, value, onChange, alpha = false, size = 'small', disabled }: Props) {
  // Chuỗi đang gõ dở; null = hiển thị theo `value`
  const [draft, setDraft] = useState<string | null>(null)
  const invalid = draft !== null && !parseColor(draft)
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', minWidth: 0 }}>
      <Box
        component="input"
        type="color"
        value={value.slice(0, 7)}
        disabled={disabled}
        aria-label={t('{label} — bảng chọn màu', { label })}
        onChange={(e) => {
          setDraft(null)
          onChange(e.target.value + (alpha ? value.slice(7) : ''))
        }}
        sx={{
          width: size === 'small' ? 40 : 56,
          height: size === 'small' ? 40 : 56,
          flexShrink: 0,
          p: 0,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'transparent',
          cursor: 'pointer',
        }}
      />
      <TextField
        label={label}
        size={size}
        fullWidth
        disabled={disabled}
        value={draft ?? value}
        error={invalid}
        helperText={invalid ? t('Mã màu không hợp lệ') : undefined}
        onChange={(e) => {
          const text = e.target.value
          const c = parseColor(text)
          setDraft(text)
          if (c) onChange(toHex(alpha ? c : { ...c, a: 1 }))
        }}
        onBlur={() => !invalid && setDraft(null)}
        slotProps={{
          htmlInput: { spellCheck: false, style: { fontFamily: MONO } },
        }}
      />
    </Stack>
  )
}
