import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { CurrencySelect, NumField } from '../finance/parts.tsx'
import { formatMoney, num, useCurrency } from '../finance/money.ts'
import { formatNumber } from '../math/number.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { priceFor, profitOf } from './calc.ts'

const orZero = (s: string) => (s.trim() === '' ? 0 : num(s))

export default function ProfitPage() {
  const [currency, setCurrency] = useCurrency()
  const [mode, setMode] = useState<'price' | 'margin'>('price')
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState('')
  const [margin, setMargin] = useState('20')
  const [fee, setFee] = useState('')
  const [fixed, setFixed] = useState('')

  const C = num(cost)
  const F = orZero(fee)
  const X = orZero(fixed)
  const M = num(margin)
  const inputsOk = C > 0 && F >= 0 && F <= 100 && X >= 0
  const P = mode === 'price' ? num(price) : M >= 0 ? priceFor(C, M, F, X) : NaN
  const tooMuch = inputsOk && mode === 'margin' && M >= 0 && Number.isNaN(P)
  const r = inputsOk && P > 0 ? profitOf(C, P, F, X) : null
  const money = (n: number) => formatMoney(n, currency)
  const pct = (n: number) => `${formatNumber(n, 4)}%`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính giá bán & lợi nhuận')}
        description={t('Lãi bao nhiêu sau phí sàn, hoặc cần bán giá nào để đạt mức lãi mong muốn.')}
      />
      <Section title={t('Giá & phí')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive value={mode} onChange={(_, v) => v && setMode(v)}>
            <ToggleButton value="price">{t('Biết giá bán, tính lãi')}</ToggleButton>
            <ToggleButton value="margin">{t('Biết mức lãi, tính giá bán')}</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Giá vốn')} value={cost} onChange={setCost} currency={currency} placeholder="80000" />
            {mode === 'price' ? (
              <NumField label={t('Giá bán')} value={price} onChange={setPrice} currency={currency} placeholder="150000" />
            ) : (
              <NumField label={t('Mức lãi mong muốn (trên giá bán)')} value={margin} onChange={setMargin} unit="%" />
            )}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Phí theo giá bán (sàn, thanh toán)')} value={fee} onChange={setFee} unit="%" max={100} placeholder="0" />
            <NumField label={t('Phí cố định mỗi đơn (đóng gói, vận chuyển)')} value={fixed} onChange={setFixed} currency={currency} placeholder="0" />
          </Stack>
        </Stack>
      </Section>
      <Section title={t('Kết quả')}>
        {tooMuch ? (
          <Alert severity="error">{t('Phí cộng mức lãi phải nhỏ hơn 100%.')}</Alert>
        ) : r ? (
          <Stack spacing={2}>
            {r.profit < 0 && <Alert severity="warning">{t('Đang bán lỗ.')}</Alert>}
            <StatGrid
              min={210}
              items={[
                ...(mode === 'margin' ? [{ label: t('Giá bán'), value: money(P), primary: true }] : []),
                { label: t('Lợi nhuận mỗi đơn'), value: money(r.profit), primary: true },
                { label: t('Lãi trên giá bán (margin)'), value: pct(r.margin) },
                { label: t('Lãi trên giá vốn (markup)'), value: pct(r.markup) },
                { label: t('Tổng phí'), value: money(r.fees) },
                ...(Number.isFinite(r.breakEven) ? [{ label: t('Giá hoà vốn'), value: money(r.breakEven) }] : []),
              ]}
            />
            <Typography variant="body2" color="text.secondary">
              {t('Chưa tính thuế. Nhập phí sàn đúng theo bảng phí của nơi bạn bán.')}
            </Typography>
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập giá vốn và giá bán (hoặc mức lãi) để xem kết quả.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}
