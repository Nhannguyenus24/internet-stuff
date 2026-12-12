import { useState } from 'react'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber } from '../math/number.ts'
import {
  ACTIVITY_FACTORS,
  ASIAN_BANDS,
  WHO_BANDS,
  bandOf,
  bmi,
  bmrMifflin,
  CM_PER_IN,
  healthyRange,
  LB_PER_KG,
  type BmiBand,
} from './calc.ts'
import { NumField } from './parts.tsx'
import { num } from './money.ts'

type Units = 'metric' | 'imperial'

const BAND_LABEL: Record<BmiBand['key'], string> = {
  under: t('Thiếu cân'),
  normal: t('Bình thường'),
  over: t('Thừa cân'),
  obese1: t('Béo phì độ I'),
  obese2: t('Béo phì độ II'),
  obese3: t('Béo phì độ III'),
}

const BAND_COLOR: Record<BmiBand['key'], string> = {
  under: '#4a90c2',
  normal: '#3f9a5a',
  over: '#d9a521',
  obese1: '#e07b39',
  obese2: '#c8482f',
  obese3: '#8f2a1e',
}

const ACTIVITY_LABELS = [
  t('Ít vận động (làm văn phòng)'),
  t('Vận động nhẹ (1–3 buổi/tuần)'),
  t('Vận động vừa (3–5 buổi/tuần)'),
  t('Vận động nhiều (6–7 buổi/tuần)'),
  t('Rất nhiều (lao động nặng, tập 2 lần/ngày)'),
]

const SCALE_MIN = 15
const SCALE_MAX = 40

/** Thanh màu theo các ngưỡng BMI, có kim chỉ vị trí hiện tại. */
function BmiScale({ bands, value, title }: { bands: BmiBand[]; value: number; title: string }) {
  const pos = (v: number) => ((Math.min(Math.max(v, SCALE_MIN), SCALE_MAX) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100
  const current = bandOf(value, bands)
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
        <Typography sx={{ fontWeight: 700, color: BAND_COLOR[current.key] }} data-band={current.key}>
          {BAND_LABEL[current.key]}
        </Typography>
      </Stack>
      <Box sx={{ position: 'relative', pt: 2 }}>
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: 0,
            left: `${pos(value)}%`,
            transform: 'translateX(-50%)',
            width: 0,
            height: 0,
            borderLeft: '8px solid transparent',
            borderRight: '8px solid transparent',
            borderTop: '12px solid',
            borderTopColor: 'text.primary',
          }}
        />
        <Box sx={{ display: 'flex', height: 18, borderRadius: 1, overflow: 'hidden' }}>
          {bands.map((b, i) => {
            const start = Math.max(b.from, SCALE_MIN)
            const end = Math.min(bands[i + 1]?.from ?? SCALE_MAX, SCALE_MAX)
            return (
              <Box
                key={b.key}
                title={BAND_LABEL[b.key]}
                sx={{ width: `${pos(end) - pos(start)}%`, bgcolor: BAND_COLOR[b.key], opacity: b.key === current.key ? 1 : 0.45 }}
              />
            )
          })}
        </Box>
        <Box sx={{ position: 'relative', height: 20, mt: 0.5 }}>
          {bands.slice(1).map((b) => (
            <Typography
              key={b.key}
              variant="caption"
              color="text.secondary"
              sx={{ position: 'absolute', left: `${pos(b.from)}%`, transform: 'translateX(-50%)' }}
            >
              {formatNumber(b.from)}
            </Typography>
          ))}
        </Box>
      </Box>
    </Box>
  )
}

