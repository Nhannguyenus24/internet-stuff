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
import { t, tRich } from '../../i18n/index.ts'

type Mode = 'format' | 'validate' | 'minify'

const COPY: Record<Mode, { title: string; description: string }> = {
  format: {
    title: t('JSON Formatter'),
    description: t('Làm đẹp JSON: thụt lề, xuống dòng, tuỳ chọn sắp xếp khoá. Số lớn được giữ nguyên từng chữ số.'),
  },
  validate: {
    title: t('JSON Validator'),
    description: t('Kiểm tra JSON có hợp lệ không và chỉ ra chính xác dòng, cột bị lỗi.'),
  },
  minify: {
    title: t('JSON Minifier'),
    description: t('Bỏ hết khoảng trắng và xuống dòng thừa để JSON nhỏ nhất có thể.'),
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
        label={t('JSON đầu vào')}
        value={input}
        onChange={setInput}
        placeholder={t('Dán JSON vào đây, vd {"a": 1}')}
        minRows={mode === 'validate' ? 12 : 14}
        maxRows={24}
        noWrap
        error={result?.ok === false}
        actions={
          <>
            <Button size="small" onClick={() => setInput(SAMPLE)}>
              {t('Dán mẫu')}
            </Button>
            <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
            <Button size="small" color="inherit" disabled={!input} onClick={() => setInput('')}>
              {t('Xoá')}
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
      prefix={mode === 'validate' ? <Typography sx={{ fontWeight: 700, mb: 0.5 }}>{t('JSON không hợp lệ')}</Typography> : undefined}
      onJump={() => jumpTo(inputWrap, result.error.offset)}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader title={COPY[mode].title} description={COPY[mode].description} />

      {mode === 'format' && (
        <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" color="text.secondary">
            {t('Thụt lề')}
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={indent}
            onChange={(_, v: keyof typeof INDENTS | null) => v && setIndent(v)}
            aria-label={t('Kiểu thụt lề')}
          >
            <ToggleButton value="2">{t('2 dấu cách')}</ToggleButton>
            <ToggleButton value="4">{t('4 dấu cách')}</ToggleButton>
            <ToggleButton value="tab">{t('Tab')}</ToggleButton>
          </ToggleButtonGroup>
          <FormControlLabel
            control={<Switch checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />}
            label={t('Sắp xếp khoá A→Z')}
          />
        </Stack>
      )}

      {mode === 'validate' ? (
        <Stack spacing={2}>
          {inputField}
          {errorAlert}
          {result === null && <Alert severity="info">{t('Dán JSON vào ô trên để kiểm tra.')}</Alert>}
          {result?.ok && info && (
            <Alert severity="success">
              <Typography sx={{ fontWeight: 700 }}>{t('JSON hợp lệ')}</Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
                <Chip size="small" label={t('Gốc: {type}', { type: info.rootType })} />
                <Chip size="small" label={t('{count} khoá', { count: info.keys })} />
                <Chip size="small" label={t('{count} phần tử mảng', { count: info.items })} />
                <Chip size="small" label={t('Lồng sâu {depth} cấp', { depth: info.depth })} />
                <Chip size="small" label={formatBytes(before)} />
              </Stack>
            </Alert>
          )}
          {info && info.duplicates.length > 0 && (
            <Alert severity="warning">
              {tRich('Có khoá bị lặp trong cùng một đối tượng (vẫn hợp lệ, nhưng chỉ giá trị cuối được dùng): {paths}', {
                paths: (
                  <Box component="span" sx={{ fontFamily: 'monospace' }}>
                    {info.duplicates.join(', ')}
                  </Box>
                ),
              })}
            </Alert>
          )}
        </Stack>
      ) : (
        <>
          <Box sx={twoColumns}>
            {inputField}
            <CodeField
              label={mode === 'minify' ? t('JSON đã thu gọn') : t('JSON đã định dạng')}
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
                  {t('Tải về')}
                </Button>
              }
            />
          </Box>
          {errorAlert}
          {mode === 'minify' && result?.ok && (
            <Alert severity={after < before ? 'success' : 'info'} variant="outlined">
              {after < before
                ? tRich('{before} → <b>{after}</b> — nhỏ hơn {percent}%.', {
                    b: (c) => <b>{c}</b>,
                    before: formatBytes(before),
                    after: formatBytes(after),
                    percent: Math.round((1 - after / before) * 100),
                  })
                : tRich('{before} → <b>{after}</b> — JSON này vốn đã gọn rồi.', {
                    b: (c) => <b>{c}</b>,
                    before: formatBytes(before),
                    after: formatBytes(after),
                  })}
            </Alert>
          )}
        </>
      )}
    </Stack>
  )
}
