import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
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
import { WASTEWATER_VAT, WATER_TARIFFS, defaultVat, waterBill, type WaterCity } from './tariffs.ts'
import { SummaryTable, TierTable } from './parts.tsx'
import { vnd, viDate } from './format.ts'

const MAX_M3 = 100_000

export default function WaterPage() {
  const [city, setCity] = useState<WaterCity>('hn')
  const [m3, setM3] = useState('25')
  const [households, setHouseholds] = useState('1')
  const [people, setPeople] = useState('4')
  const [poor, setPoor] = useState(false)
  const [wwVat, setWwVat] = useState<number>(() => defaultVat())

  const tariff = WATER_TARIFFS[city]
  const usage = num(m3)
  const scale = num(tariff.per === 'household' ? households : people)
  const scaleOk =
    Number.isInteger(scale) && (tariff.per === 'household' ? scale >= 1 && scale <= 100 : scale >= 0 && scale <= 500)
  const valid = Number.isFinite(usage) && usage >= 0 && usage <= MAX_M3 && scaleOk
  const bill = valid ? waterBill(usage, tariff, scale, city === 'hn' && poor, wwVat) : null

  const wwLabel =
    tariff.wastewater.kind === 'fee'
      ? t('Phí bảo vệ môi trường nước thải ({rate}%)', { rate: tariff.wastewater.percent })
      : t('Giá dịch vụ thoát nước ({rate}%)', { rate: tariff.wastewater.percent })

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính tiền nước sinh hoạt')}
        description={t(
          'Tính hoá đơn tiền nước theo giá bậc thang của Hà Nội và TP.HCM: định mức theo hộ hoặc theo người, thuế GTGT 5%, phí nước thải / giá dịch vụ thoát nước.',
        )}
      />

      <Section>
        <Stack spacing={2.5}>
          <ToggleButtonGroup exclusive value={city} onChange={(_, v: WaterCity | null) => v && setCity(v)} sx={{ flexWrap: 'wrap' }}>
            <ToggleButton value="hn">{t('Hà Nội')}</ToggleButton>
            <ToggleButton value="hcm">{t('TP. Hồ Chí Minh')}</ToggleButton>
          </ToggleButtonGroup>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
            <NumField label={t('Lượng nước dùng trong tháng')} value={m3} onChange={setM3} unit="m³" placeholder="25" max={MAX_M3} />
            {tariff.per === 'household' ? (
              <NumField
                label={t('Số hộ dùng chung đồng hồ')}
                value={households}
                onChange={setHouseholds}
                min={1}
                max={100}
                helper={t('Mỗi hộ được 10 m³ mỗi bậc. Nhà trọ không xác định được số hộ thì cứ 4 người tính là 1 hộ.')}
              />
            ) : (
              <NumField
                label={t('Số người đăng ký định mức')}
                value={people}
                onChange={setPeople}
                min={0}
                max={500}
                helper={t('Mỗi người: 4 m³ giá thấp nhất, 2 m³ tiếp theo giá bậc 2. Không đăng ký định mức thì nhập 0.')}
              />
            )}
          </Stack>

          {city === 'hn' ? (
            <FormControlLabel
              control={<Checkbox checked={poor} onChange={(e) => setPoor(e.target.checked)} />}
              label={t('Hộ nghèo, cận nghèo hoặc gia đình chính sách (giá ưu đãi cho 10 m³ đầu)')}
            />
          ) : (
            <Stack spacing={0.5}>
              <Typography variant="body2" color="text.secondary">
                {t('Thuế GTGT trên giá dịch vụ thoát nước')}
              </Typography>
              <ToggleButtonGroup exclusive size="small" value={wwVat} onChange={(_, v: number | null) => v !== null && setWwVat(v)}>
                {WASTEWATER_VAT.map((r) => (
                  <ToggleButton key={r} value={r} sx={{ minWidth: 64 }}>
                    {r}%
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
          )}
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {bill ? (
          <Stack spacing={3}>
            <StatGrid
              min={190}
              items={[
                {
                  label: t('Tổng tiền phải trả'),
                  value: (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }} component="span">
                      <span data-result>{vnd(bill.total)}</span>
                      <CopyButton text={String(bill.total)} />
                    </Stack>
                  ),
                  primary: true,
                },
                { label: t('Tiền nước chưa thuế'), value: vnd(bill.water) },
                { label: wwLabel, value: vnd(bill.wastewater + bill.wastewaterVat) },
                {
                  label: t('Giá bình quân'),
                  value: usage > 0 ? t('{price} đ/m³', { price: formatNumber(Math.round(bill.total / usage)) }) : '—',
                  hint: t('Đã gồm thuế và phí'),
                },
              ]}
            />
            <TierTable lines={bill.lines} unit="m³" />
            <SummaryTable
              rows={[
                [t('Tiền nước chưa thuế'), bill.water],
                [t('Thuế GTGT ({rate}%)', { rate: tariff.vat }), bill.vat],
                [wwLabel, bill.wastewater],
                ...(tariff.wastewater.kind === 'service'
                  ? [[t('Thuế GTGT dịch vụ thoát nước ({rate}%)', { rate: wwVat }), bill.wastewaterVat] as [string, number]]
                  : []),
                [t('Tổng cộng'), bill.total, true],
              ]}
            />
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập lượng nước đã dùng để xem tiền nước.')}</Typography>
        )}
      </Section>

      <Alert severity="info">
        {t(
          'Đơn giá theo {decision}, áp dụng từ {date}, chưa gồm thuế GTGT. Phí nước thải / thoát nước: {fee}. Giá có thể khác đôi chút tuỳ công ty cấp nước và khu vực (nông thôn, khu công nghiệp…).',
          { decision: tariff.decision, date: viDate(tariff.from), fee: tariff.wastewater.decision },
        )}
      </Alert>
    </Stack>
  )
}
