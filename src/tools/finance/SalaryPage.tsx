import { useState } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber } from '../math/number.ts'
import { grossToNet, netToGross, VN_RULES, type SalaryInput } from './calc.ts'
import { NumField } from './parts.tsx'
import { formatMoney, num, plainMoney } from './money.ts'

const vnd = (n: number) => formatMoney(n, 'VND')
const REGIONS = [t('Vùng I'), t('Vùng II'), t('Vùng III'), t('Vùng IV')]
const str = (n: number) => String(n)

export default function SalaryPage() {
  const [mode, setMode] = useState<'g2n' | 'n2g'>('g2n')
  const [amount, setAmount] = useState('')
  const [insMode, setInsMode] = useState<'full' | 'other'>('full')
  const [insSalary, setInsSalary] = useState('')
  const [region, setRegion] = useState<0 | 1 | 2 | 3>(0)
  const [dependants, setDependants] = useState('0')
  const [exempt, setExempt] = useState('')
  // Các mức quy định — sửa được khi luật thay đổi
  const [base, setBase] = useState(str(VN_RULES.baseSalary))
  const [regionMin, setRegionMin] = useState(VN_RULES.regionMin.map(str))
  const [personal, setPersonal] = useState(str(VN_RULES.personalDeduction))
  const [perDependant, setPerDependant] = useState(str(VN_RULES.dependantDeduction))
  const [rSocial, setRSocial] = useState(str(VN_RULES.employee.social))
  const [rHealth, setRHealth] = useState(str(VN_RULES.employee.health))
  const [rUnemp, setRUnemp] = useState(str(VN_RULES.employee.unemployment))

  const A = num(amount)
  const D = Math.floor(num(dependants) || 0)
  const ins = insMode === 'other' ? num(insSalary) : null
  const rules = {
    baseSalary: num(base),
    regionMin: regionMin.map(num),
    personalDeduction: num(personal),
    dependantDeduction: num(perDependant),
    employee: { social: num(rSocial), health: num(rHealth), unemployment: num(rUnemp) },
  }
  const rulesOk =
    rules.baseSalary > 0 &&
    rules.regionMin.every((x) => x > 0) &&
    rules.personalDeduction >= 0 &&
    rules.dependantDeduction >= 0 &&
    Object.values(rules.employee).every((x) => x >= 0 && x <= 50)
  const valid =
    A > 0 && A < 1e12 && D >= 0 && D <= 20 && (ins === null || ins >= 0) && rulesOk && (exempt.trim() === '' || num(exempt) >= 0)

  const input: Omit<SalaryInput, 'gross'> = {
    insuranceSalary: ins,
    region,
    dependants: D,
    taxExempt: num(exempt) || 0,
    ...rules,
  }
  const r = valid ? (mode === 'g2n' ? grossToNet({ ...input, gross: A }) : netToGross(A, input)) : null
  const headline = r ? (mode === 'g2n' ? r.net : r.gross) : NaN

  const rows: [string, number, string?][] = r
    ? [
        [t('Lương gross'), r.gross],
        [t('BHXH ({rate}%)', { rate: formatNumber(rules.employee.social) }), -r.social],
        [t('BHYT ({rate}%)', { rate: formatNumber(rules.employee.health) }), -r.health],
        [t('BHTN ({rate}%)', { rate: formatNumber(rules.employee.unemployment) }), -r.unemployment],
        [t('Thu nhập trước thuế'), r.gross - r.insurance],
        [t('Giảm trừ bản thân'), -rules.personalDeduction],
        ...(D > 0
          ? [[t('Giảm trừ người phụ thuộc ({n} người)', { n: D }), -D * rules.dependantDeduction] as [string, number]]
          : []),
        ...(input.taxExempt > 0 ? [[t('Khoản không chịu thuế'), -input.taxExempt] as [string, number]] : []),
        [t('Thu nhập tính thuế'), r.taxable],
        [t('Thuế thu nhập cá nhân'), -r.tax],
        [t('Lương net (thực nhận)'), r.net, 'strong'],
      ]
    : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính lương gross ↔ net (Việt Nam)')}
        description={t(
          'Đổi lương gross sang net và ngược lại: trừ BHXH, BHYT, BHTN, giảm trừ gia cảnh và thuế TNCN theo biểu 5 bậc mới.',
        )}
      />

      <Section>
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive value={mode} onChange={(_, v) => v && setMode(v)} sx={{ flexWrap: 'wrap' }}>
            <ToggleButton value="g2n">{t('Gross → Net')}</ToggleButton>
            <ToggleButton value="n2g">{t('Net → Gross')}</ToggleButton>
          </ToggleButtonGroup>
          <NumField
            label={mode === 'g2n' ? t('Lương gross (tổng trên hợp đồng)') : t('Lương net (muốn thực nhận)')}
            value={amount}
            onChange={setAmount}
            currency="VND"
            unit={t('đ/tháng')}
            placeholder="30000000"
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Số người phụ thuộc')} value={dependants} onChange={setDependants} min={0} max={20} />
            <TextField select fullWidth label={t('Vùng (nơi làm việc)')} value={region} onChange={(e) => setRegion(Number(e.target.value) as 0 | 1 | 2 | 3)}>
              {REGIONS.map((l, i) => (
                <MenuItem key={l} value={i}>
                  {l} — {vnd(rules.regionMin[i])}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <Stack spacing={1}>
            <Typography sx={{ fontWeight: 600 }}>{t('Đóng bảo hiểm trên')}</Typography>
            <ToggleButtonGroup exclusive value={insMode} onChange={(_, v) => v && setInsMode(v)} sx={{ flexWrap: 'wrap' }}>
              <ToggleButton value="full">{t('Toàn bộ lương')}</ToggleButton>
              <ToggleButton value="other">{t('Mức khác')}</ToggleButton>
            </ToggleButtonGroup>
            {insMode === 'other' && (
              <NumField label={t('Lương đóng bảo hiểm')} value={insSalary} onChange={setInsSalary} currency="VND" unit={t('đ/tháng')} />
            )}
          </Stack>
          <NumField
            label={t('Khoản không chịu thuế trong lương (nếu có)')}
            value={exempt}
            onChange={setExempt}
            currency="VND"
            unit={t('đ/tháng')}
            placeholder="0"
            helper={t('Ví dụ: tiền ăn giữa ca, phụ cấp điện thoại, trang phục… trong mức được miễn.')}
          />
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {r ? (
          <Stack spacing={3}>
            <StatGrid
              min={200}
              items={[
                {
                  label: mode === 'g2n' ? t('Lương net (thực nhận)') : t('Lương gross cần thoả thuận'),
                  value: (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }} component="span">
                      <span data-result>{vnd(headline)}</span>
                      <CopyButton text={plainMoney(headline, 'VND')} />
                    </Stack>
                  ),
                  primary: true,
                },
                { label: t('Bảo hiểm bắt buộc'), value: vnd(r.insurance) },
                { label: t('Thuế TNCN'), value: vnd(r.tax) },
                {
                  label: t('Doanh nghiệp phải chi'),
                  value: vnd(r.gross + r.employerInsurance),
                  hint: t('Gồm {amount} bảo hiểm phần công ty đóng (21,5%)', { amount: vnd(r.employerInsurance) }),
                },
              ]}
            />
            <TableContainer>
              <Table size="small" sx={{ '& td': { fontVariantNumeric: 'tabular-nums' } }}>
                <TableBody>
                  {rows.map(([label, value, strong]) => (
                    <TableRow key={label}>
                      <TableCell sx={{ fontWeight: strong ? 700 : 400, pl: 0 }}>{label}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: strong ? 700 : 400, whiteSpace: 'nowrap', pr: 0 }}>
                        {value < 0 ? `− ${vnd(-value)}` : vnd(Math.abs(value))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {(r.socialBase < (ins ?? r.gross) || r.unemploymentBase < (ins ?? r.gross)) && (
              <Typography variant="body2" color="text.secondary">
                {t('Đã áp trần: BHXH, BHYT tính trên tối đa {cap1}; BHTN tính trên tối đa {cap2}.', {
                  cap1: vnd(r.socialBase),
                  cap2: vnd(r.unemploymentBase),
                })}
              </Typography>
            )}
            {r.parts.length > 0 && (
              <Box>
                <Typography sx={{ fontWeight: 600, mb: 1 }}>{t('Thuế TNCN theo từng bậc')}</Typography>
                <TableContainer>
                  <Table size="small" sx={{ '& td': { fontVariantNumeric: 'tabular-nums' } }}>
                    <TableBody>
                      {r.parts.map((p, i) => (
                        <TableRow key={p.rate}>
                          <TableCell sx={{ pl: 0 }}>
                            {t('Bậc {n}: {rate}% × {amount}', { n: i + 1, rate: p.rate, amount: vnd(p.taxed) })}
                          </TableCell>
                          <TableCell align="right" sx={{ pr: 0, whiteSpace: 'nowrap' }}>
                            {vnd(p.tax)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập mức lương để xem kết quả.')}</Typography>
        )}
      </Section>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 600 }}>{t('Các mức quy định đang dùng (sửa được)')}</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {t(
                'Cập nhật tháng 12/2026: giảm trừ gia cảnh 15,5 triệu / 6,2 triệu và biểu thuế 5 bậc áp dụng từ kỳ tính thuế 2026 (Luật Thuế TNCN số 109/2025/QH15, Nghị quyết 110/2025/UBTVQH15); lương cơ sở 2.530.000 đ từ 01/7/2026; lương tối thiểu vùng từ 01/01/2026 (Nghị định 293/2025/NĐ-CP). Trần BHXH, BHYT = 20 × lương cơ sở; trần BHTN = 20 × lương tối thiểu vùng.',
              )}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <NumField label={t('Giảm trừ bản thân')} value={personal} onChange={setPersonal} currency="VND" />
              <NumField label={t('Giảm trừ mỗi người phụ thuộc')} value={perDependant} onChange={setPerDependant} currency="VND" />
            </Stack>
            <NumField label={t('Lương cơ sở')} value={base} onChange={setBase} currency="VND" />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              {REGIONS.map((l, i) => (
                <NumField
                  key={l}
                  label={t('Lương tối thiểu {region}', { region: l })}
                  value={regionMin[i]}
                  onChange={(v) => setRegionMin((x) => x.map((y, k) => (k === i ? v : y)))}
                  currency="VND"
                />
              ))}
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <NumField label="BHXH" value={rSocial} onChange={setRSocial} unit="%" max={50} />
              <NumField label="BHYT" value={rHealth} onChange={setRHealth} unit="%" max={50} />
              <NumField label="BHTN" value={rUnemp} onChange={setRUnemp} unit="%" max={50} />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t('Biểu thuế: đến 10 triệu 5%; 10–30 triệu 10%; 30–60 triệu 20%; 60–100 triệu 30%; trên 100 triệu 35%.')}
            </Typography>
          </Stack>
        </AccordionDetails>
      </Accordion>

      <Typography variant="body2" color="text.secondary">
        {t(
          'Kết quả để tham khảo cho người lao động cư trú có hợp đồng từ 3 tháng trở lên. Chưa tính thưởng, làm thêm giờ, đoàn phí công đoàn hay các trường hợp đặc biệt — hãy đối chiếu với bộ phận nhân sự hoặc cơ quan thuế.',
        )}
      </Typography>
    </Stack>
  )
}
