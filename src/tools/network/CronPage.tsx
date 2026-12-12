import { useEffect, useState, type ReactNode } from 'react'
import cronstrue from 'cronstrue/i18n'
import { CronExpressionParser } from 'cron-parser'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { language, locale, t, tRich } from '../../i18n/index.ts'
import { Code, MONO, Section } from './common.tsx'

const PRESETS: [string, string][] = [
  [t('Mỗi phút'), '* * * * *'],
  [t('Mỗi 5 phút'), '*/5 * * * *'],
  [t('Mỗi 15 phút'), '*/15 * * * *'],
  [t('Mỗi giờ'), '0 * * * *'],
  [t('Mỗi 6 giờ'), '0 */6 * * *'],
  [t('Hằng ngày lúc 0h'), '0 0 * * *'],
  [t('9h sáng thứ 2–6'), '0 9 * * 1-5'],
  [t('Chủ nhật hằng tuần'), '0 0 * * 0'],
  [t('Ngày 1 hằng tháng'), '0 0 1 * *'],
  [t('Hằng quý'), '0 0 1 */3 *'],
  [t('Hằng năm (1/1)'), '0 0 1 1 *'],
]

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

// Tên tháng / thứ lấy từ Intl theo ngôn ngữ đang dùng (2024-01-07 là Chủ nhật)
const intlNames = (count: number, options: Intl.DateTimeFormatOptions, dateOf: (i: number) => number) => {
  const fmt = new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' })
  return Array.from({ length: count }, (_, i) => {
    const s = fmt.format(dateOf(i))
    return s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1)
  })
}
const MONTHS = intlNames(12, { month: 'long' }, (i) => Date.UTC(2024, i, 1))
const WEEKDAYS = intlNames(7, { weekday: 'long' }, (i) => Date.UTC(2024, 0, 7 + i))

// cronstrue đặt tên locale riêng; ngôn ngữ nó không có (vd hi) thì giải thích bằng tiếng Anh
const CRONSTRUE_LOCALES: Record<string, string> = {
  vi: 'vi', en: 'en', zh: 'zh_CN', es: 'es', fr: 'fr', ar: 'ar', pt: 'pt_BR', ru: 'ru', ja: 'ja',
}
const CRON_LOCALE = CRONSTRUE_LOCALES[language().code] ?? 'en'

interface FieldSpec {
  label: string
  /** Nhãn của kiểu "mọi giá trị" */
  every: string
  /** Câu "mỗi [ô nhập] <đơn vị>" — cả câu là một khoá vì trật tự từ khác nhau giữa các ngôn ngữ */
  step: (input: ReactNode) => ReactNode
  min: number
  max: number
  names?: string[]
}

/** Phần chữ nằm cạnh ô nhập trong các câu dựng bằng tRich. */
const word = (c: string) => (c ? <Typography variant="body2">{c}</Typography> : null)

const FIELDS: FieldSpec[] = [
  { label: t('Phút@@field'), every: t('Mọi phút'), step: (input) => tRich('<s>mỗi</s>{input}<s>phút</s>', { s: word, input }), min: 0, max: 59 },
  { label: t('Giờ@@field'), every: t('Mọi giờ'), step: (input) => tRich('<s>mỗi</s>{input}<s>giờ</s>', { s: word, input }), min: 0, max: 23 },
  { label: t('Ngày trong tháng'), every: t('Mọi ngày'), step: (input) => tRich('<s>mỗi</s>{input}<s>ngày</s>', { s: word, input }), min: 1, max: 31 },
  { label: t('Tháng@@field'), every: t('Mọi tháng'), step: (input) => tRich('<s>mỗi</s>{input}<s>tháng</s>', { s: word, input }), min: 1, max: 12, names: MONTHS },
  { label: t('Thứ trong tuần'), every: t('Mọi thứ'), step: (input) => tRich('<s>mỗi</s>{input}<s>thứ</s>', { s: word, input }), min: 0, max: 6, names: WEEKDAYS },
]

type Mode = 'every' | 'step' | 'list' | 'range' | 'custom'

function modeOf(value: string): Mode {
  if (value === '*') return 'every'
  if (/^\*\/\d+$/.test(value)) return 'step'
  if (/^\d+(,\d+)*$/.test(value)) return 'list'
  if (/^\d+-\d+$/.test(value)) return 'range'
  return 'custom'
}

const range = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => min + i)

