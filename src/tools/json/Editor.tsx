import type { ReactNode, Ref } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { formatBytes } from '../../lib/format.ts'
import { EDITOR_LIMIT, MONO, paneSx } from './helpers.ts'

interface Props {
  label: string
  value: string
  onChange?: (value: string) => void
  placeholder?: string
  error?: boolean
  actions?: ReactNode
  wrapperRef?: Ref<HTMLDivElement>
  /** Khi văn bản quá lớn: nút bỏ tài liệu */
  onDiscard?: () => void
}

/**
 * Ô soạn thảo chiều cao cố định (không tự giãn) nên vẫn mượt với tài liệu vài MB,
 * khác với CodeField dùng textarea tự đo chiều cao.
 */
export default function Editor({ label, value, onChange, placeholder, error, actions, wrapperRef, onDiscard }: Props) {
  const tooBig = value.length > EDITOR_LIMIT
  return (
    <Box ref={wrapperRef} sx={{ minWidth: 0 }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', mb: 0.5, minHeight: 44, gap: 0.5 }}
      >
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {actions}
        </Stack>
      </Stack>
      {tooBig ? (
        <Stack spacing={1.5} sx={{ ...paneSx, p: 3, alignItems: 'flex-start', justifyContent: 'center' }}>
          <Typography sx={{ fontWeight: 700 }}>Tài liệu lớn — {formatBytes(new Blob([value]).size)}</Typography>
          <Typography variant="body2" color="text.secondary">
            Nội dung quá dài để hiện trong ô soạn thảo mà không làm chậm trình duyệt. Mọi thao tác (định dạng, chuyển đổi,
            xem cây, chép, tải về) vẫn chạy trên toàn bộ dữ liệu.
          </Typography>
          {onDiscard && (
            <Button variant="outlined" color="inherit" onClick={onDiscard}>
              Bỏ tài liệu này
            </Button>
          )}
        </Stack>
      ) : (
        <Box
          component="textarea"
          value={value}
          readOnly={!onChange}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          placeholder={placeholder}
          spellCheck={false}
          wrap="off"
          aria-label={label}
          aria-invalid={error || undefined}
          sx={{
            ...paneSx,
            display: 'block',
            width: '100%',
            p: 1.5,
            resize: 'vertical',
            color: 'text.primary',
            fontFamily: MONO,
            fontSize: '0.9375rem',
            lineHeight: 1.55,
            whiteSpace: 'pre',
            overflow: 'auto',
            tabSize: 4,
            borderColor: error ? 'error.main' : 'text.disabled',
            borderWidth: error ? 2 : 1,
            '&::placeholder': { color: 'text.secondary', opacity: 0.8 },
            '&:focus-visible': { outlineOffset: 0 },
          }}
        />
      )}
    </Box>
  )
}
