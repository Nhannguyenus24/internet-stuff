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
import {
  addDays,
  addDuration,
  calendarDiff,
  compareYMD,
  countWeekdays,
  formatVi,
  formatYMD,
  parseYMD,
  todayYMD,
  weekday,
  WEEKDAYS_VI,
  ymdText,
} from './lib.ts'

const nf = new Intl.NumberFormat('vi-VN')

const dateProps = { inputLabel: { shrink: true } } as const

function DiffSection() {
  const [from, setFrom] = useState(() => formatYMD(todayYMD()))
  const [to, setTo] = useState(() => formatYMD(addDays(todayYMD(), 30)))
  const [includeEnd, setIncludeEnd] = useState(false)
  const a0 = parseYMD(from)
  const b0 = parseYMD(to)

  let body = <Typography color="text.secondary">Chọn đủ hai ngày để tính.</Typography>
  if (a0 && b0) {
    const swapped = compareYMD(a0, b0) > 0
    const [a, b] = swapped ? [b0, a0] : [a0, b0]
    const end = includeEnd ? addDays(b, 1) : b
    const diff = calendarDiff(a, end)
    const working = countWeekdays(a, diff.totalDays)
    body = (
      <Stack spacing={2}>
        {swapped && <Alert severity="info">Ngày bắt đầu sau ngày kết thúc — đã tự đổi chỗ để tính.</Alert>}
        <StatGrid
          items={[
            { label: 'Khoảng cách', value: ymdText(diff.years, diff.months, diff.days), primary: true },
            { label: 'Tổng số ngày', value: nf.format(diff.totalDays) },
            {
              label: 'Tuần',
              value: `${nf.format(Math.floor(diff.totalDays / 7))} tuần${diff.totalDays % 7 ? ` ${diff.totalDays % 7} ngày` : ''}`,
            },
            { label: 'Ngày làm việc (T2–T6)', value: nf.format(working), hint: 'chưa trừ ngày lễ' },
            { label: 'Ngày cuối tuần', value: nf.format(diff.totalDays - working) },
            { label: 'Tổng số tháng', value: nf.format(diff.totalMonths), hint: diff.days ? `lẻ ${diff.days} ngày` : undefined },
            { label: 'Giờ', value: nf.format(diff.totalDays * 24) },
          ]}
        />
        <Typography variant="body2" color="text.secondary">
          Từ {WEEKDAYS_VI[weekday(a)]}, {formatVi(a)} đến {WEEKDAYS_VI[weekday(b)]}, {formatVi(b)}
          {includeEnd ? ' (tính cả ngày kết thúc)' : ''}.
        </Typography>
      </Stack>
    )
  }

  return (
    <Section title="Khoảng cách giữa hai ngày">
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <TextField label="Từ ngày" type="date" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <TextField label="Đến ngày" type="date" value={to} onChange={(e) => setTo(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <FormControlLabel
            control={<Checkbox checked={includeEnd} onChange={(e) => setIncludeEnd(e.target.checked)} />}
            label="Tính cả ngày kết thúc"
          />
        </Stack>
        {body}
      </Stack>
    </Section>
  )
}

const FIELDS = [
  ['years', 'Năm'],
  ['months', 'Tháng'],
  ['weeks', 'Tuần'],
  ['days', 'Ngày'],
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
    <Section title="Cộng / trừ ngày">
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <TextField label="Ngày bắt đầu" type="date" value={start} onChange={(e) => setStart(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={sign}
            onChange={(_, v: 1 | -1 | null) => v && setSign(v)}
            aria-label="Cộng hay trừ"
          >
            <ToggleButton value={1}>Cộng thêm</ToggleButton>
            <ToggleButton value={-1}>Trừ đi</ToggleButton>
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
        {!a && <Typography color="text.secondary">Chọn ngày bắt đầu để tính.</Typography>}
        {a && (invalid || !inRange) && <Alert severity="error">Khoảng thời gian quá lớn — kết quả nằm ngoài lịch.</Alert>}
        {result && inRange && (
          <StatGrid
            min={220}
            items={[
              {
                label: 'Kết quả',
                value: `${WEEKDAYS_VI[weekday(result)]}, ${formatVi(result)}`,
                primary: true,
                hint: 'Năm và tháng được cộng trước, rồi đến tuần và ngày',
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
        title="Tính ngày"
        description="Đếm số ngày giữa hai mốc thời gian, hoặc cộng/trừ một khoảng thời gian từ một ngày."
      />
      <DiffSection />
      <AddSection />
    </Stack>
  )
}
