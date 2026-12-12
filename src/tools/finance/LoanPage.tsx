import { useState } from 'react'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { loanSchedule, type LoanMethod } from './calc.ts'
import { CurrencySelect, NumField } from './parts.tsx'
import { formatMoney, num, plainMoney, toCsv, useCurrency } from './money.ts'

/** Bảng dài quá thì chỉ hiện đầu/cuối, phần giữa thu gọn */
const PREVIEW_ROWS = 24

export default function LoanPage() {
  const [currency, setCurrency] = useCurrency()
  const [amount, setAmount] = useState('')
  const [rate, setRate] = useState('')
  const [term, setTerm] = useState('')
  const [termUnit, setTermUnit] = useState<'month' | 'year'>('year')
  const [method, setMethod] = useState<LoanMethod>('declining')
  const [showAll, setShowAll] = useState(false)

  const L = num(amount)
  const R = num(rate)
  const months = Math.round(termUnit === 'year' ? num(term) * 12 : num(term))
  const valid = L > 0 && R >= 0 && R <= 100 && months >= 1 && months <= 600
  const rows = valid ? loanSchedule(L, R, months, method) : []
  const totalInterest = rows.reduce((s, r) => s + r.interest, 0)
  const money = (n: number) => formatMoney(n, currency)

  const first = rows[0]
  const last = rows.at(-1)
  const visible = showAll || rows.length <= PREVIEW_ROWS ? rows : [...rows.slice(0, 12), null, ...rows.slice(-12)]

  const exportCsv = () => {
    const csv = toCsv([
      [t('Kỳ'), t('Trả trong kỳ'), t('Tiền gốc'), t('Tiền lãi'), t('Dư nợ còn lại')],
      ...rows.map((r) => [
        r.period,
        plainMoney(r.payment, currency),
        plainMoney(r.principal, currency),
        plainMoney(r.interest, currency),
        plainMoney(r.balance, currency),
      ]),
    ])
    downloadText(csv, 'lich-tra-no.csv', 'text/csv;charset=utf-8')
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính lãi vay & trả góp')}
        description={t(
          'Tiền trả hằng tháng, tổng tiền lãi và lịch trả nợ từng tháng — theo dư nợ giảm dần (cách ngân hàng Việt Nam hay dùng) hoặc trả đều mỗi tháng.',
        )}
      />

      <Section title={t('Khoản vay')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <NumField label={t('Số tiền vay')} value={amount} onChange={setAmount} currency={currency} placeholder="500000000" />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Lãi suất')} value={rate} onChange={setRate} unit={t('%/năm')} placeholder="9,5" max={100} />
            <Stack direction="row" spacing={1} sx={{ flex: 1, alignItems: 'flex-start' }}>
              <NumField label={t('Thời hạn vay')} value={term} onChange={setTerm} placeholder="5" />
              <ToggleButtonGroup
                exclusive
                value={termUnit}
                onChange={(_, v) => v && setTermUnit(v)}
                sx={{ height: 56, flexShrink: 0 }}
              >
                <ToggleButton value="year">{t('năm')}</ToggleButton>
                <ToggleButton value="month">{t('tháng')}</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
          <Stack spacing={1}>
            <Typography sx={{ fontWeight: 600 }}>{t('Cách trả')}</Typography>
            <ToggleButtonGroup
              exclusive
              value={method}
              onChange={(_, v) => v && setMethod(v)}
              sx={{ flexWrap: 'wrap' }}
            >
              <ToggleButton value="declining">{t('Dư nợ giảm dần')}</ToggleButton>
              <ToggleButton value="annuity">{t('Trả đều mỗi tháng')}</ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="body2" color="text.secondary">
              {method === 'declining'
                ? t('Gốc chia đều mỗi tháng, lãi tính trên số nợ còn lại — tháng đầu trả nhiều nhất, càng về sau càng ít, tổng lãi thấp hơn.')
                : t('Mỗi tháng trả đúng một số tiền như nhau (gốc + lãi) — dễ lên kế hoạch, nhưng tổng lãi cao hơn một chút.')}
            </Typography>
          </Stack>
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {valid && first && last ? (
          <StatGrid
            min={200}
            items={[
              method === 'annuity'
                ? { label: t('Trả mỗi tháng'), value: money(first.payment), primary: true }
                : {
                    label: t('Tháng đầu trả'),
                    value: money(first.payment),
                    hint: t('Tháng cuối: {amount}', { amount: money(last.payment) }),
                    primary: true,
                  },
              { label: t('Tổng tiền lãi'), value: money(totalInterest) },
              { label: t('Tổng phải trả (gốc + lãi)'), value: money(L + totalInterest) },
              { label: t('Số kỳ trả'), value: t('{n} tháng', { n: months }) },
            ]}
          />
        ) : (
          <Typography color="text.secondary">
            {t('Nhập số tiền vay, lãi suất và thời hạn (tối đa 50 năm) để xem kết quả.')}
          </Typography>
        )}
      </Section>

      {valid && (
        <Section
          title={t('Lịch trả nợ')}
          action={
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv}>
              {t('Tải CSV (Excel)')}
            </Button>
          }
        >
          <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
            <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }}>
              <TableHead>
                <TableRow>
                  <TableCell>{t('Kỳ')}</TableCell>
                  <TableCell align="right">{t('Trả trong kỳ')}</TableCell>
                  <TableCell align="right">{t('Tiền gốc')}</TableCell>
                  <TableCell align="right">{t('Tiền lãi')}</TableCell>
                  <TableCell align="right">{t('Dư nợ còn lại')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((r, i) =>
                  r ? (
                    <TableRow key={r.period}>
                      <TableCell>{r.period}</TableCell>
                      <TableCell align="right">{money(r.payment)}</TableCell>
                      <TableCell align="right">{money(r.principal)}</TableCell>
                      <TableCell align="right">{money(r.interest)}</TableCell>
                      <TableCell align="right">{money(r.balance)}</TableCell>
                    </TableRow>
                  ) : (
                    <TableRow key={`gap-${i}`}>
                      <TableCell colSpan={5} align="center">
                        <Button onClick={() => setShowAll(true)}>
                          {t('Hiện đủ {n} tháng', { n: rows.length })}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ),
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {t(
              'Lãi tính theo tháng = lãi suất năm ÷ 12. Ngân hàng có thể tính theo số ngày thực tế, thả nổi lãi suất sau thời gian ưu đãi hoặc thu thêm phí, nên số thật có thể chênh một chút.',
            )}
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
