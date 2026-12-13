import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { compareYMD, dayDiff, formatDate, formatLongDate, formatYMD, parseYMD, todayYMD, weekdayName } from '../datetime/lib.ts'
import type { WeekendMode } from './holidays.ts'
import { addWorkdays, countWorkdays, parseDateLines, type WorkdayConfig } from './workdays.ts'

const nf = new Intl.NumberFormat(locale())
const dateProps = { inputLabel: { shrink: true } } as const
const MAX_SPAN = 365 * 200

interface Settings {
  weekend: WeekendMode
  publicHolidays: boolean
  compensate: boolean
  nationalDayExtra: 'before' | 'after'
  extraOff: string
  extraWork: string
}

function SettingsSection({ s, set, offErrors, workErrors }: { s: Settings; set: (p: Partial<Settings>) => void; offErrors: number[]; workErrors: number[] }) {
  return (
    <Section title={t('Cài đặt')}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap' }}>
          <Typography variant="body2" color="text.secondary">
            {t('Ngày nghỉ hằng tuần')}
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={s.weekend}
            onChange={(_, v: WeekendMode | null) => v && set({ weekend: v })}
            aria-label={t('Ngày nghỉ hằng tuần')}
          >
            <ToggleButton value="sat-sun">{t('Thứ Bảy + Chủ nhật')}</ToggleButton>
            <ToggleButton value="sun">{t('Chỉ Chủ nhật')}</ToggleButton>
            <ToggleButton value="none">{t('Không nghỉ')}</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <FormControlLabel
            control={<Checkbox checked={s.publicHolidays} onChange={(e) => set({ publicHolidays: e.target.checked })} />}
            label={t('Trừ ngày nghỉ lễ, Tết của Việt Nam')}
          />
          <FormControlLabel
            disabled={!s.publicHolidays || s.weekend === 'none'}
            control={<Checkbox checked={s.compensate} onChange={(e) => set({ compensate: e.target.checked })} />}
            label={t('Nghỉ bù khi lễ trùng ngày nghỉ hằng tuần')}
          />
          <TextField
            select
            size="small"
            disabled={!s.publicHolidays}
            label={t('Ngày nghỉ thứ hai dịp Quốc khánh')}
            value={s.nationalDayExtra}
            onChange={(e) => set({ nationalDayExtra: e.target.value as 'before' | 'after' })}
            sx={{ minWidth: 240 }}
          >
            <MenuItem value="before">{t('1/9 (trước ngày 2/9)')}</MenuItem>
            <MenuItem value="after">{t('3/9 (sau ngày 2/9)')}</MenuItem>
          </TextField>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {t('Nghỉ lễ theo Điều 112 Bộ luật Lao động 2019: Tết Dương lịch 1/1, Tết Nguyên Đán 5 ngày (tính ở đây là ngày cuối năm âm lịch và mùng 1–4), Giỗ Tổ Hùng Vương 10/3 âm lịch, 30/4, 1/5 và Quốc khánh 2 ngày. Lịch nghỉ thực tế (hoán đổi, làm bù) do Chính phủ công bố mỗi năm — hãy nhập vào hai ô dưới đây nếu cần.')}
        </Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
          <TextField
            multiline
            minRows={3}
            label={t('Ngày nghỉ thêm')}
            value={s.extraOff}
            onChange={(e) => set({ extraOff: e.target.value })}
            placeholder={t('Ví dụ:\n2026-02-13 Nghỉ thêm Tết\n23/02/2026 - 24/02/2026')}
            error={offErrors.length > 0}
            helperText={
              offErrors.length > 0
                ? t('Không đọc được dòng {lines}', { lines: offErrors.join(', ') })
                : t('Mỗi dòng một ngày hoặc một khoảng ngày, có thể ghi tên phía sau.')
            }
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            multiline
            minRows={3}
            label={t('Ngày cuối tuần phải đi làm (làm bù)')}
            value={s.extraWork}
            onChange={(e) => set({ extraWork: e.target.value })}
            placeholder={t('Ví dụ:\n2026-02-28')}
            error={workErrors.length > 0}
            helperText={
              workErrors.length > 0
                ? t('Không đọc được dòng {lines}', { lines: workErrors.join(', ') })
                : t('Các ngày này được tính là ngày làm việc.')
            }
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Box>
      </Stack>
    </Section>
  )
}

