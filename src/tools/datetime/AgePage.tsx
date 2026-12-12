import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { computeAge, formatDate, formatLongDate, formatYMD, parseYMD, todayYMD, unitText, weekdayName, ymdText } from './lib.ts'

const nf = new Intl.NumberFormat(locale())
const dateProps = { inputLabel: { shrink: true } } as const

export default function AgePage() {
  const [birth, setBirth] = useState('')
  const [at, setAt] = useState(() => formatYMD(todayYMD()))
  const b = parseYMD(birth)
  const a = parseYMD(at)
  const r = b && a ? computeAge(b, a) : null
  const leapling = b?.m === 2 && b.d === 29

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính tuổi')}
        description={t('Tuổi chính xác theo năm, tháng, ngày — kèm số ngày đã sống và còn bao lâu đến sinh nhật.')}
      />
      <Section>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            label={t('Ngày sinh')}
            type="date"
            value={birth}
            onChange={(e) => setBirth(e.target.value)}
            slotProps={{ ...dateProps, htmlInput: { max: at || undefined } }}
            sx={{ flex: 1 }}
          />
          <TextField
            label={t('Tính đến ngày')}
            type="date"
            value={at}
            onChange={(e) => setAt(e.target.value)}
            slotProps={dateProps}
            sx={{ flex: 1 }}
          />
        </Stack>
      </Section>

      {(!b || !a) && <Typography color="text.secondary">{t('Nhập ngày sinh để xem tuổi.')}</Typography>}
      {b && a && !r && <Alert severity="error">{t('Ngày sinh phải trước hoặc bằng ngày tính.')}</Alert>}
      {r && b && a && (
        <Stack spacing={2}>
          {r.daysToBirthday === 0 && r.age.totalDays > 0 && (
            <Alert severity="success">{t('Hôm nay là sinh nhật — tròn {years} tuổi. Chúc mừng sinh nhật! 🎂', { years: r.age.years })}</Alert>
          )}
          <StatGrid
            min={170}
            items={[
              { label: t('Tuổi'), value: ymdText(r.age.years, r.age.months, r.age.days), primary: true },
              { label: t('Tổng số tháng'), value: nf.format(r.age.totalMonths) },
              { label: t('Tổng số tuần'), value: nf.format(r.totalWeeks) },
              { label: t('Tổng số ngày'), value: nf.format(r.age.totalDays) },
              { label: t('Tổng số giờ (xấp xỉ)'), value: nf.format(r.age.totalDays * 24) },
              { label: t('Sinh vào'), value: weekdayName(b), hint: formatDate(b) },
              {
                label: t('Sinh nhật kế tiếp'),
                value: r.daysToBirthday === 0 ? t('Hôm nay') : t('còn {duration}', { duration: unitText(r.daysToBirthday, 'day') }),
                hint: t('{date} — tròn {age} tuổi', { date: formatLongDate(r.nextBirthday), age: r.turning }),
              },
            ]}
          />
          {leapling && (
            <Alert severity="info">
              {t('Sinh ngày 29/2: ở năm không nhuận, sinh nhật được tính vào ngày 28/2.')}
            </Alert>
          )}
        </Stack>
      )}
    </Stack>
  )
}
