import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { computeAge, formatVi, formatYMD, parseYMD, todayYMD, weekday, WEEKDAYS_VI, ymdText } from './lib.ts'

const nf = new Intl.NumberFormat('vi-VN')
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
        title="Tính tuổi"
        description="Tuổi chính xác theo năm, tháng, ngày — kèm số ngày đã sống và còn bao lâu đến sinh nhật."
      />
      <Section>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            label="Ngày sinh"
            type="date"
            value={birth}
            onChange={(e) => setBirth(e.target.value)}
            slotProps={{ ...dateProps, htmlInput: { max: at || undefined } }}
            sx={{ flex: 1 }}
          />
          <TextField
            label="Tính đến ngày"
            type="date"
            value={at}
            onChange={(e) => setAt(e.target.value)}
            slotProps={dateProps}
            sx={{ flex: 1 }}
          />
        </Stack>
      </Section>

      {(!b || !a) && <Typography color="text.secondary">Nhập ngày sinh để xem tuổi.</Typography>}
      {b && a && !r && <Alert severity="error">Ngày sinh phải trước hoặc bằng ngày tính.</Alert>}
      {r && b && a && (
        <Stack spacing={2}>
          {r.daysToBirthday === 0 && r.age.totalDays > 0 && (
            <Alert severity="success">Hôm nay là sinh nhật — tròn {r.age.years} tuổi. Chúc mừng sinh nhật! 🎂</Alert>
          )}
          <StatGrid
            min={170}
            items={[
              { label: 'Tuổi', value: ymdText(r.age.years, r.age.months, r.age.days), primary: true },
              { label: 'Tổng số tháng', value: nf.format(r.age.totalMonths) },
              { label: 'Tổng số tuần', value: nf.format(r.totalWeeks) },
              { label: 'Tổng số ngày', value: nf.format(r.age.totalDays) },
              { label: 'Tổng số giờ (xấp xỉ)', value: nf.format(r.age.totalDays * 24) },
              { label: 'Sinh vào', value: WEEKDAYS_VI[r.birthWeekday], hint: formatVi(b) },
              {
                label: 'Sinh nhật kế tiếp',
                value: r.daysToBirthday === 0 ? 'Hôm nay' : `còn ${nf.format(r.daysToBirthday)} ngày`,
                hint: `${WEEKDAYS_VI[weekday(r.nextBirthday)]}, ${formatVi(r.nextBirthday)} — tròn ${r.turning} tuổi`,
              },
            ]}
          />
          {leapling && (
            <Alert severity="info">
              Sinh ngày 29/2: ở năm không nhuận, sinh nhật được tính vào ngày 28/2.
            </Alert>
          )}
        </Stack>
      )}
    </Stack>
  )
}
