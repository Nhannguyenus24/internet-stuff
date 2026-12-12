import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { JSONPath } from 'jsonpath-plus'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { jumpTo, MONO, twoColumns } from './helpers.ts'
import { parseValue } from './lib.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'
import { t, tRich } from '../../i18n/index.ts'

const SAMPLE = `{
  "store": {
    "book": [
      { "category": "tham khảo", "author": "Nguyễn Du", "title": "Truyện Kiều", "price": 89000 },
      { "category": "tiểu thuyết", "author": "Vũ Trọng Phụng", "title": "Số đỏ", "price": 120000 },
      { "category": "tiểu thuyết", "author": "Nam Cao", "title": "Chí Phèo", "isbn": "0-553-21311-3", "price": 65000 }
    ],
    "bicycle": { "color": "đỏ", "price": 1950000 }
  }
}`

const EXAMPLES: { path: string; label: string }[] = [
  { path: '$.store.book[*].title', label: t('Tên mọi cuốn sách') },
  { path: '$..author', label: t('Mọi tác giả (tìm ở mọi cấp)') },
  { path: '$.store.book[0]', label: t('Cuốn đầu tiên') },
  { path: '$.store.book[-1:]', label: t('Cuốn cuối cùng') },
  { path: '$.store.book[?(@.price < 100000)]', label: t('Sách giá dưới 100.000') },
  { path: '$.store.book[?(@.isbn)]', label: t('Sách có mã ISBN') },
  { path: '$..price', label: t('Mọi mức giá') },
  { path: '$.store.*', label: t('Mọi thứ trong cửa hàng') },
]

type ResultType = 'value' | 'path'

export default function JsonQueryPage() {
  const [input, setInput] = useState('')
  const [path, setPath] = useState('$')
  const [resultType, setResultType] = useState<ResultType>('value')
  const wrap = useRef<HTMLDivElement>(null)
  const text = useDeferredValue(input)
  const query = useDeferredValue(path)

  const parsed = useMemo(() => (text.trim() === '' ? null : parseValue(text)), [text])
  const result = useMemo((): { ok: true; list: unknown[] } | { ok: false; message: string } | null => {
    if (!parsed?.ok || query.trim() === '') return null
    try {
      // eval: 'safe' → biểu thức lọc được diễn giải bởi bộ phân tích riêng của thư viện,
      // không qua eval/Function nên không chạy được mã tuỳ ý.
      const list = JSONPath({
        path: query.trim(),
        json: parsed.value as object,
        eval: 'safe',
        resultType,
        wrap: true,
      }) as unknown[]
      return { ok: true, list: Array.isArray(list) ? list : [] }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) }
    }
  }, [parsed, query, resultType])

  const output = useMemo(() => (result?.ok ? JSON.stringify(result.list, null, 2) : ''), [result])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('JSON Filter / Query')}
        description={t('Lọc và trích dữ liệu từ JSON bằng biểu thức JSONPath — ví dụ lấy mọi tên, hoặc những phần tử thoả điều kiện.')}
      />
      <Stack spacing={1.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'flex-start' } }}>
          <TextField
            fullWidth
            label={t('Biểu thức JSONPath')}
            value={path}
            onChange={(e) => setPath(e.target.value)}
            error={result?.ok === false}
            helperText={result?.ok === false ? t('Biểu thức không hợp lệ: {message}', { message: result.message }) : undefined}
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
          />
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={resultType}
            onChange={(_, v: ResultType | null) => v && setResultType(v)}
            aria-label={t('Kiểu kết quả')}
            sx={{ flexShrink: 0 }}
          >
            <ToggleButton value="value">{t('Giá trị@@plural')}</ToggleButton>
            <ToggleButton value="path">{t('Đường dẫn@@plural')}</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {EXAMPLES.map((ex) => (
            <Chip
              key={ex.path}
              label={ex.label}
              title={ex.path}
              variant="outlined"
              onClick={() => {
                if (!input.trim()) setInput(SAMPLE)
                setPath(ex.path)
              }}
            />
          ))}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {tRich(
            'Các ví dụ viết cho dữ liệu mẫu. Cú pháp: <code>$</code> gốc, <code>.khoá</code>, <code>[n]</code>, <code>[*]</code> mọi phần tử, <code>..</code> tìm ở mọi cấp, <code>[?(@.khoá > 1)]</code> lọc theo điều kiện.',
            { code: (c) => <code>{c}</code> },
          )}
        </Typography>
      </Stack>
      <Box sx={twoColumns}>
        <Box ref={wrap}>
          <CodeField
            label={t('JSON đầu vào')}
            value={input}
            onChange={setInput}
            placeholder='{"a": [1, 2, 3]}'
            minRows={14}
            maxRows={24}
            noWrap
            error={parsed?.ok === false}
            actions={
              <>
                <Button size="small" onClick={() => setInput(SAMPLE)}>
                  {t('Dán mẫu')}
                </Button>
                <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
              </>
            }
          />
        </Box>
        <CodeField
          label={result?.ok ? t('Kết quả — {count} mục khớp', { count: result.list.length }) : t('Kết quả')}
          value={output}
          minRows={14}
          maxRows={24}
          noWrap
          actions={
            <Button size="small" disabled={!output} onClick={() => downloadText(output, 'query-result.json', 'application/json')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
      {parsed?.ok === false && (
        <ErrorAlert text={text} error={parsed.error} onJump={() => jumpTo(wrap, parsed.error.offset)} />
      )}
      {result?.ok && result.list.length === 0 && <Alert severity="info">{t('Không có mục nào khớp với biểu thức này.')}</Alert>}
    </Stack>
  )
}