function FieldEditor({ spec, value, onChange }: { spec: FieldSpec; value: string; onChange: (v: string) => void }) {
  const mode = modeOf(value)
  const options = range(spec.min, spec.max)
  const nameOf = (n: number) => (spec.names ? spec.names[n - spec.min] : String(n))
  const setMode = (m: Mode) => {
    if (m === 'every') onChange('*')
    else if (m === 'step') onChange(`*/${spec.max >= 59 ? 5 : 2}`)
    else if (m === 'list') onChange(String(spec.min))
    else if (m === 'range') onChange(`${spec.min}-${Math.min(spec.max, spec.min + (spec.max >= 23 ? 5 : 4))}`)
    else onChange(value)
  }
  const list = mode === 'list' ? value.split(',').map(Number).filter((n) => n >= spec.min && n <= spec.max) : []
  const [from, to] = mode === 'range' ? value.split('-').map(Number) : [spec.min, spec.max]
  const mono = { htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }

  return (
    <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '150px 190px minmax(0, 1fr)' }, alignItems: 'center' }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {spec.label} <Typography component="span" variant="caption" color="text.secondary">({spec.min}–{spec.max})</Typography>
      </Typography>
      <TextField
        select
        size="small"
        value={mode}
        onChange={(e) => setMode(e.target.value as Mode)}
        slotProps={{ htmlInput: { 'aria-label': t('Kiểu lặp của {field}', { field: spec.label }) } }}
      >
        <MenuItem value="every">{spec.every}</MenuItem>
        <MenuItem value="step">{t('Cách đều')}</MenuItem>
        <MenuItem value="list">{t('Giá trị cụ thể')}</MenuItem>
        <MenuItem value="range">{t('Trong khoảng')}</MenuItem>
        <MenuItem value="custom" disabled={mode !== 'custom'}>{t('Tuỳ biến')}</MenuItem>
      </TextField>
      <Box sx={{ minWidth: 0 }}>
        {mode === 'every' && <Typography variant="body2" color="text.secondary">—</Typography>}
        {mode === 'step' && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {spec.step(
              <TextField
                size="small"
                type="number"
                value={value.slice(2)}
                onChange={(e) => {
                  const n = Math.floor(Number(e.target.value))
                  if (n >= 1 && n <= spec.max) onChange(`*/${n}`)
                }}
                sx={{ width: 90 }}
                slotProps={{ htmlInput: { min: 1, max: spec.max, 'aria-label': t('Bước của {field}', { field: spec.label }) } }}
              />,
            )}
          </Stack>
        )}
        {mode === 'list' && (
          <TextField
            select
            fullWidth
            size="small"
            value={list}
            onChange={(e) => {
              const picked = (e.target.value as unknown as number[]).slice().sort((a, b) => a - b)
              if (picked.length > 0) onChange(picked.join(','))
            }}
            slotProps={{
              select: { multiple: true, renderValue: (v) => (v as number[]).map(nameOf).join(', ') },
              htmlInput: { 'aria-label': t('Giá trị của {field}', { field: spec.label }) },
            }}
          >
            {options.map((n) => (
              <MenuItem key={n} value={n}>
                {nameOf(n)}
              </MenuItem>
            ))}
          </TextField>
        )}
        {mode === 'range' && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {tRich('<s>từ</s>{from}<s>đến</s>{to}', {
              s: word,
              from: (
                <TextField select size="small" value={from} onChange={(e) => onChange(`${e.target.value}-${Math.max(Number(e.target.value), to)}`)} sx={{ minWidth: 110 }} slotProps={{ htmlInput: { 'aria-label': t('Từ ({field})', { field: spec.label }) } }}>
                  {options.map((n) => <MenuItem key={n} value={n}>{nameOf(n)}</MenuItem>)}
                </TextField>
              ),
              to: (
                <TextField select size="small" value={to} onChange={(e) => onChange(`${Math.min(from, Number(e.target.value))}-${e.target.value}`)} sx={{ minWidth: 110 }} slotProps={{ htmlInput: { 'aria-label': t('Đến ({field})', { field: spec.label }) } }}>
                  {options.map((n) => <MenuItem key={n} value={n}>{nameOf(n)}</MenuItem>)}
                </TextField>
              ),
            })}
          </Stack>
        )}
        {mode === 'custom' && (
          <TextField
            size="small"
            fullWidth
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\s+/g, '') || '*')}
            helperText={t('Biểu thức riêng (vd 1-5/2, MON-FRI, L, 15W)')}
            slotProps={mono}
          />
        )}
      </Box>
    </Box>
  )
}

const TIMEZONES: string[] = (() => {
  try {
    return ['UTC', ...Intl.supportedValuesOf('timeZone')]
  } catch {
    return ['UTC', 'Asia/Ho_Chi_Minh']
  }
})()

