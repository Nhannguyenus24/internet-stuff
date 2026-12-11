import { useDeferredValue, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { byteLength, parse, print, SAMPLE, stats } from './lib.ts'
import { jumpTo, twoColumns } from './helpers.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'

type Mode = 'format' | 'validate' | 'minify'

const COPY: Record<Mode, { title: string; description: string }> = {
  format: {
    title: 'JSON Formatter',
    description: 'Làm đẹp JSON: thụt lề, xuống dòng, tuỳ chọn sắp xếp khoá. Số lớn được giữ nguyên từng chữ số.',
  },
  validate: {
    title: 'JSON Validator',
    description: 'Kiểm tra JSON có hợp lệ không và chỉ ra chính xác dòng, cột bị lỗi.',
  },
  minify: {
    title: 'JSON Minifier',
    description: 'Bỏ hết khoảng trắng và xuống dòng thừa để JSON nhỏ nhất có thể.',
  },
}

const INDENTS = { '2': '  ', '4': '    ', tab: '\t' } as const

export default function JsonTextTool({ mode }: { mode: Mode }) {
  const [input, setInput] = useState('')
  const [indent, setIndent] = useState<keyof typeof INDENTS>('2')
  const [sortKeys, setSortKeys] = useState(false)
  const inputWrap = useRef<HTMLDivElement>(null)
  const text = useDeferredValue(input)

  const result = useMemo(() => (text.trim() === '' ? null : parse(text)), [text])
  const output = useMemo(() => {
    if (!result?.ok || mode === 'validate') return ''
    return mode === 'minify' ? print(result.ast, '', false) : print(result.ast, INDENTS[indent], sortKeys)
  }, [result, mode, indent, sortKeys])
  const info = useMemo(() => (result?.ok && mode === 'validate' ? stats(result.ast) : null), [result, mode])

  const before = byteLength(text)
  const after = byteLength(output)

  const inputField = (
    <Box ref={inputWrap}>
      <CodeField
        label="JSON đầu vào"
        value={input}
        onChange={setInput}
        placeholder='Dán JSON vào đây, vd {"a": 1}'
        minRows={mode === 'validate' ? 12 : 14}
        maxRows={24}
        noWrap
        error={result?.ok === false}
        actions={
          <>
            <Button size="small" onClick={() => setInput(SAMPLE)}>
              Dán mẫu
            </Button>
            <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
            <Button size="small" color="inherit" disabled={!input} onClick={() => setInput('')}>
              Xoá
            </Button>
          </>
        }
      />
    </Box>
  )

  const errorAlert = result?.ok === false && (
    <ErrorAlert
      text={text}
      error={result.error}
      prefix={mode === 'validate' ? <Typography sx={{ fontWeight: 700, mb: 0.5 }}>JSON không hợp lệ</Typography> : undefined}
      onJump={() => jumpTo(inputWrap, result.error.offset)}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader title={COPY[mode].title} description={COPY[mode].description} />

      {mode === 'format' && (
        <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" color="text.secondary">
            Thụt lề
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={indent}
            onChange={(_, v: keyof typeof INDENTS | null) => v && setIndent(v)}
            aria-label="Kiểu thụt lề"
          >
            <ToggleButton value="2">2 dấu cách</ToggleButton>
            <ToggleButton value="4">4 dấu cách</ToggleButton>
            <ToggleButton value="tab">Tab</ToggleButton>
          </ToggleButtonGroup>
          <FormControlLabel
            control={<Switch checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />}
            label="Sắp xếp khoá A→Z"
          />
        </Stack>
      )}

      {mode === 'validate' ? (
        <Stack spacing={2}>
          {inputField}
          {errorAlert}
          {result === null && <Alert severity="info">Dán JSON vào ô trên để kiểm tra.</Alert>}
          {result?.ok && info && (
            <Alert severity="success">
              <Typography sx={{ fontWeight: 700 }}>JSON hợp lệ</Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
                <Chip size="small" label={`Gốc: ${info.rootType}`} />
                <Chip size="small" label={`${info.keys} khoá`} />
                <Chip size="small" label={`${info.items} phần tử mảng`} />
                <Chip size="small" label={`Lồng sâu ${info.depth} cấp`} />
                <Chip size="small" label={formatBytes(before)} />
              </Stack>
            </Alert>
          )}
          {info && info.duplicates.length > 0 && (
            <Alert severity="warning">
              Có khoá bị lặp trong cùng một đối tượng (vẫn hợp lệ, nhưng chỉ giá trị cuối được dùng):{' '}
              <Box component="span" sx={{ fontFamily: 'monospace' }}>
                {info.duplicates.join(', ')}
              </Box>
            </Alert>
          )}
        </Stack>
      ) : (
        <>
          <Box sx={twoColumns}>
            {inputField}
            <CodeField
              label={mode === 'minify' ? 'JSON đã thu gọn' : 'JSON đã định dạng'}
              value={output}
              minRows={14}
              maxRows={24}
              noWrap={mode === 'format'}
              actions={
                <Button
                  size="small"
                  disabled={!output}
                  onClick={() =>
                    downloadText(output, mode === 'minify' ? 'data.min.json' : 'data.json', 'application/json')
                  }
                >
                  Tải về
                </Button>
              }
            />
          </Box>
          {errorAlert}
          {mode === 'minify' && result?.ok && (
            <Alert severity={after < before ? 'success' : 'info'} variant="outlined">
              {formatBytes(before)} → <b>{formatBytes(after)}</b>
              {after < before
                ? ` — nhỏ hơn ${Math.round((1 - after / before) * 100)}%.`
                : ' — JSON này vốn đã gọn rồi.'}
            </Alert>
          )}
        </>
      )}
    </Stack>
  )
}