export default function BmiPage() {
  const [units, setUnits] = useState<Units>('metric')
  const [cm, setCm] = useState('')
  const [kg, setKg] = useState('')
  const [ft, setFt] = useState('')
  const [inch, setInch] = useState('')
  const [lb, setLb] = useState('')
  const [age, setAge] = useState('')
  const [sex, setSex] = useState<'male' | 'female'>('male')
  const [activity, setActivity] = useState(1)

  const heightCm = units === 'metric' ? num(cm) : ((num(ft) || 0) * 12 + (num(inch) || 0)) * CM_PER_IN
  const weightKg = units === 'metric' ? num(kg) : num(lb) / LB_PER_KG
  const valid = heightCm >= 50 && heightCm <= 272 && weightKg >= 10 && weightKg <= 500
  const value = valid ? bmi(weightKg, heightCm) : NaN

  const showWeight = (k: number) =>
    units === 'metric' ? `${formatNumber(k, 3)} kg` : `${formatNumber(k * LB_PER_KG, 3)} lb`
  const [whoLo, whoHi] = valid ? healthyRange(heightCm, WHO_BANDS) : [NaN, NaN]
  const [asLo, asHi] = valid ? healthyRange(heightCm, ASIAN_BANDS) : [NaN, NaN]

  const ageN = num(age)
  const bmrOk = valid && ageN >= 15 && ageN <= 100
  const bmr = bmrOk ? bmrMifflin(weightKg, heightCm, ageN, sex) : NaN
  const tdee = bmr * ACTIVITY_FACTORS[activity]
  const kcal = (n: number) => `${formatNumber(Math.round(n))} kcal`

  const switchUnits = (u: Units | null) => {
    if (!u || u === units) return
    // Đổi luôn số đã nhập sang hệ đơn vị mới
    if (u === 'imperial') {
      if (heightCm > 0) {
        const totalIn = heightCm / CM_PER_IN
        setFt(String(Math.floor(totalIn / 12)))
        setInch(String(Math.round(totalIn % 12)))
      }
      if (weightKg > 0) setLb(String(Math.round(weightKg * LB_PER_KG)))
    } else {
      if (heightCm > 0) setCm(String(Math.round(heightCm)))
      if (weightKg > 0) setKg(String(Math.round(weightKg * 10) / 10))
    }
    setUnits(u)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính BMI & calo')}
        description={t(
          'Chỉ số khối cơ thể theo chuẩn WHO và chuẩn cho người châu Á (Bộ Y tế Việt Nam dùng), cân nặng lý tưởng, chuyển hoá cơ bản (BMR) và lượng calo cần mỗi ngày.',
        )}
      />

      <Section
        title={t('Chiều cao & cân nặng')}
        action={
          <ToggleButtonGroup exclusive size="small" value={units} onChange={(_, v) => switchUnits(v)}>
            <ToggleButton value="metric">cm, kg</ToggleButton>
            <ToggleButton value="imperial">ft, in, lb</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        {units === 'metric' ? (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Chiều cao')} value={cm} onChange={setCm} unit="cm" placeholder="165" />
            <NumField label={t('Cân nặng')} value={kg} onChange={setKg} unit="kg" placeholder="60" />
          </Stack>
        ) : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Stack direction="row" spacing={1} sx={{ flex: 1 }}>
              <NumField label={t('Chiều cao')} value={ft} onChange={setFt} unit="ft" placeholder="5" />
              <NumField label={t('và')} value={inch} onChange={setInch} unit="in" placeholder="5" />
            </Stack>
            <Box sx={{ flex: 1 }}>
              <NumField label={t('Cân nặng')} value={lb} onChange={setLb} unit="lb" placeholder="132" />
            </Box>
          </Stack>
        )}
      </Section>

      <Section title={t('Kết quả BMI')}>
        {valid ? (
          <Stack spacing={3}>
            <StatGrid
              items={[
                { label: 'BMI', value: <span data-bmi>{formatNumber(value, 3)}</span>, primary: true },
                {
                  label: t('Cân nặng bình thường (châu Á)'),
                  value: `${showWeight(asLo)} – ${showWeight(asHi)}`,
                },
                {
                  label: t('Cân nặng bình thường (WHO)'),
                  value: `${showWeight(whoLo)} – ${showWeight(whoHi)}`,
                },
              ]}
              min={200}
            />
            <BmiScale bands={ASIAN_BANDS} value={value} title={t('Chuẩn cho người châu Á')} />
            <BmiScale bands={WHO_BANDS} value={value} title={t('Chuẩn WHO (quốc tế)')} />
            <Typography variant="body2" color="text.secondary">
              {t(
                'BMI chỉ là con số tham khảo cho người lớn từ 18 tuổi: không phân biệt cơ và mỡ, không dùng cho trẻ em, phụ nữ mang thai hay vận động viên. Hãy hỏi bác sĩ khi cần lời khuyên về sức khoẻ.',
              )}
            </Typography>
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập chiều cao và cân nặng để xem kết quả.')}</Typography>
        )}
      </Section>

      <Section title={t('Calo mỗi ngày (BMR & TDEE)')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Tuổi')} value={age} onChange={setAge} placeholder="40" min={15} max={100} />
            <TextField
              select
              fullWidth
              label={t('Giới tính')}
              value={sex}
              onChange={(e) => setSex(e.target.value as 'male' | 'female')}
            >
              <MenuItem value="male">{t('Nam')}</MenuItem>
              <MenuItem value="female">{t('Nữ')}</MenuItem>
            </TextField>
          </Stack>
          <TextField
            select
            label={t('Mức vận động')}
            value={activity}
            onChange={(e) => setActivity(Number(e.target.value))}
          >
            {ACTIVITY_LABELS.map((l, i) => (
              <MenuItem key={l} value={i}>
                {l}
              </MenuItem>
            ))}
          </TextField>
          {bmrOk ? (
            <StatGrid
              items={[
                { label: t('Chuyển hoá cơ bản (BMR)'), value: kcal(bmr), hint: t('Năng lượng khi nằm nghỉ cả ngày') },
                { label: t('Cần mỗi ngày để giữ cân (TDEE)'), value: kcal(tdee), primary: true },
                { label: t('Để giảm khoảng 0,5 kg/tuần'), value: kcal(Math.max(tdee - 500, sex === 'male' ? 1500 : 1200)) },
                { label: t('Để tăng khoảng 0,5 kg/tuần'), value: kcal(tdee + 500) },
              ]}
              min={200}
            />
          ) : (
            <Typography color="text.secondary">
              {t('Nhập chiều cao, cân nặng ở trên và tuổi (15–100) để tính calo.')}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('Tính theo công thức Mifflin-St Jeor. Con số chỉ là ước lượng, mỗi người có thể chênh 10% trở lên.')}
          </Typography>
        </Stack>
      </Section>
    </Stack>
  )
}
