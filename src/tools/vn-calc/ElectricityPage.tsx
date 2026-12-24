import { useState } from 'react'
import Alert from '@mui/material/Alert'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber } from '../math/number.ts'
import { NumField } from '../finance/parts.tsx'
import { num } from '../finance/money.ts'
import { ELECTRICITY_TARIFFS, ELECTRICITY_VAT, defaultVat, splitTiers } from './tariffs.ts'
import { SummaryTable, TierTable } from './parts.tsx'
import { vnd, viDate } from './format.ts'

const MAX_KWH = 1_000_000

export default function ElectricityPage() {
  const [tariffId, setTariffId] = useState(ELECTRICITY_TARIFFS[0].id)
  const [mode, setMode] = useState<'kwh' | 'meter'>('kwh')
  const [kwh, setKwh] = useState('350')
  const [oldReading, setOldReading] = useState('')
  const [newReading, setNewReading] = useState('')
  const [households, setHouseholds] = useState('1')
  const [vatRate, setVatRate] = useState<number>(() => defaultVat())

  const tariff = ELECTRICITY_TARIFFS.find((x) => x.id === tariffId) ?? ELECTRICITY_TARIFFS[0]
  const H = num(households)
  const hhOk = Number.isInteger(H) && H >= 1 && H <= 100
  const O = num(oldReading)
  const N = num(newReading)
  const meterError = mode === 'meter' && Number.isFinite(O) && Number.isFinite(N) && N < O
  const usage = mode === 'kwh' ? num(kwh) : N - O
  const valid = Number.isFinite(usage) && usage >= 0 && usage <= MAX_KWH && hhOk && !meterError

  const lines = valid ? splitTiers(usage, tariff.tiers, H) : []
  const subtotal = lines.reduce((s, l) => s + l.amount, 0)
  const vat = Math.round((subtotal * vatRate) / 100)
  const total = subtotal + vat

  // Biểu giá cũ thì lấy mức thuế của thời kỳ đó
  const pickTariff = (id: string) => {
    setTariffId(id)
    setVatRate(defaultVat(ELECTRICITY_TARIFFS.find((x) => x.id === id)?.to))
  }

  const tariffLabel = (x: (typeof ELECTRICITY_TARIFFS)[number]) =>
    x.to
      ? t('{from} – {to} · {n} bậc', { from: viDate(x.from), to: viDate(x.to), n: x.tiers.length })
      : t('Từ {from} · {n} bậc (hiện hành)', { from: viDate(x.from), n: x.tiers.length })

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính tiền điện sinh hoạt')}
        description={t(
          'Tính hoá đơn tiền điện hộ gia đình theo giá bậc thang của EVN: nhập số kWh hoặc chỉ số công tơ, nhiều hộ dùng chung công tơ, VAT 8% hoặc 10%.',
        )}
      />

      <Section>
        <Stack spacing={2.5}>
          <TextField select label={t('Biểu giá')} value={tariffId} onChange={(e) => pickTariff(e.target.value)}>
            {ELECTRICITY_TARIFFS.map((x) => (
              <MenuItem key={x.id} value={x.id}>
                {tariffLabel(x)}
              </MenuItem>
            ))}
          </TextField>

          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v) => v && setMode(v)} sx={{ flexWrap: 'wrap' }}>
            <ToggleButton value="kwh">{t('Nhập số kWh')}</ToggleButton>
            <ToggleButton value="meter">{t('Nhập chỉ số công tơ')}</ToggleButton>
          </ToggleButtonGroup>

          {mode === 'kwh' ? (
            <NumField label={t('Điện năng tiêu thụ trong tháng')} value={kwh} onChange={setKwh} unit="kWh" placeholder="350" max={MAX_KWH} />
          ) : (
            <Stack spacing={1}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <NumField label={t('Chỉ số cũ')} value={oldReading} onChange={setOldReading} placeholder="12345" />
                <NumField label={t('Chỉ số mới')} value={newReading} onChange={setNewReading} placeholder="12695" />
              </Stack>
              {meterError && <Alert severity="error">{t('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.')}</Alert>}
              {valid && (
                <Typography variant="body2" color="text.secondary">
                  {t('Điện năng tiêu thụ: {n} kWh', { n: formatNumber(usage) })}
                </Typography>
              )}
            </Stack>
          )}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
            <NumField
              label={t('Số hộ dùng chung công tơ')}
              value={households}
              onChange={setHouseholds}
              min={1}
              max={100}
              helper={t('Mỗi bậc được nhân theo số hộ (định mức × số hộ), ví dụ nhà trọ đã đăng ký với EVN.')}
            />
            <Stack spacing={0.5} sx={{ flexShrink: 0 }}>
              <Typography variant="body2" color="text.secondary">
                {t('Thuế GTGT')}
              </Typography>
              <ToggleButtonGroup exclusive size="small" value={vatRate} onChange={(_, v: number | null) => v !== null && setVatRate(v)}>
                {ELECTRICITY_VAT.map((r) => (
                  <ToggleButton key={r} value={r} sx={{ minWidth: 64 }}>
                    {r}%
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {valid ? (
          <Stack spacing={3}>
            <StatGrid
              min={190}
              items={[
                {
                  label: t('Tổng tiền phải trả'),
                  value: (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }} component="span">
                      <span data-result>{vnd(total)}</span>
                      <CopyButton text={String(total)} />
                    </Stack>
                  ),
                  primary: true,
                },
                { label: t('Tiền điện chưa thuế'), value: vnd(subtotal) },
                { label: t('Thuế GTGT ({rate}%)', { rate: vatRate }), value: vnd(vat) },
                {
                  label: t('Giá bình quân'),
                  value: usage > 0 ? t('{price} đ/kWh', { price: formatNumber(Math.round(total / usage)) }) : '—',
                  hint: t('Đã gồm thuế'),
                },
              ]}
            />
            <TierTable lines={lines} unit="kWh" />
            <SummaryTable
              rows={[
                [t('Tiền điện chưa thuế'), subtotal],
                [t('Thuế GTGT ({rate}%)', { rate: vatRate }), vat],
                [t('Tổng cộng'), total, true],
              ]}
            />
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập số điện đã dùng để xem tiền điện.')}</Typography>
        )}
      </Section>

      <Alert severity="info">
        {t(
          'Đơn giá theo {decision}, chưa gồm thuế GTGT. Nếu kỳ ghi điện có cả ngày trước và sau ngày đổi giá, EVN chia sản lượng theo số ngày nên hoá đơn thực tế có thể lệch đôi chút.',
          { decision: tariff.decision },
        )}
      </Alert>
    </Stack>
  )
}
