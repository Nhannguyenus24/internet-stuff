import { useState } from 'react'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber } from '../math/number.ts'
import { stackDiscounts } from './calc.ts'
import { CurrencySelect, NumField } from './parts.tsx'
import { formatMoney, num, useCurrency } from './money.ts'

export default function DiscountPage() {
  const [currency, setCurrency] = useCurrency()
  const [price, setPrice] = useState('')
  const [discounts, setDiscounts] = useState<string[]>(['20'])
  const [vatOn, setVatOn] = useState(false)
  const [vatRate, setVatRate] = useState('10')
  const [vatMode, setVatMode] = useState<'add' | 'included'>('add')

  const P = num(price)
  const ds = discounts.map((s) => (s.trim() === '' ? 0 : num(s)))
  const dsValid = ds.every((d) => d >= 0 && d <= 100)
  const V = num(vatRate)
  const valid = P > 0 && dsValid && (!vatOn || (V >= 0 && V <= 100))
  const used = ds.filter((d) => d > 0)
  const afterDiscount = valid ? stackDiscounts(P, used) : NaN
  const saved = P - afterDiscount
  const effective = (saved / P) * 100
  // VAT: "cộng thêm" = giá đang chưa có thuế; "đã gồm" = tách phần thuế nằm sẵn trong giá
  const vat = vatOn ? (vatMode === 'add' ? (afterDiscount * V) / 100 : afterDiscount - afterDiscount / (1 + V / 100)) : 0
  const final = vatOn && vatMode === 'add' ? afterDiscount + vat : afterDiscount
  const money = (n: number) => formatMoney(n, currency)

  const setAt = (i: number, v: string) => setDiscounts((d) => d.map((x, k) => (k === i ? v : x)))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính giá sau giảm giá')}
        description={t('Giá sau khi giảm, số tiền tiết kiệm, giảm nhiều lần chồng nhau (giảm 20% rồi giảm thêm 10%) và thuế VAT.')}
      />

      <Section title={t('Giá & giảm giá')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <NumField label={t('Giá gốc')} value={price} onChange={setPrice} currency={currency} placeholder="1200000" />
          {discounts.map((d, i) => (
            <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <NumField
                label={i === 0 ? t('Giảm') : t('Giảm thêm (lần {n})', { n: i + 1 })}
                value={d}
                onChange={(v) => setAt(i, v)}
                unit="%"
                max={100}
              />
              {discounts.length > 1 && (
                <IconButton
                  aria-label={t('Bỏ mức giảm này')}
                  onClick={() => setDiscounts((x) => x.filter((_, k) => k !== i))}
                  sx={{ mt: 1 }}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </Stack>
          ))}
          {discounts.length < 5 && (
            <Button startIcon={<AddIcon />} onClick={() => setDiscounts((x) => [...x, ''])} sx={{ alignSelf: 'flex-start' }}>
              {t('Thêm một lần giảm nữa')}
            </Button>
          )}
          <FormControlLabel
            control={<Switch checked={vatOn} onChange={(e) => setVatOn(e.target.checked)} />}
            label={t('Tính thuế VAT')}
          />
          {vatOn && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
              <NumField label={t('Thuế suất VAT')} value={vatRate} onChange={setVatRate} unit="%" max={100} />
              <ToggleButtonGroup
                exclusive
                value={vatMode}
                onChange={(_, v) => v && setVatMode(v)}
                sx={{ flexWrap: 'wrap', flexShrink: 0 }}
              >
                <ToggleButton value="add">{t('Giá chưa có VAT')}</ToggleButton>
                <ToggleButton value="included">{t('Giá đã gồm VAT')}</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          )}
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {valid ? (
          <Stack spacing={2}>
            <StatGrid
              min={200}
              items={[
                { label: vatOn && vatMode === 'add' ? t('Giá phải trả (đã gồm VAT)') : t('Giá phải trả'), value: money(final), primary: true },
                { label: t('Tiết kiệm được'), value: money(saved) },
                {
                  label: t('Tổng mức giảm thực tế'),
                  value: `${formatNumber(effective, 4)}%`,
                  hint: used.length > 1 ? t('Không phải cộng dồn {sum}%', { sum: formatNumber(used.reduce((a, b) => a + b, 0)) }) : undefined,
                },
                ...(vatOn
                  ? [
                      {
                        label: vatMode === 'add' ? t('Tiền thuế VAT cộng thêm') : t('Tiền thuế VAT có trong giá'),
                        value: money(vat),
                      },
                    ]
                  : []),
              ]}
            />
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập giá gốc và phần trăm giảm (0–100) để xem kết quả.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}
