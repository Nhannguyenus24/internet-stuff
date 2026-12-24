import { useState } from 'react'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { CurrencySelect, NumField } from '../finance/parts.tsx'
import { formatMoney, num, useCurrency } from '../finance/money.ts'
import { formatNumber } from '../math/number.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { UNIT_KINDS, type UnitKind } from './calc.ts'

interface Row {
  name: string
  price: string
  amount: string
  unit: string
}
const unitLabel = (u: string) => (u === 'pc' ? t('cái@@unit') : u)
const FIRST_UNIT: Record<UnitKind, string> = { weight: 'g', volume: 'ml', count: 'pc' }

export default function UnitPricePage() {
  const [currency, setCurrency] = useCurrency()
  const [kind, setKind] = useState<UnitKind>('weight')
  const empty = (k: UnitKind): Row => ({ name: '', price: '', amount: '', unit: FIRST_UNIT[k] })
  const [rows, setRows] = useState<Row[]>(() => [empty('weight'), empty('weight')])
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))
  const { base, units } = UNIT_KINDS[kind]

  const priced = rows
    .map((r, i) => ({
      name: r.name.trim() || t('Sản phẩm {n}', { n: i + 1 }),
      each: num(r.price) / (num(r.amount) * (units as Record<string, number>)[r.unit]),
    }))
    .filter((x) => Number.isFinite(x.each) && x.each > 0)
    .sort((a, b) => a.each - b.each)
  const best = priced[0]?.each

  return (
    <Stack spacing={3}>
      <ToolHeader title={t('So sánh giá theo đơn vị')} description={t('Gói to hay gói nhỏ rẻ hơn? Quy về giá mỗi kg, lít hoặc cái để so sánh.')} />
      <Section title={t('Sản phẩm')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            value={kind}
            aria-label={t('So sánh theo')}
            onChange={(_, v: UnitKind | null) => {
              if (!v) return
              setKind(v)
              setRows(rows.map((r) => ({ ...r, unit: FIRST_UNIT[v] })))
            }}
          >
            <ToggleButton value="weight">{t('Khối lượng')}</ToggleButton>
            <ToggleButton value="volume">{t('Thể tích')}</ToggleButton>
            <ToggleButton value="count">{t('Số cái')}</ToggleButton>
          </ToggleButtonGroup>
          {rows.map((r, i) => (
            <Stack key={i} direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ pb: { xs: 1.5, md: 0 } }}>
              <TextField
                fullWidth
                label={t('Tên sản phẩm')}
                placeholder={t('Sản phẩm {n}', { n: i + 1 })}
                value={r.name}
                onChange={(e) => patch(i, { name: e.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <NumField label={t('Giá tiền')} value={r.price} onChange={(v) => patch(i, { price: v })} currency={currency} />
              <Stack direction="row" spacing={1} sx={{ width: '100%' }}>
                <NumField label={t('Lượng')} value={r.amount} onChange={(v) => patch(i, { amount: v })} />
                {Object.keys(units).length > 1 && (
                  <TextField
                    select
                    value={r.unit}
                    onChange={(e) => patch(i, { unit: e.target.value })}
                    slotProps={{ htmlInput: { 'aria-label': t('Đơn vị') } }}
                    sx={{ minWidth: 84 }}
                  >
                    {Object.keys(units).map((u) => (
                      <MenuItem key={u} value={u}>
                        {unitLabel(u)}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                {rows.length > 2 && (
                  <IconButton aria-label={t('Xoá sản phẩm này')} onClick={() => setRows(rows.filter((_, k) => k !== i))}>
                    <CloseIcon />
                  </IconButton>
                )}
              </Stack>
            </Stack>
          ))}
          <Button startIcon={<AddIcon />} onClick={() => setRows([...rows, empty(kind)])} sx={{ alignSelf: 'flex-start' }}>
            {t('Thêm sản phẩm')}
          </Button>
        </Stack>
      </Section>
      <Section title={t('Kết quả')}>
        {priced.length >= 2 ? (
          <StatGrid
            min={220}
            items={priced.map((x, i) => ({
              // Tên có thể trùng nhau, nhãn của StatGrid thì không được trùng
              label: priced.findIndex((y) => y.name === x.name) === i ? x.name : `${x.name} (${i + 1})`,
              value: `${formatMoney(x.each, currency)} / ${unitLabel(base)}`,
              hint: x.each <= best * (1 + 1e-9) ? t('Rẻ nhất') : t('Đắt hơn {pct}%', { pct: formatNumber((x.each / best - 1) * 100, 3) }),
              primary: x.each <= best * (1 + 1e-9),
            }))}
          />
        ) : (
          <Typography color="text.secondary">{t('Nhập giá và lượng của ít nhất hai sản phẩm để so sánh.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}
