import { useState } from 'react'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { compoundGrowth, type GrowthRow } from './calc.ts'
import { CurrencySelect, NumField } from './parts.tsx'
import { formatMoney, num, useCurrency } from './money.ts'

const FREQUENCIES = [
  { n: 1, label: t('Hằng năm') },
  { n: 2, label: t('6 tháng một lần') },
  { n: 4, label: t('Hằng quý') },
  { n: 12, label: t('Hằng tháng') },
  { n: 365, label: t('Hằng ngày') },
]

const compact = (n: number) => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n)

/** Biểu đồ cột chồng: phần đã góp + phần lãi tích luỹ theo từng năm. */
function GrowthChart({ rows }: { rows: GrowthRow[] }) {
  const theme = useTheme()
  const W = 640
  const H = 260
  const pad = { l: 56, r: 8, t: 8, b: 28 }
  const max = Math.max(...rows.map((r) => r.balance), 1)
  const bw = (W - pad.l - pad.r) / rows.length
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const labelEvery = Math.ceil(rows.length / 10)
  const cContrib = theme.palette.primary.main
  const cInterest = theme.palette.success.main
  return (
    <Box>
      <Box
        component="svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t('Biểu đồ số dư theo năm')}
        sx={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={theme.palette.divider} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill={theme.palette.text.secondary}>
              {compact(v)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const x = pad.l + i * bw + bw * 0.15
          const w = bw * 0.7
          return (
            <g key={r.year}>
              <rect x={x} y={y(r.contributed)} width={w} height={y(0) - y(r.contributed)} fill={cContrib} />
              <rect x={x} y={y(r.balance)} width={w} height={Math.max(0, y(r.contributed) - y(r.balance))} fill={cInterest} />
              {(i % labelEvery === 0 || i === rows.length - 1) && (
                <text x={x + w / 2} y={H - 10} textAnchor="middle" fontSize="11" fill={theme.palette.text.secondary}>
                  {r.year}
                </text>
              )}
            </g>
          )
        })}
      </Box>
      <Stack direction="row" spacing={3} sx={{ mt: 1, flexWrap: 'wrap' }}>
        {[
          [cContrib, t('Tiền đã bỏ vào')],
          [cInterest, t('Tiền lãi tích luỹ')],
        ].map(([c, l]) => (
          <Stack key={l} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 14, height: 14, bgcolor: c, borderRadius: 0.5 }} />
            <Typography variant="body2">{l}</Typography>
          </Stack>
        ))}
        <Typography variant="body2" color="text.secondary">
          {t('Trục ngang: năm thứ')}
        </Typography>
      </Stack>
    </Box>
  )
}

export default function CompoundPage() {
  const [currency, setCurrency] = useCurrency()
  const [principal, setPrincipal] = useState('')
  const [monthly, setMonthly] = useState('')
  const [rate, setRate] = useState('')
  const [years, setYears] = useState('')
  const [freq, setFreq] = useState(12)

  const P = num(principal) || 0
  const M = num(monthly) || 0
  const R = num(rate)
  const Y = num(years)
  const valid = P >= 0 && M >= 0 && P + M > 0 && R >= 0 && R <= 100 && Y > 0 && Y <= 100
  const rows = valid ? compoundGrowth(P, M, R, Y, freq) : []
  const last = rows.at(-1)
  const money = (n: number) => formatMoney(n, currency)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính lãi kép & tiết kiệm')}
        description={t('Tiền gửi ban đầu cộng số tiền góp thêm mỗi tháng sẽ thành bao nhiêu sau nhiều năm, khi lãi được nhập vào gốc.')}
      />

      <Section title={t('Thông tin')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Số tiền ban đầu')} value={principal} onChange={setPrincipal} currency={currency} placeholder="100000000" />
            <NumField label={t('Góp thêm mỗi tháng')} value={monthly} onChange={setMonthly} currency={currency} placeholder="5000000" />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Lãi suất')} value={rate} onChange={setRate} unit={t('%/năm')} placeholder="6" max={100} />
            <NumField label={t('Số năm')} value={years} onChange={setYears} unit={t('năm')} placeholder="10" max={100} />
            <TextField select fullWidth label={t('Nhập lãi vào gốc')} value={freq} onChange={(e) => setFreq(Number(e.target.value))}>
              {FREQUENCIES.map((f) => (
                <MenuItem key={f.n} value={f.n}>
                  {f.label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {last ? (
          <Stack spacing={3}>
            <StatGrid
              min={200}
              items={[
                { label: t('Số dư cuối cùng'), value: money(last.balance), primary: true },
                { label: t('Tổng tiền đã bỏ vào'), value: money(last.contributed) },
                { label: t('Tổng tiền lãi'), value: money(last.balance - last.contributed) },
              ]}
            />
            <GrowthChart rows={rows} />
          </Stack>
        ) : (
          <Typography color="text.secondary">
            {t('Nhập số tiền (ban đầu hoặc góp hằng tháng), lãi suất và số năm để xem kết quả.')}
          </Typography>
        )}
      </Section>

      {last && (
        <Section title={t('Từng năm')}>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }}>
              <TableHead>
                <TableRow>
                  <TableCell>{t('Năm')}</TableCell>
                  <TableCell align="right">{t('Đã bỏ vào')}</TableCell>
                  <TableCell align="right">{t('Lãi trong năm')}</TableCell>
                  <TableCell align="right">{t('Số dư cuối năm')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.year}>
                    <TableCell>{r.year}</TableCell>
                    <TableCell align="right">{money(r.contributed)}</TableCell>
                    <TableCell align="right">{money(r.interest)}</TableCell>
                    <TableCell align="right">{money(r.balance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {t('Tiền góp thêm được tính vào cuối mỗi tháng. Chưa trừ lạm phát và thuế (nếu có).')}
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
