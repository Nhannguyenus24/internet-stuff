import { useDeferredValue, useMemo, useState } from 'react'
import JSON5 from 'json5'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { twoColumns } from './helpers.ts'
import { OpenFileButton } from './parts.tsx'

const SAMPLE5 = `// Cấu hình ứng dụng (JSON5 cho phép chú thích)
{
  name: 'Internet Stuff',
  version: 1.0,
  debug: false,
  ports: [8080, 8081,],   // dấu phẩy cuối được phép
  hex: 0xFF,
  half: .5,
  note: 'Chuỗi nháy đơn, \\
xuống dòng bằng dấu gạch chéo',
}`

const INDENTS = { '2': 2, '4': 4, tab: '\t' } as const
type Format = 'json5' | 'json' | 'min'

interface Json5Error {
  message: string
  line?: number
  column?: number
}

export default function Json5Page() {
  const [input, setInput] = useState('')
  const [indent, setIndent] = useState<keyof typeof INDENTS>('2')
  const [format, setFormat] = useState<Format>('json5')
  const text = useDeferredValue(input)

  const result = useMemo((): { ok: true; value: unknown } | { ok: false; error: Json5Error } | null => {
    if (text.trim() === '') return null
    try {
      return { ok: true, value: JSON5.parse(text) }
    } catch (e) {
      const err = e as { message?: string; lineNumber?: number; columnNumber?: number }
      return {
        ok: false,
        error: {
          message: String(err.message ?? e).replace(/^JSON5: /, ''),
          line: err.lineNumber,
          column: err.columnNumber,
        },
      }
    }
  }, [text])

  const output = useMemo(() => {
    if (!result?.ok) return ''
    if (format === 'json5') return JSON5.stringify(result.value, null, INDENTS[indent])
    // JSON chuẩn không có NaN/Infinity → JSON.stringify tự đổi thành null
    return JSON.stringify(result.value, null, format === 'min' ? undefined : INDENTS[indent]) ?? ''
  }, [result, format, indent])

  const lossy = result?.ok && format !== 'json5' && /\b(?:NaN|Infinity)\b/.test(text)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="JSON5 Formatter & Validator"
        description="Kiểm tra và làm đẹp JSON5 — bản JSON dễ viết tay hơn: có chú thích, khoá không cần nháy, nháy đơn, dấu phẩy cuối. Đổi được sang JSON chuẩn."
      />
      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          Xuất ra
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={format}
          onChange={(_, v: Format | null) => v && setFormat(v)}
          aria-label="Định dạng xuất"
        >
          <ToggleButton value="json5">JSON5</ToggleButton>
          <ToggleButton value="json">JSON chuẩn</ToggleButton>
          <ToggleButton value="min">JSON thu gọn</ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary">
          Thụt lề
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={indent}
          disabled={format === 'min'}
          onChange={(_, v: keyof typeof INDENTS | null) => v && setIndent(v)}
          aria-label="Kiểu thụt lề"
        >
          <ToggleButton value="2">2 dấu cách</ToggleButton>
          <ToggleButton value="4">4 dấu cách</ToggleButton>
          <ToggleButton value="tab">Tab</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      <Box sx={twoColumns}>
        <CodeField
          label="JSON5 đầu vào"
          value={input}
          onChange={setInput}
          placeholder="{ khoa: 'giá trị', /* chú thích */ }"
          minRows={14}
          maxRows={24}
          noWrap
          error={result?.ok === false}
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLE5)}>
                Dán mẫu
              </Button>
              <OpenFileButton accept=".json5,.json,.txt,application/json,text/plain" onText={setInput} />
            </>
          }
        />
        <CodeField
          label={format === 'json5' ? 'JSON5 đã định dạng' : 'JSON chuẩn'}
          value={output}
          minRows={14}
          maxRows={24}
          noWrap
          actions={
            <Button
              size="small"
              disabled={!output}
              onClick={() => downloadText(output, format === 'json5' ? 'data.json5' : 'data.json', 'application/json')}
            >
              Tải về
            </Button>
          }
        />
      </Box>
      {result === null && <Alert severity="info">Dán JSON5 vào ô bên trái để kiểm tra và định dạng.</Alert>}
      {result?.ok && <Alert severity="success">JSON5 hợp lệ. Lưu ý: chú thích không được giữ lại khi định dạng.</Alert>}
      {lossy && (
        <Alert severity="warning">JSON chuẩn không có NaN / Infinity — các giá trị đó đã thành null.</Alert>
      )}
      {result?.ok === false && (
        <Alert severity="error">
          <b>
            JSON5 không hợp lệ
            {result.error.line ? ` — dòng ${result.error.line}, cột ${result.error.column}` : ''}:
          </b>{' '}
          {result.error.message}
        </Alert>
      )}
    </Stack>
  )
}
