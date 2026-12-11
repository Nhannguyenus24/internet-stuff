import { useRef, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import type { JsonError } from './lib.ts'

/** Nút nhỏ mở file văn bản từ máy và trả về nội dung. */
export function OpenFileButton({ accept, onText }: { accept: string; onText: (text: string, name: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onText(await file.text(), file.name)
        }}
      />
      <Button size="small" onClick={() => ref.current?.click()}>
        Mở file
      </Button>
    </>
  )
}

/** Trích 1–2 dòng quanh vị trí lỗi, có dấu ^ chỉ đúng cột. */
function snippet(text: string, error: JsonError): string {
  const lines = text.split('\n')
  const idx = error.line - 1
  const from = Math.max(0, error.column - 1 - 50)
  const cut = (l: string) => (from > 0 ? '…' : '') + l.slice(from, from + 100) + (l.length > from + 100 ? '…' : '')
  const out: string[] = []
  if (idx > 0) out.push(`${String(idx).padStart(5)} | ${cut(lines[idx - 1])}`)
  out.push(`${String(idx + 1).padStart(5)} | ${cut(lines[idx] ?? '')}`)
  out.push(`${' '.repeat(5)} | ${' '.repeat(error.column - 1 - from + (from > 0 ? 1 : 0))}^`)
  return out.join('\n')
}

export function ErrorAlert({
  text,
  error,
  onJump,
  prefix,
}: {
  text: string
  error: JsonError
  onJump?: () => void
  prefix?: ReactNode
}) {
  return (
    <Alert
      severity="error"
      action={
        onJump && (
          <Button color="inherit" size="small" onClick={onJump}>
            Tới chỗ lỗi
          </Button>
        )
      }
      sx={{ '& .MuiAlert-message': { minWidth: 0, flexGrow: 1 } }}
    >
      {prefix}
      <b>
        Dòng {error.line}, cột {error.column}:
      </b>{' '}
      {error.message}
      <Box
        component="pre"
        sx={{
          m: 0,
          mt: 1,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: '0.9375rem',
          lineHeight: 1.5,
          overflowX: 'auto',
        }}
      >
        {snippet(text, error)}
      </Box>
    </Alert>
  )
}
