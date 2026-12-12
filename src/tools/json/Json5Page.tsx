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
import { t, tRich } from '../../i18n/index.ts'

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
        title={t('JSON5 Formatter & Validator')}
        description={t('Kiểm tra và làm đẹp JSON5 — bản JSON dễ viết tay hơn: có chú thích, khoá không cần nháy, nháy đơn, dấu phẩy cuối. Đổi được sang JSON chuẩn.')}
      />
      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          {t('Xuất ra')}
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={format}
          onChange={(_, v: Format | null) => v && setFormat(v)}
          aria-label={t('Định dạng xuất')}
        >
          <ToggleButton value="json5">JSON5</ToggleButton>
          <ToggleButton value="json">{t('JSON chuẩn')}</ToggleButton>
          <ToggleButton value="min">{t('JSON thu gọn')}</ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary">
          {t('Thụt lề')}
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={indent}
          disabled={format === 'min'}
          onChange={(_, v: keyof typeof INDENTS | null) => v && setIndent(v)}
          aria-label={t('Kiểu thụt lề')}
        >
          <ToggleButton value="2">{t('2 dấu cách')}</ToggleButton>
          <ToggleButton value="4">{t('4 dấu cách')}</ToggleButton>
          <ToggleButton value="tab">{t('Tab')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      <Box sx={twoColumns}>
        <CodeField
          label={t('JSON5 đầu vào')}
          value={input}
          onChange={setInput}
          placeholder={t("{ khoa: 'giá trị', /* chú thích */ }")}
          minRows={14}
          maxRows={24}
          noWrap
          error={result?.ok === false}
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLE5)}>
                {t('Dán mẫu')}
              </Button>
              <OpenFileButton accept=".json5,.json,.txt,application/json,text/plain" onText={setInput} />
            </>
          }
        />
        <CodeField
          label={format === 'json5' ? t('JSON5 đã định dạng') : t('JSON chuẩn')}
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
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
      {result === null && <Alert severity="info">{t('Dán JSON5 vào ô bên trái để kiểm tra và định dạng.')}</Alert>}
      {result?.ok && <Alert severity="success">{t('JSON5 hợp lệ. Lưu ý: chú thích không được giữ lại khi định dạng.')}</Alert>}
      {lossy && (
        <Alert severity="warning">{t('JSON chuẩn không có NaN / Infinity — các giá trị đó đã thành null.')}</Alert>
      )}
      {result?.ok === false && (
        <Alert severity="error">
          {result.error.line
            ? tRich('<b>JSON5 không hợp lệ — dòng {line}, cột {column}:</b> {message}', {
                b: (c) => <b>{c}</b>,
                line: result.error.line,
                column: result.error.column ?? '',
                message: result.error.message,
              })
            : tRich('<b>JSON5 không hợp lệ:</b> {message}', { b: (c) => <b>{c}</b>, message: result.error.message })}
        </Alert>
      )}
    </Stack>
  )
}
