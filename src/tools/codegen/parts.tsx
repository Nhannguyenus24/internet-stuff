import { useRef } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

/** Nút mở một file văn bản từ máy và đưa nội dung vào ô nhập. */
export function OpenTextFileButton({ accept, onText }: { accept: string; onText: (text: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onText(await file.text())
        }}
      />
      <Button size="small" onClick={() => inputRef.current?.click()}>
        Mở file
      </Button>
    </>
  )
}

/** Thông báo lỗi kèm vị trí dòng/cột nếu có. */
export function LocatedError({ message, line, column }: { message: string; line?: number; column?: number }) {
  return (
    <Alert severity="error" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {line !== undefined && (
        <b>
          Dòng {line}
          {column !== undefined ? `, cột ${column}` : ''}:{' '}
        </b>
      )}
      {message}
    </Alert>
  )
}
