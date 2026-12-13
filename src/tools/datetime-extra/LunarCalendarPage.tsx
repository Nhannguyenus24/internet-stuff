import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { addDays, compareYMD, daysInMonth, formatDate, formatLongDate, formatYMD, parseYMD, todayYMD, weekday, type YMD } from '../datetime/lib.ts'
import {
  dayCanChi,
  hoangDaoHours,
  isTietKhiStart,
  jdFromDate,
  leapMonthOf,
  lunarMonthLength,
  lunarToSolar,
  monthCanChi,
  solarToLunar,
  TIET_KHI,
  tietKhiIndex,
  yearCanChi,
  ZODIAC_ANIMAL,
  CHI,
  type Lunar,
} from './lunar.ts'
import { observancesOn } from './holidays.ts'

const dateProps = { inputLabel: { shrink: true } } as const
const fmtMonthYear = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fmtShortWeekday = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' })
// 5/1/2026 là thứ Hai → tên thứ Hai…Chủ nhật theo ngôn ngữ đang dùng
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => fmtShortWeekday.format(Date.UTC(2026, 0, 5 + i)))

const lunarOf = (a: YMD) => solarToLunar(a.d, a.m, a.y)
const pad = (n: number) => String(n).padStart(2, '0')

function lunarShort(l: Lunar): string {
  return `${pad(l.day)}/${pad(l.month)}${l.leap ? '*' : ''}/${l.year}`
}

function hourRange(from: number, to: number): string {
  return `${from}h–${to}h`
}

function DayDetails({ date }: { date: YMD }) {
  const l = lunarOf(date)
  const jd = jdFromDate(date.d, date.m, date.y)
  const len = lunarMonthLength(l.month, l.year, l.leap)
  const obs = observancesOn(date, l)
  const tk = tietKhiIndex(jd)
  const leap = leapMonthOf(l.year)
  const animal = ZODIAC_ANIMAL[CHI.indexOf(yearCanChi(l.year).split(' ')[1])]
  const hours = hoangDaoHours(jd)

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="body2" color="text.secondary">
          {formatLongDate(date)}
        </Typography>
        <Typography variant="h5" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>
          {l.leap
            ? t('Ngày {day} tháng {month} (nhuận) năm {year}', { day: l.day, month: l.month, year: yearCanChi(l.year) })
            : t('Ngày {day} tháng {month} năm {year}', { day: l.day, month: l.month, year: yearCanChi(l.year) })}
        </Typography>
      </Box>
      {obs.length > 0 && (
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
          {obs.map((o) => (
            <Chip key={o.name} label={o.name} color={o.official ? 'error' : 'primary'} variant={o.official ? 'filled' : 'outlined'} />
          ))}
        </Stack>
      )}
      <StatGrid
        min={170}
        items={[
          {
            label: t('Âm lịch'),
            value: lunarShort(l),
            primary: true,
            hint: len === 30 ? t('Tháng đủ (30 ngày)') : t('Tháng thiếu (29 ngày)'),
          },
          { label: t('Ngày (can chi)'), value: dayCanChi(jd) },
          { label: t('Tháng (can chi)'), value: monthCanChi(l.month, l.year), hint: l.leap ? t('Tháng nhuận') : undefined },
          {
            label: t('Năm (can chi)'),
            value: `${yearCanChi(l.year)} ${animal}`,
            hint: leap ? t('Năm nhuận, nhuận tháng {month}', { month: leap }) : undefined,
          },
          {
            label: t('Tiết khí'),
            value: TIET_KHI[tk],
            hint: isTietKhiStart(jd) ? t('Bắt đầu từ hôm nay') : undefined,
          },
        ]}
      />
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t('Giờ hoàng đạo')}
        </Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
          {hours.map((h) => (
            <Chip key={h.chi} variant="outlined" label={`${h.chi} (${hourRange(h.from, h.to)})`} />
          ))}
        </Stack>
      </Box>
    </Stack>
  )
}

function SolarToLunar({ date, onDate }: { date: YMD; onDate: (d: YMD) => void }) {
  const [text, setText] = useState(formatYMD(date))
  const [prev, setPrev] = useState(date)
  if (prev !== date) {
    setPrev(date)
    setText(formatYMD(date))
  }
  const parsed = parseYMD(text)
  const inRange = parsed && parsed.y >= 1800 && parsed.y <= 2199
  return (
    <Section title={t('Dương lịch → Âm lịch')}>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <TextField
            label={t('Ngày dương lịch')}
            type="date"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              const p = parseYMD(e.target.value)
              if (p && p.y >= 1800 && p.y <= 2199) onDate(p)
            }}
            slotProps={dateProps}
            sx={{ flex: 1 }}
          />
          <Button variant="outlined" onClick={() => onDate(todayYMD())}>
            {t('Hôm nay')}
          </Button>
        </Stack>
        {parsed && !inRange ? (
          <Alert severity="warning">{t('Chỉ hỗ trợ các năm từ 1800 đến 2199.')}</Alert>
        ) : (
          <DayDetails date={date} />
        )}
      </Stack>
    </Section>
  )
}

