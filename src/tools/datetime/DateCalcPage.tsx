import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import {
  addDays,
  addDuration,
  calendarDiff,
  compareYMD,
  countWeekdays,
  durationText,
  formatLongDate,
  formatYMD,
  parseYMD,
  todayYMD,
  unitText,
  ymdText,
} from './lib.ts'

const nf = new Intl.NumberFormat(locale())

const dateProps = { inputLabel: { shrink: true } } as const

function DiffSection() {
  const [from, setFrom] = useState(() => formatYMD(todayYMD()))
  const [to, setTo] = useState(() => formatYMD(addDays(todayYMD(), 30)))
  const [includeEnd, setIncludeEnd] = useState(false)
  const a0 = parseYMD(from)
  const b0 = parseYMD(to)

  let body = <Typography color="text.secondary">{t('Chọn đủ hai ngày để tính.')}</Typography>
  if (a0 && b0) {
    const swapped = compareYMD(a0, b0) > 0
    const [a, b] = swapped ? [b0, a0] : [a0, b0]
    const end = includeEnd ? addDays(b, 1) : b
    const diff = calendarDiff(a, end)
    const working = countWeekdays(a, diff.totalDays)
    body = (
      <Stack spacing={2}>
        {swapped && <Alert severity="info">{t('Ngày bắt đầu sau ngày kết thúc — đã tự đổi chỗ để tính.')}</Alert>}
        <StatGrid
          items={[
            { label: t('Khoảng cách'), value: ymdText(diff.years, diff.months, diff.days), primary: true },
            { label: t('Tổng số ngày'), value: nf.format(diff.totalDays) },
            {
              label: t('Tuần'),
              value: durationText(
                diff.totalDays % 7
                  ? [[Math.floor(diff.totalDays / 7), 'week'], [diff.totalDays % 7, 'day']]
                  : [[Math.floor(diff.totalDays / 7), 'week']],
              ),
            },
            { label: t('Ngày làm việc (T2–T6)'), value: nf.format(working), hint: t('chưa trừ ngày lễ') },
            { label: t('Ngày cuối tuần'), value: nf.format(diff.totalDays - working) },
            { label: t('Tổng số tháng'), value: nf.format(diff.totalMonths), hint: diff.days ? t('lẻ {duration}', { duration: unitText(diff.days, 'day') }) : undefined },
            { label: t('Giờ'), value: nf.format(diff.totalDays * 24) },
          ]}
        />
        <Typography variant="body2" color="text.secondary">
          {includeEnd
            ? t('Từ {from} đến {to} (tính cả ngày kết thúc).', { from: formatLongDate(a), to: formatLongDate(b) })
            : t('Từ {from} đến {to}.', { from: formatLongDate(a), to: formatLongDate(b) })}
        </Typography>
      </Stack>
    )
  }

  return (
    <Section title={t('Khoảng cách giữa hai ngày')}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <TextField label={t('Từ ngày')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <TextField label={t('Đến ngày')} type="date" value={to} onChange={(e) => setTo(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <FormControlLabel
            control={<Checkbox checked={includeEnd} onChange={(e) => setIncludeEnd(e.target.checked)} />}
            label={t('Tính cả ngày kết thúc')}
          />
        </Stack>
        {body}
      </Stack>
    </Section>
  )
}

const FIELDS = [
  ['years', t('Năm')],
  ['months', t('Tháng')],
  ['weeks', t('Tuần')],
  ['days', t('Ngày')],
] as const

function AddSection() {
  const [start, setStart] = useState(() => formatYMD(todayYMD()))
  const [sign, setSign] = useState<1 | -1>(1)
  const [amount, setAmount] = useState({ years: '', months: '', weeks: '', days: '30' })
  const a = parseYMD(start)
  const nums = {
    years: Number(amount.years || 0),
    months: Number(amount.months || 0),
    weeks: Number(amount.weeks || 0),
    days: Number(amount.days || 0),
  }
  const invalid = Object.values(nums).some((n) => !Number.isInteger(n) || n < 0 || n > 1_000_000)
  const result = a && !invalid ? addDuration(a, nums, sign) : null
  const inRange = result && result.y >= 1 && result.y <= 9999

  return (
    <Section title={t('Cộng / trừ ngày')}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <TextField label={t('Ngày bắt đầu')} type="date" value={start} onChange={(e) => setStart(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={sign}
            onChange={(_, v: 1 | -1 | null) => v && setSign(v)}
            aria-label={t('Cộng hay trừ')}
          >
            <ToggleButton value={1}>{t('Cộng thêm')}</ToggleButton>
            <ToggleButton value={-1}>{t('Trừ đi')}</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' } }}>
          {FIELDS.map(([key, label]) => (
            <TextField
              key={key}
              label={label}
              value={amount[key]}
              placeholder="0"
              onChange={(e) => setAmount((s) => ({ ...s, [key]: e.target.value.replace(/[^\d]/g, '') }))}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' } }}
            />
          ))}
        </Box>
        {!a && <Typography color="text.secondary">{t('Chọn ngày bắt đầu để tính.')}</Typography>}
        {a && (invalid || !inRange) && <Alert severity="error">{t('Khoảng thời gian quá lớn — kết quả nằm ngoài lịch.')}</Alert>}
        {result && inRange && (
          <StatGrid
            min={220}
            items={[
              {
                label: t('Kết quả'),
                value: formatLongDate(result),
                primary: true,
                hint: t('Năm và tháng được cộng trước, rồi đến tuần và ngày'),
              },
            ]}
          />
        )}
      </Stack>
    </Section>
  )
}

export default function DateCalcPage() {
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính ngày')}
        description={t('Đếm số ngày giữa hai mốc thời gian, hoặc cộng/trừ một khoảng thời gian từ một ngày.')}
      />
      <DiffSection />
      <AddSection />
    </Stack>
  )
}
