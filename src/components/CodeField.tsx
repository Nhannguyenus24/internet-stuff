import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import TextField from '@mui/material/TextField'
import CopyButton from './CopyButton.tsx'
import FieldHeader from './FieldHeader.tsx'
import { MONO } from '../theme.ts'

interface Props {
  label: string
  value: string
  /** Không truyền → ô chỉ đọc (kết quả) */
  onChange?: (value: string) => void
  placeholder?: string
  minRows?: number
  maxRows?: number
  error?: boolean
  helperText?: ReactNode
  /** Nút phụ cạnh nhãn (Dán mẫu, Tải về…) — nút Chép luôn có sẵn */
  actions?: ReactNode
  /** Tắt xuống dòng tự động (hợp với JSON/CSV) */
  noWrap?: boolean
}

/** Ô văn bản nhiều dòng, font đơn cách, có nhãn + nút chép. Dùng cho mọi công cụ nhập/xuất text. */
export default function CodeField({
  label,
  value,
  onChange,
  placeholder,
  minRows = 8,
  maxRows = 20,
  error,
  helperText,
  actions,
  noWrap,
}: Props) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <FieldHeader label={label}>
        {actions}
        <CopyButton text={value} />
      </FieldHeader>
      <TextField
        fullWidth
        multiline
        minRows={minRows}
        maxRows={maxRows}
        value={value}
        placeholder={placeholder}
        error={error}
        helperText={helperText}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        slotProps={{
          htmlInput: {
            readOnly: !onChange,
            spellCheck: false,
            dir: 'auto',
            'aria-label': label,
            wrap: noWrap ? 'off' : undefined,
            style: {
              fontFamily: MONO,
              fontSize: '0.9375rem',
              lineHeight: 1.55,
              ...(noWrap ? { whiteSpace: 'pre', overflowX: 'auto' } : null),
            },
          },
        }}
      />
    </Box>
  )
}
