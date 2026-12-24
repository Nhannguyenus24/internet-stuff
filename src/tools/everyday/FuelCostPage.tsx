import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { CurrencySelect, NumField } from '../finance/parts.tsx'
import { formatMoney, num, useCurrency } from '../finance/money.ts'
import { formatNumber } from '../math/number.ts'
import { Section, StatGrid } from '../text/ui.tsx'

export default function FuelCostPage() {
  const [currency, setCurrency] = useCurrency()
  const [unit, setUnit] = useState<'l' | 'kWh'>('l')
  const [distance, setDistance] = useState('')
  const [rate, setRate] = useState('')
  const [price, setPrice] = useState('')
  const [extra, setExtra] = useState('')
  const [people, setPeople] = useState('1')
  const [round, setRound] = useState(false)

  const km = num(distance) * (round ? 2 : 1)
  const used = (km * num(rate)) / 100
  const other = extra.trim() === '' ? 0 : num(extra)
  const total = used * num(price) + other
  const n = num(people)
  const valid = km > 0 && num(rate) > 0 && num(price) > 0 && other >= 0 && Number.isInteger(n) && n >= 1
  const money = (x: number) => formatMoney(x, currency)

  return (
    <Stack spacing={3}>
      <ToolHeader title={t('Tính tiền xăng xe')} description={t('Chi phí xăng hoặc sạc điện cho một chuyến đi, chia đều cho cả nhóm.')} />
      <Section title={t('Chuyến đi')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive value={unit} onChange={(_, v) => v && setUnit(v)}>
            <ToggleButton value="l">{t('Xe xăng, dầu')}</ToggleButton>
            <ToggleButton value="kWh">{t('Xe điện')}</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Quãng đường')} value={distance} onChange={setDistance} unit="km" placeholder="120" />
            <NumField label={t('Mức tiêu thụ')} value={rate} onChange={setRate} unit={`${unit}/100 km`} placeholder={unit === 'l' ? '7' : '15'} />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={unit === 'l' ? t('Giá mỗi lít') : t('Giá mỗi kWh')} value={price} onChange={setPrice} currency={currency} />
            <NumField label={t('Phí khác (cầu đường, gửi xe)')} value={extra} onChange={setExtra} currency={currency} placeholder="0" />
            <NumField label={t('Số người')} value={people} onChange={setPeople} min={1} />
          </Stack>
          <FormControlLabel control={<Switch checked={round} onChange={(e) => setRound(e.target.checked)} />} label={t('Đi và về (nhân đôi quãng đường)')} />
        </Stack>
      </Section>
      <Section title={t('Kết quả')}>
        {valid ? (
          <StatGrid
            min={190}
            items={[
              { label: t('Tổng chi phí'), value: money(total), primary: true },
              ...(n > 1 ? [{ label: t('Mỗi người trả'), value: money(total / n), primary: true }] : []),
              { label: t('Lượng tiêu thụ'), value: `${formatNumber(used, 4)} ${unit}` },
              { label: t('Chi phí mỗi km'), value: money(total / km) },
            ]}
          />
        ) : (
          <Typography color="text.secondary">{t('Nhập quãng đường, mức tiêu thụ và giá để xem kết quả.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}
