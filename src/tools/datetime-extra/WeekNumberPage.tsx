import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DownloadIcon from '@mui/icons-material/Download'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { formatDate, formatLongDate, formatYMD, isLeap, parseYMD, todayYMD, type YMD } from '../datetime/lib.ts'
import { dayOfYear, isoWeek, isoWeekRange, isoWeeksInYear, usWeek } from './weeks.ts'

const nf = new Intl.NumberFormat(locale())
const dateProps = { inputLabel: { shrink: true } } as const
const fmtShort = new Intl.DateTimeFormat(locale(), { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const short = (a: YMD) => fmtShort.format(Date.UTC(a.y, a.m - 1, a.d))

export default function WeekNumberPage() {
  const today = todayYMD()
  const [text, setText] = useState(() => formatYMD(today))
  const date = parseYMD(text)
  const w = date ? isoWeek(date) : null
  const [year, setYear] = useState(() => isoWeek(today).year)
  const [prevW, setPrevW] = useState(w?.year)
  if (w && prevW !== w.year) {
    setPrevW(w.year)
    setYear(w.year)
  }
  const thisWeek = isoWeek(today)

  const weeks = useMemo(
    () => Array.from({ length: isoWeeksInYear(year) }, (_, i) => ({ week: i + 1, ...isoWeekRange(year, i + 1) })),
    [year],
  )
  const csv = useMemo(
    () => ['week,start,end', ...weeks.map((x) => `${x.week},${formatYMD(x.start)},${formatYMD(x.end)}`)].join('\n'),
    [weeks],
  )
  const plain = useMemo(
    () => weeks.map((x) => `${t('Tuần {week}', { week: x.week })}: ${formatDate(x.start)} – ${formatDate(x.end)}`).join('\n'),
    [weeks],
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Số tuần trong năm')}
        description={t('Xem một ngày thuộc tuần thứ mấy theo chuẩn ISO 8601 và danh sách mọi tuần của một năm.')}
      />
      <Section title={t('Tuần của một ngày')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
            <TextField label={t('Ngày')} type="date" value={text} onChange={(e) => setText(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
            <Button variant="outlined" onClick={() => setText(formatYMD(todayYMD()))}>
              {t('Hôm nay')}
            </Button>
          </Stack>
          {!date || !w ? (
            <Typography color="text.secondary">{t('Chọn một ngày để xem.')}</Typography>
          ) : (
            <>
              <StatGrid
                items={[
                  {
                    label: t('Tuần ISO'),
                    value: t('Tuần {week}', { week: w.week }),
                    primary: true,
                    hint: `${w.year}-W${String(w.week).padStart(2, '0')}`,
                  },
                  {
                    label: t('Từ thứ Hai đến Chủ nhật'),
                    value: `${formatDate(isoWeekRange(w.year, w.week).start)} – ${formatDate(isoWeekRange(w.year, w.week).end)}`,
                  },
                  {
                    label: t('Ngày thứ mấy trong năm'),
                    value: nf.format(dayOfYear(date)),
                    hint: t('trên tổng {days} ngày', { days: isLeap(date.y) ? 366 : 365 }),
                  },
                  { label: t('Số tuần ISO của năm {year}', { year: w.year }), value: nf.format(isoWeeksInYear(w.year)) },
                  { label: t('Tuần kiểu Mỹ'), value: nf.format(usWeek(date)), hint: t('bắt đầu Chủ nhật, tuần 1 chứa ngày 1/1') },
                ]}
              />
              <Typography variant="body2" color="text.secondary">
                {w.year !== date.y
                  ? t('{date} thuộc tuần {week} của năm ISO {year} (khác năm dương lịch).', { date: formatLongDate(date), week: w.week, year: w.year })
                  : t('{date} thuộc tuần {week} của năm {year}.', { date: formatLongDate(date), week: w.week, year: w.year })}
              </Typography>
            </>
          )}
        </Stack>
      </Section>
      <Section
        title={t('Các tuần của năm {year}', { year })}
        action={
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Tooltip title={t('Năm trước')}>
              <span>
                <IconButton onClick={() => setYear((y) => y - 1)} disabled={year <= 1} aria-label={t('Năm trước')}>
                  <ChevronLeftIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={t('Năm sau')}>
              <span>
                <IconButton onClick={() => setYear((y) => y + 1)} disabled={year >= 9998} aria-label={t('Năm sau')}>
                  <ChevronRightIcon />
                </IconButton>
              </span>
            </Tooltip>
            <CopyButton text={plain} />
            <Button size="small" startIcon={<DownloadIcon fontSize="small" />} onClick={() => downloadText(csv, `tuan-${year}.csv`, 'text/csv;charset=utf-8')}>
              CSV
            </Button>
          </Stack>
        }
      >
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {t('Năm {year} có {weeks} tuần ISO. Tuần 1 là tuần chứa thứ Năm đầu tiên của năm (cũng là tuần chứa ngày 4/1).', {
            year,
            weeks: weeks.length,
          })}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gap: 0.75,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
          }}
        >
          {weeks.map((x) => {
            const current = thisWeek.year === year && thisWeek.week === x.week
            const selected = w && w.year === year && w.week === x.week
            return (
              <Stack
                key={x.week}
                direction="row"
                spacing={1.5}
                onClick={() => {
                  setText(formatYMD(x.start))
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                sx={{
                  alignItems: 'center',
                  px: 1.25,
                  py: 0.75,
                  borderRadius: 1,
                  border: 1,
                  cursor: 'pointer',
                  borderColor: selected ? 'primary.main' : 'divider',
                  bgcolor: current ? 'action.selected' : 'transparent',
                  '&:hover': { borderColor: 'primary.main' },
                }}
              >
                <Typography sx={{ fontWeight: 700, minWidth: '2.25rem', fontVariantNumeric: 'tabular-nums', color: current ? 'primary.main' : 'text.primary' }}>
                  {String(x.week).padStart(2, '0')}
                </Typography>
                <Typography variant="body2" sx={{ flexGrow: 1, fontVariantNumeric: 'tabular-nums' }}>
                  {short(x.start)} – {short(x.end)}
                  {x.end.y !== x.start.y || x.start.y !== year ? ` (${x.start.y !== year ? x.start.y : x.end.y})` : ''}
                </Typography>
                {current && (
                  <Typography variant="caption" color="primary.main" sx={{ fontWeight: 600 }}>
                    {t('Tuần này')}
                  </Typography>
                )}
              </Stack>
            )
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {t('Bấm vào một tuần để xem chi tiết ở phía trên.')}
        </Typography>
      </Section>
    </Stack>
  )
}
