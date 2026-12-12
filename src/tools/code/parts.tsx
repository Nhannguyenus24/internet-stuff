import { useRef, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { MONO } from './util.ts'
import { t } from '../../i18n/index.ts'

const MAX_FILE = 5 * 1024 * 1024

/** Nút "Mẫu / Mở file / Xoá" cho ô nhập. */
export function InputActions({
  sample,
  accept,
  onText,
  hasText,
}: {
  sample?: string
  accept?: string
  onText: (text: string) => void
  hasText: boolean
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <>
      {sample !== undefined && (
        <Button size="small" onClick={() => onText(sample)}>
          {t('Mẫu')}
        </Button>
      )}
      <Button size="small" onClick={() => fileRef.current?.click()}>
        {t('Mở file')}
      </Button>
      <Button size="small" color="inherit" disabled={!hasText} onClick={() => onText('')}>
        {t('Xoá')}
      </Button>
      <input
        ref={fileRef}
        type="file"
        hidden
        accept={accept}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          if (file.size > MAX_FILE) {
            onText(t('/* File lớn hơn {size} — hãy dán một phần nội dung vào đây. */', { size: formatBytes(MAX_FILE) }))
            return
          }
          onText(await file.text())
        }}
      />
    </>
  )
}

interface IoProps {
  input: string
  onInput: (text: string) => void
  output: string
  inputLabel?: string
  outputLabel?: string
  placeholder?: string
  sample?: string
  accept?: string
  /** Tên file khi bấm "Tải về" */
  downloadName?: string
  error?: ReactNode
  /** Dòng nhỏ dưới ô kết quả (kích thước, số liệu…) */
  footer?: ReactNode
  noWrap?: boolean
  rows?: number
}

/** Hai ô cạnh nhau: nhập (trái) và kết quả (phải); xếp dọc trên màn hình hẹp. */
export function IoPanel({
  input,
  onInput,
  output,
  inputLabel = t('Đầu vào'),
  outputLabel = t('Kết quả'),
  placeholder,
  sample,
  accept,
  downloadName,
  error,
  footer,
  noWrap,
  rows = 14,
}: IoProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
      <CodeField
        label={inputLabel}
        value={input}
        onChange={onInput}
        placeholder={placeholder}
        minRows={rows}
        maxRows={28}
        noWrap={noWrap}
        actions={<InputActions sample={sample} accept={accept} onText={onInput} hasText={input.length > 0} />}
      />
      <Box sx={{ minWidth: 0 }}>
        <CodeField
          label={outputLabel}
          value={output}
          minRows={rows}
          maxRows={28}
          noWrap={noWrap}
          actions={
            downloadName ? (
              <Button size="small" disabled={!output} onClick={() => downloadText(output, downloadName)}>
                {t('Tải về')}
              </Button>
            ) : undefined
          }
        />
        {error && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {error}
          </Alert>
        )}
        {footer && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {footer}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

/** Khung mã chỉ đọc (khung lỗi của Prettier, lệnh curl…). */
export function CodeBlock({ children }: { children: ReactNode }) {
  return (
    <Box
      component="pre"
      sx={{
        m: 0,
        p: 1.5,
        borderRadius: 1,
        bgcolor: 'action.hover',
        fontFamily: MONO,
        fontSize: '0.9375rem',
        lineHeight: 1.55,
        overflowX: 'auto',
        whiteSpace: 'pre',
      }}
    >
      {children}
    </Box>
  )
}