function LunarToSolar({ onDate }: { onDate: (d: YMD) => void }) {
  const today = lunarOf(todayYMD())
  const [day, setDay] = useState(String(today.day))
  const [month, setMonth] = useState(String(today.month))
  const [year, setYear] = useState(String(today.year))
  const [leap, setLeap] = useState(false)
  const y = Number(year)
  const validYear = /^\d{4}$/.test(year) && y >= 1800 && y <= 2199
  const leapMonth = validYear ? leapMonthOf(y) : 0
  const canLeap = leapMonth === Number(month)
  const res = validYear ? lunarToSolar({ day: Number(day), month: Number(month), year: y, leap: leap && canLeap }) : null
  const solar: YMD | null = res ? { y: res.y, m: res.m, d: res.d } : null

  return (
    <Section title={t('Âm lịch → Dương lịch')}>
      <Stack spacing={2.5}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr)) auto' }, alignItems: 'center' }}>
          <TextField select label={t('Ngày')} value={day} onChange={(e) => setDay(e.target.value)}>
            {Array.from({ length: 30 }, (_, i) => (
              <MenuItem key={i} value={String(i + 1)}>
                {i + 1}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label={t('Tháng')} value={month} onChange={(e) => setMonth(e.target.value)}>
            {Array.from({ length: 12 }, (_, i) => (
              <MenuItem key={i} value={String(i + 1)}>
                {i + 1}
                {leapMonth === i + 1 ? ` (${t('có nhuận')})` : ''}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={t('Năm âm lịch')}
            value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
            error={!validYear}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' } }}
          />
          <FormControlLabel
            sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
            control={<Checkbox checked={leap && canLeap} disabled={!canLeap} onChange={(e) => setLeap(e.target.checked)} />}
            label={t('Tháng nhuận')}
          />
        </Box>
        {validYear && (
          <Typography variant="body2" color="text.secondary">
            {leapMonth
              ? t('Năm {name} ({year}) nhuận tháng {month}.', { name: yearCanChi(y), year: y, month: leapMonth })
              : t('Năm {name} ({year}) không có tháng nhuận.', { name: yearCanChi(y), year: y })}
          </Typography>
        )}
        {!validYear && <Alert severity="warning">{t('Chỉ hỗ trợ các năm từ 1800 đến 2199.')}</Alert>}
        {validYear && !solar && <Alert severity="error">{t('Tháng này chỉ có 29 ngày — không có ngày 30.')}</Alert>}
        {solar && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="body2" color="text.secondary">
                {t('Dương lịch')}
              </Typography>
              <Typography variant="h5" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>
                {formatLongDate(solar)}
              </Typography>
            </Box>
            <Button variant="outlined" onClick={() => onDate(solar)}>
              {t('Xem chi tiết')}
            </Button>
          </Stack>
        )}
      </Stack>
    </Section>
  )
}

interface Cell {
  date: YMD
  lunar: Lunar
  inMonth: boolean
  official: boolean
  names: string[]
}

function MonthGrid({ selected, onSelect }: { selected: YMD; onSelect: (d: YMD) => void }) {
  const [view, setView] = useState({ y: selected.y, m: selected.m })
  const [prevSel, setPrevSel] = useState(selected)
  if (prevSel !== selected) {
    setPrevSel(selected)
    if (selected.y !== view.y || selected.m !== view.m) setView({ y: selected.y, m: selected.m })
  }
  const today = todayYMD()
  const cells = useMemo(() => {
    const first: YMD = { y: view.y, m: view.m, d: 1 }
    const lead = (weekday(first) + 6) % 7 // tuần bắt đầu từ thứ Hai
    const total = Math.ceil((lead + daysInMonth(view.y, view.m)) / 7) * 7
    const out: Cell[] = []
    for (let i = 0; i < total; i++) {
      const date = addDays(first, i - lead)
      const lunar = lunarOf(date)
      const obs = observancesOn(date, lunar)
      out.push({ date, lunar, inMonth: date.m === view.m, official: obs.some((o) => o.official), names: obs.map((o) => o.name) })
    }
    return out
  }, [view])
  const move = (n: number) => {
    const total = view.y * 12 + view.m - 1 + n
    const y = Math.floor(total / 12)
    if (y < 1800 || y > 2199) return
    setView({ y, m: (total % 12) + 1 })
  }
  const monthEvents = cells.filter((c) => c.inMonth && c.names.length > 0)
  const firstLunar = cells.find((c) => c.inMonth)?.lunar
  const lastLunar = cells.findLast((c) => c.inMonth)?.lunar

  return (
    <Section
      title={fmtMonthYear.format(Date.UTC(view.y, view.m - 1, 1))}
      action={
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Tooltip title={t('Tháng trước')}>
            <IconButton onClick={() => move(-1)} aria-label={t('Tháng trước')}>
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>
          <Button size="small" onClick={() => onSelect(today)}>
            {t('Hôm nay')}
          </Button>
          <Tooltip title={t('Tháng sau')}>
            <IconButton onClick={() => move(1)} aria-label={t('Tháng sau')}>
              <ChevronRightIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      }
    >
      {firstLunar && lastLunar && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {t('Âm lịch: {from} → {to}', { from: lunarShort(firstLunar), to: lunarShort(lastLunar) })}
        </Typography>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: { xs: 0.5, sm: 0.75 } }}>
        {WEEKDAYS.map((w, i) => (
          <Typography
            key={w}
            variant="caption"
            sx={{ textAlign: 'center', fontWeight: 600, color: i === 6 ? 'error.main' : 'text.secondary', py: 0.5 }}
          >
            {w}
          </Typography>
        ))}
        {cells.map((c) => {
          const isSel = compareYMD(c.date, selected) === 0
          const isToday = compareYMD(c.date, today) === 0
          const sunday = weekday(c.date) === 0
          const special = c.lunar.day === 1 || c.lunar.day === 15
          const lunarLabel = c.lunar.day === 1 ? `${c.lunar.day}/${c.lunar.month}${c.lunar.leap ? '*' : ''}` : String(c.lunar.day)
          return (
            <Tooltip key={formatYMD(c.date)} title={c.names.join(' · ')} disableInteractive>
              <ButtonBase
                onClick={() => onSelect(c.date)}
                aria-label={`${formatDate(c.date)} — ${lunarShort(c.lunar)}${c.names.length ? ` — ${c.names.join(', ')}` : ''}`}
                aria-pressed={isSel}
                sx={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  borderRadius: 1,
                  border: 1,
                  borderColor: isSel ? 'primary.main' : 'divider',
                  outline: isSel ? '1px solid' : 'none',
                  outlineColor: 'primary.main',
                  bgcolor: isToday ? 'action.selected' : c.names.length ? 'action.hover' : 'transparent',
                  opacity: c.inMonth ? 1 : 0.4,
                  p: { xs: 0.5, sm: 0.75 },
                  minHeight: { xs: 52, sm: 64 },
                  '&:hover': { borderColor: 'primary.main' },
                }}
              >
                <Typography
                  sx={{
                    fontWeight: 700,
                    fontSize: { xs: '1rem', sm: '1.15rem' },
                    lineHeight: 1.2,
                    textAlign: 'left',
                    color: c.official || sunday ? 'error.main' : 'text.primary',
                  }}
                >
                  {c.date.d}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    textAlign: 'right',
                    mt: 'auto',
                    fontWeight: special ? 700 : 400,
                    color: special ? 'primary.main' : 'text.secondary',
                    lineHeight: 1.2,
                  }}
                >
                  {lunarLabel}
                </Typography>
                {c.names.length > 0 && (
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      bgcolor: c.official ? 'error.main' : 'primary.main',
                      alignSelf: 'flex-start',
                      mt: -0.75,
                    }}
                  />
                )}
              </ButtonBase>
            </Tooltip>
          )
        })}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        {t('Số nhỏ là ngày âm lịch; "1/m" đánh dấu mùng 1 của tháng âm m, dấu * là tháng nhuận. Màu đỏ: Chủ nhật và ngày nghỉ lễ.')}
      </Typography>
      {monthEvents.length > 0 && (
        <Stack spacing={0.75} sx={{ mt: 2 }}>
          {monthEvents.map((c) => (
            <Stack
              key={formatYMD(c.date)}
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'baseline', cursor: 'pointer' }}
              onClick={() => onSelect(c.date)}
            >
              <Typography
                variant="body2"
                sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, minWidth: '6.5rem', color: c.official ? 'error.main' : 'text.primary' }}
              >
                {formatDate(c.date)}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: '4.5rem', fontVariantNumeric: 'tabular-nums' }}>
                {`${c.lunar.day}/${c.lunar.month}${c.lunar.leap ? '*' : ''}`}
              </Typography>
              <Typography variant="body2">{c.names.join(' · ')}</Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Section>
  )
}

export default function LunarCalendarPage() {
  const [date, setDate] = useState<YMD>(() => todayYMD())
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi lịch âm dương')}
        description={t('Đổi ngày dương ↔ âm theo lịch Việt Nam (múi giờ UTC+7), kèm can chi, tiết khí, giờ hoàng đạo và ngày lễ.')}
      />
      <SolarToLunar date={date} onDate={setDate} />
      <MonthGrid selected={date} onSelect={setDate} />
      <LunarToSolar onDate={setDate} />
      <Typography variant="caption" color="text.secondary">
        {t('Tính theo thuật toán thiên văn của Hồ Ngọc Đức, cho kết quả trùng với lịch âm do Việt Nam ban hành. Lịch Trung Quốc (UTC+8) đôi khi lệch một ngày hoặc khác tháng nhuận.')}
      </Typography>
    </Stack>
  )
}
