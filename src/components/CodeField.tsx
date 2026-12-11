import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from './CopyButton.tsx'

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
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5, minHeight: 34 }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          {actions}
          <CopyButton text={value} />
        </Stack>
      </Stack>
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
            'aria-label': label,
            wrap: noWrap ? 'off' : undefined,
            style: {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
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