function CountSection({ cfg }: { cfg: WorkdayConfig }) {
  const today = todayYMD()
  const [from, setFrom] = useState(() => formatYMD(today))
  const [to, setTo] = useState(() => formatYMD({ y: today.y, m: 12, d: 31 }))
  const a0 = parseYMD(from)
  const b0 = parseYMD(to)
  const swapped = a0 && b0 && compareYMD(a0, b0) > 0
  const [a, b] = swapped ? [b0, a0] : [a0, b0]
  const tooLong = a && b && dayDiff(a, b) > MAX_SPAN
  const key = a && b && !tooLong ? `${formatYMD(a)}|${formatYMD(b)}` : ''
  const r = useMemo(() => {
    const [x, y] = key.split('|').map(parseYMD)
    return x && y ? countWorkdays(x, y, cfg) : null
  }, [key, cfg])

  return (
    <Section title={t('Số ngày làm việc giữa hai ngày')}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField label={t('Từ ngày')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
          <TextField label={t('Đến ngày')} type="date" value={to} onChange={(e) => setTo(e.target.value)} slotProps={dateProps} sx={{ flex: 1 }} />
        </Stack>
        {(!a || !b) && <Typography color="text.secondary">{t('Chọn đủ hai ngày để tính.')}</Typography>}
        {swapped && <Alert severity="info">{t('Ngày bắt đầu sau ngày kết thúc — đã tự đổi chỗ để tính.')}</Alert>}
        {tooLong && <Alert severity="error">{t('Khoảng thời gian quá dài (tối đa 200 năm).')}</Alert>}
        {r && a && b && (
          <>
            <StatGrid
              items={[
                { label: t('Ngày làm việc'), value: nf.format(r.work), primary: true },
                { label: t('Tổng số ngày'), value: nf.format(r.total), hint: t('tính cả ngày đầu và ngày cuối') },
                { label: t('Ngày nghỉ hằng tuần'), value: nf.format(r.weekend) },
                { label: t('Ngày nghỉ lễ'), value: nf.format(r.holidays), hint: t('không tính lễ rơi vào ngày nghỉ') },
                ...(r.extraWork ? [{ label: t('Ngày làm bù'), value: nf.format(r.extraWork) }] : []),
                { label: t('Giờ làm việc'), value: nf.format(r.work * 8), hint: t('8 giờ/ngày') },
              ]}
            />
            <Typography variant="body2" color="text.secondary">
              {t('Từ {from} đến {to} (tính cả hai ngày).', { from: formatLongDate(a), to: formatLongDate(b) })}
            </Typography>
            {r.offDays.length > 0 && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Ngày nghỉ lễ trong khoảng này')}
                </Typography>
                <Stack spacing={0.5} sx={{ maxHeight: 360, overflowY: 'auto' }}>
                  {r.offDays.slice(0, 500).map((o) => (
                    <Stack
                      key={formatYMD(o.date)}
                      direction="row"
                      spacing={1.5}
                      sx={{ alignItems: 'baseline', py: 0.5, borderBottom: 1, borderColor: 'divider', opacity: o.onWeekend ? 0.6 : 1 }}
                    >
                      <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, minWidth: '6.5rem' }}>
                        {formatDate(o.date)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ minWidth: '5.5rem', display: { xs: 'none', sm: 'block' } }}>
                        {weekdayName(o.date)}
                      </Typography>
                      <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0 }}>
                        {o.name || (o.kind === 'extra' ? t('Ngày nghỉ thêm') : '')}
                        {o.onWeekend && (
                          <Typography component="span" variant="caption" color="text.secondary">
                            {' '}
                            — {t('trùng ngày nghỉ hằng tuần')}
                          </Typography>
                        )}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Box>
            )}
          </>
        )}
      </Stack>
    </Section>
  )
}

function AddSection({ cfg }: { cfg: WorkdayConfig }) {
  const [start, setStart] = useState(() => formatYMD(todayYMD()))
  const [sign, setSign] = useState<1 | -1>(1)
  const [amount, setAmount] = useState('10')
  const a = parseYMD(start)
  const n = Number(amount || 0)
  const invalid = !Number.isInteger(n) || n > 50_000
  const result = useMemo(() => {
    const d = parseYMD(start)
    return d && !invalid ? addWorkdays(d, sign * n, cfg) : null
  }, [start, invalid, sign, n, cfg])

  return (
    <Section title={t('Cộng / trừ ngày làm việc')}>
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
          <TextField
            label={t('Số ngày làm việc')}
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' } }}
            sx={{ width: { sm: 180 } }}
          />
        </Stack>
        {!a && <Typography color="text.secondary">{t('Chọn ngày bắt đầu để tính.')}</Typography>}
        {a && invalid && <Alert severity="error">{t('Tối đa 50.000 ngày làm việc.')}</Alert>}
        {a && !invalid && !result && <Alert severity="error">{t('Không tìm được ngày làm việc nào.')}</Alert>}
        {a && result && (
          <StatGrid
            min={220}
            items={[
              {
                label: t('Kết quả'),
                value: formatLongDate(result),
                primary: true,
                hint: t('Không tính chính ngày bắt đầu'),
              },
              { label: t('Số ngày lịch'), value: nf.format(Math.abs(dayDiff(a, result))) },
            ]}
          />
        )}
      </Stack>
    </Section>
  )
}

export default function WorkingDaysPage() {
  const [s, setS] = useState<Settings>({
    weekend: 'sat-sun',
    publicHolidays: true,
    compensate: true,
    nationalDayExtra: 'before',
    extraOff: '',
    extraWork: '',
  })
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }))
  const off = useMemo(() => parseDateLines(s.extraOff), [s.extraOff])
  const work = useMemo(() => parseDateLines(s.extraWork), [s.extraWork])
  const cfg = useMemo<WorkdayConfig>(
    () => ({
      weekend: s.weekend,
      publicHolidays: s.publicHolidays,
      compensate: s.compensate,
      nationalDayExtra: s.nationalDayExtra,
      extraOff: off.dates,
      extraWork: new Set(work.dates.keys()),
    }),
    [s.weekend, s.publicHolidays, s.compensate, s.nationalDayExtra, off, work],
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính ngày làm việc')}
        description={t('Đếm ngày làm việc giữa hai ngày hoặc cộng thêm N ngày làm việc — trừ cuối tuần, lễ Tết Việt Nam (tính cả Tết âm lịch) và ngày nghỉ riêng của bạn.')}
      />
      <CountSection cfg={cfg} />
      <AddSection cfg={cfg} />
      <SettingsSection s={s} set={set} offErrors={off.errors} workErrors={work.errors} />
    </Stack>
  )
}