const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function relative(date: Date, now: number): string {
  const minutes = Math.round((date.getTime() - now) / 60000)
  if (minutes < 1) return t('trong chưa đầy 1 phút')
  if (minutes < 60) return t('sau {minutes} phút', { minutes })
  if (minutes < 48 * 60) return t('sau {hours} giờ {minutes} phút', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
  return t('sau {days} ngày', { days: Math.round(minutes / 1440) })
}

export default function CronPage() {
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5')
  const [tz, setTz] = useState(LOCAL_TZ)
  // "Bây giờ" là state để render thuần; tự làm mới mỗi 30 giây cho lịch chạy luôn đúng
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const trimmed = expr.trim()
  const normalized = MACROS[trimmed.toLowerCase()] ?? trimmed
  const parts = normalized.split(/\s+/).filter(Boolean)

  let description = ''
  let error = ''
  let runs: Date[] = []
  if (!trimmed) {
    error = t('Nhập một biểu thức cron.')
  } else if (parts.length < 5 || parts.length > 6) {
    error = t('Biểu thức cron cần 5 trường (phút giờ ngày tháng thứ), hoặc 6 nếu có giây — đang có {count}.', { count: parts.length })
  } else {
    try {
      runs = CronExpressionParser.parse(normalized, { tz, currentDate: new Date(now) })
        .take(8)
        .map((d) => d.toDate())
      description = cronstrue.toString(normalized, { locale: CRON_LOCALE, use24HourTimeFormat: true })
    } catch (e) {
      error = t('Biểu thức không hợp lệ: {message}', { message: e instanceof Error ? e.message : String(e) })
    }
  }

  const builderParts = parts.length === 5 ? parts : null
  const setField = (i: number, v: string) => {
    if (!builderParts) return
    setExpr(builderParts.map((p, j) => (j === i ? v : p)).join(' '))
  }
  const fmt = new Intl.DateTimeFormat(locale(), { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' })

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Cron Expression Generator')}
        description={t('Dựng biểu thức cron bằng các ô chọn hoặc gõ trực tiếp, xem giải thích bằng tiếng Việt và những lần chạy sắp tới.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <TextField
              fullWidth
              label={t('Biểu thức cron')}
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              error={Boolean(error)}
              helperText={error || t('phút  giờ  ngày-trong-tháng  tháng  thứ-trong-tuần')}
              autoComplete="off"
              slotProps={{
                htmlInput: { spellCheck: false, style: { fontFamily: MONO, fontSize: '1.25rem', letterSpacing: 1 } },
                inputLabel: { shrink: true },
              }}
            />
            <Box sx={{ pt: 1.25 }}>
              <CopyButton text={trimmed} size="medium" />
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {PRESETS.map(([label, value]) => (
              <Chip
                key={value}
                label={label}
                size="small"
                clickable
                color={normalized === value ? 'primary' : 'default'}
                variant={normalized === value ? 'filled' : 'outlined'}
                onClick={() => setExpr(value)}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {description && (
        <Alert severity="success" icon={false} sx={{ '& .MuiAlert-message': { fontSize: '1rem' } }}>
          <b>{description}</b>
          {MACROS[trimmed.toLowerCase()] && (
            <Typography variant="caption" sx={{ display: 'block' }}>
              {tRich('<code>{short}</code> là cách viết tắt của <code>{full}</code>.', {
                code: (c) => <Code>{c}</Code>,
                short: trimmed,
                full: normalized,
              })}
            </Typography>
          )}
        </Alert>
      )}

      <Section title={t('Trình dựng')}>
        {builderParts ? (
          <Stack spacing={2}>
            {FIELDS.map((spec, i) => (
              <FieldEditor key={spec.label} spec={spec} value={builderParts[i]} onChange={(v) => setField(i, v)} />
            ))}
            <Typography variant="caption" color="text.secondary">
              {tRich('Lưu ý: khi cả "ngày trong tháng" và "thứ trong tuần" đều khác <code>*</code>, cron chạy khi <b>một trong hai</b> khớp.', {
                code: (c) => <Code>{c}</Code>,
                b: (c) => <b>{c}</b>,
              })}
            </Typography>
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('Trình dựng chỉ hỗ trợ biểu thức 5 trường chuẩn. Sửa biểu thức ở trên hoặc chọn một mẫu có sẵn.')}
          </Typography>
        )}
      </Section>

      <Section
        title={t('Các lần chạy tiếp theo')}
        action={
          <Autocomplete
            size="small"
            disableClearable
            options={TIMEZONES}
            value={tz}
            onChange={(_, v) => setTz(v)}
            sx={{ width: { xs: 190, sm: 260 } }}
            renderInput={(params) => <TextField {...params} label={t('Múi giờ')} />}
          />
        }
      >
        {runs.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {error ? t('Sửa biểu thức để xem lịch chạy.') : t('Biểu thức này không còn lần chạy nào trong tương lai.')}
          </Typography>
        ) : (
          <Stack component="ol" spacing={0.75} sx={{ m: 0, pl: 3 }}>
            {runs.map((d) => (
              <li key={d.getTime()}>
                <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {fmt.format(d)}
                </Typography>{' '}
                <Typography variant="caption" color="text.secondary">
                  ({relative(d, now)})
                </Typography>
              </li>
            ))}
          </Stack>
        )}
      </Section>
    </Stack>
  )
}
