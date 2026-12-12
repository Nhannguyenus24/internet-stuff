import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { CurrencySelect, NumField } from './parts.tsx'
import { formatMoney, num, plainMoney, useCurrency } from './money.ts'

const PRESETS = [0, 5, 10, 15, 18, 20, 25]

/** Bước làm tròn hợp lý theo loại tiền: VND tròn nghìn, JPY/KRW tròn chục, còn lại tròn đơn vị. */
const roundStep = (currency: string) => (currency === 'VND' ? 1000 : currency === 'JPY' || currency === 'KRW' ? 10 : 1)

export default function TipPage() {
  const [currency, setCurrency] = useCurrency()
  const [bill, setBill] = useState('')
  const [tip, setTip] = useState('10')
  const [people, setPeople] = useState('1')
  const [roundUp, setRoundUp] = useState(false)

  const B = num(bill)
  const T = num(tip)
  const N = Math.floor(num(people))
  const valid = B > 0 && T >= 0 && T <= 100 && N >= 1 && N <= 1000
  const tipAmount = valid ? (B * T) / 100 : NaN
  const total = B + tipAmount
  const step = roundStep(currency)
  const rawEach = total / N
  const each = roundUp ? Math.ceil(rawEach / step) * step : rawEach
  const money = (n: number) => formatMoney(n, currency)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính tiền tip & chia hoá đơn')}
        description={t('Cộng tiền tip theo phần trăm rồi chia đều hoá đơn cho mọi người, có làm tròn lên cho dễ trả.')}
      />

      <Section title={t('Hoá đơn')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <NumField label={t('Tổng hoá đơn')} value={bill} onChange={setBill} currency={currency} placeholder="850000" />
          <Stack spacing={1}>
            <Typography sx={{ fontWeight: 600 }}>{t('Tiền tip')}</Typography>
            <ToggleButtonGroup
              exclusive
              value={PRESETS.includes(num(tip)) ? num(tip) : null}
              onChange={(_, v) => v !== null && setTip(String(v))}
              sx={{ flexWrap: 'wrap' }}
            >
              {PRESETS.map((p) => (
                <ToggleButton key={p} value={p} sx={{ minWidth: 56 }}>
                  {p}%
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Tip (tự nhập)')} value={tip} onChange={setTip} unit="%" max={100} />
            <NumField label={t('Số người')} value={people} onChange={setPeople} min={1} max={1000} />
          </Stack>
          <FormControlLabel
            control={<Switch checked={roundUp} onChange={(e) => setRoundUp(e.target.checked)} />}
            label={t('Làm tròn lên số tiền mỗi người')}
          />
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {valid ? (
          <Stack spacing={2}>
            <StatGrid
              min={200}
              items={[
                {
                  label: N > 1 ? t('Mỗi người trả') : t('Tổng phải trả'),
                  value: (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }} component="span">
                      <span data-each>{money(each)}</span>
                      <CopyButton text={plainMoney(each, currency)} />
                    </Stack>
                  ),
                  primary: true,
                },
                { label: t('Tiền tip'), value: money(tipAmount) },
                { label: t('Tổng cộng (hoá đơn + tip)'), value: money(total) },
              ]}
            />
            {roundUp && N > 1 && each * N - total > 0.005 && (
              <Typography variant="body2" color="text.secondary">
                {t('Làm tròn lên nên cả nhóm trả dư {amount} — có thể để làm tip thêm.', { amount: money(each * N - total) })}
              </Typography>
            )}
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập tổng hoá đơn và số người để xem kết quả.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}
