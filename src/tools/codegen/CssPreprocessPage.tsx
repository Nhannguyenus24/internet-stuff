import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { CSS_MODES, type CssMode, type CssRequest, type CssResult } from './css.ts'
import { twoColumns } from './layout.ts'
import { LocatedError, OpenTextFileButton } from './parts.tsx'
import { RpcWorker } from './rpc.ts'
import { SAMPLE_CSS, SAMPLE_LESS, SAMPLE_SASS, SAMPLE_SCSS } from './samples.ts'
import { t, tRich } from '../../i18n/index.ts'

const engine = new RpcWorker<CssRequest, CssResult>(
  () => new Worker(new URL('./css.worker.ts', import.meta.url), { type: 'module' }),
)

const SAMPLES: Record<CssMode, string> = {
  scss: SAMPLE_SCSS,
  sass: SAMPLE_SASS,
  less: SAMPLE_LESS,
  'css-scss': SAMPLE_CSS,
  'css-less': SAMPLE_CSS,
}

const byteLength = (s: string) => new TextEncoder().encode(s).length

/** Worker không dịch được: đổi mã lỗi nó trả về thành câu thông báo theo ngôn ngữ đang dùng. */
function localize(r: CssResult): CssResult {
  if (r.ok || r.code !== 'load-failed') return r
  return { ...r, message: t('Không tải được trình biên dịch: {message}', { message: r.message }) }
}

export default function CssPreprocessPage() {
  const [modeId, setModeId] = useState<CssMode>('scss')
  const [compressed, setCompressed] = useState(false)
  const [input, setInput] = useState('')
  const [settled, setSettled] = useState<{ key: string; result: CssResult } | null>(null)
  const seq = useRef(0)
  const mode = CSS_MODES.find((m) => m.id === modeId) ?? CSS_MODES[0]

  const active = input.trim() !== ''
  const requestKey = JSON.stringify([input, modeId, compressed])
  const busy = active && settled?.key !== requestKey
  const result = active ? (settled?.result ?? null) : null

  useEffect(() => {
    const id = ++seq.current
    if (input.trim() === '') return
    const timer = setTimeout(() => {
      engine
        .call({ mode: modeId, source: input, compressed })
        .then(
          (r): CssResult => localize(r),
          (e: unknown): CssResult => ({ ok: false, message: e instanceof Error ? e.message : String(e) }),
        )
        .then((r) => {
          if (id === seq.current) setSettled({ key: requestKey, result: r })
        })
    }, 300)
    return () => clearTimeout(timer)
  }, [input, modeId, compressed, requestKey])

  const output = result?.ok ? result.output : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('SCSS / Sass / LESS sang CSS')}
        description={t('Biên dịch SCSS, Sass (cú pháp thụt lề) và LESS thành CSS ngay trên trình duyệt, báo lỗi kèm dòng và cột. Cũng đổi được CSS sang file SCSS hoặc LESS.')}
      />

      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          select
          size="small"
          label={t('Chuyển đổi')}
          value={mode.id}
          onChange={(e) => setModeId(e.target.value as CssMode)}
          sx={{ minWidth: 240 }}
        >
          {CSS_MODES.map((m) => (
            <MenuItem key={m.id} value={m.id}>
              {m.label}
            </MenuItem>
          ))}
        </TextField>
        {mode.compile && (
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={compressed ? 'compressed' : 'expanded'}
            onChange={(_, v: string | null) => v && setCompressed(v === 'compressed')}
            aria-label={t('Kiểu CSS đầu ra')}
          >
            <ToggleButton value="expanded">{t('Đầy đủ')}</ToggleButton>
            <ToggleButton value="compressed">{t('Nén gọn')}</ToggleButton>
          </ToggleButtonGroup>
        )}
        {output && mode.compile && (
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(byteLength(input))} → {formatBytes(byteLength(output))}
          </Typography>
        )}
      </Stack>

      <Box sx={{ minHeight: 4 }}>{busy && <LinearProgress aria-label={t('Đang biên dịch')} />}</Box>

      <Box sx={twoColumns}>
        <CodeField
          label={t('{name} đầu vào', { name: mode.inputLabel })}
          value={input}
          onChange={setInput}
          placeholder={t('Dán {name} vào đây', { name: mode.inputLabel })}
          minRows={16}
          maxRows={28}
          noWrap
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLES[mode.id])}>
                {t('Dán mẫu')}
              </Button>
              <OpenTextFileButton accept=".scss,.sass,.less,.css,.txt,text/css" onText={setInput} />
            </>
          }
        />
        <CodeField
          label={t('{name} kết quả', { name: mode.outputLabel })}
          value={output}
          minRows={16}
          maxRows={28}
          noWrap
          actions={
            <Button size="small" disabled={!output} onClick={() => downloadText(output, `style.${mode.outputExt}`, 'text/css;charset=utf-8')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>

      {result && !result.ok && <LocatedError message={result.message} line={result.line} column={result.column} />}

      {result?.ok && result.warnings.length > 0 && (
        <Alert severity="warning">
          {t('Trình biên dịch có cảnh báo:')}
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {result.warnings.map((w, i) => (
              <li key={i}>{w.line !== undefined ? t('{message} (dòng {line})', { message: w.message, line: w.line }) : w.message}</li>
            ))}
          </Box>
        </Alert>
      )}

      {result?.ok && !mode.compile && (
        <Alert severity="success">
          {tRich(
            'CSS hợp lệ cũng chính là {name} hợp lệ, và trình biên dịch {name} đã đọc được đoạn này — nội dung được giữ nguyên, bạn chỉ cần lưu với đuôi <code>.{ext}</code>. Công cụ không tự lồng selector vì việc đó có thể đổi thứ tự luật và làm khác kết quả hiển thị.',
            { name: mode.outputLabel, ext: mode.outputExt, code: (c) => <code>{c}</code> },
          )}
        </Alert>
      )}

      <Alert severity="info">
        {tRich(
          'Chưa hỗ trợ: Stylus, đổi qua lại giữa SCSS ↔ Sass ↔ LESS, và <code>@import</code> / <code>@use</code> tới file khác (chỉ biên dịch một file; các module có sẵn như <code>sass:math</code> vẫn dùng được).',
          { code: (c) => <code>{c}</code> },
        )}
      </Alert>
    </Stack>
  )
}
