import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { NumField } from '../finance/parts.tsx'
import { num } from '../finance/money.ts'
import { formatNumber } from '../math/number.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { neededScore, weightedAverage } from './calc.ts'
import { rowsOf, useStored } from './store.ts'

interface Row {
  name: string
  score: string
  weight: string
}
const EMPTY: Row = { name: '', score: '', weight: '1' }
const SCALES = [10, 4, 100]
const round2 = (n: number) => formatNumber(Math.round(n * 100) / 100)

export default function GpaPage() {
  const [rows, setRows] = useStored<Row[]>('everyday-gpa-rows', [EMPTY, EMPTY, EMPTY], rowsOf('name', 'score', 'weight'))
  const [scale, setScale] = useStored('everyday-gpa-scale', 10, (v) => SCALES.includes(v as number))
  const [target, setTarget] = useState('')
  const [rest, setRest] = useState('')
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))

  const used = rows.map((r) => ({ score: num(r.score), weight: num(r.weight) })).filter((r) => r.score >= 0 && r.score <= scale && r.weight > 0)
  const { weight, sum, average } = weightedAverage(used)
  const T = num(target)
  const R = num(rest)
  const need = used.length > 0 && T >= 0 && T <= scale && R > 0 ? neededScore(sum, weight, T, R) : NaN

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính điểm trung bình (GPA)')}
        description={t('Điểm trung bình theo tín chỉ hoặc hệ số, và cần thêm bao nhiêu điểm để đạt mục tiêu.')}
        note={t('Chạy hoàn toàn trên trình duyệt. Danh sách chỉ được lưu trên máy này để lần sau mở lại vẫn còn.')}
      />
      <Section
        title={t('Các môn')}
        action={
          <ToggleButtonGroup exclusive size="small" value={scale} aria-label={t('Thang điểm')} onChange={(_, v: number | null) => v && setScale(v)}>
            {SCALES.map((s) => (
              <ToggleButton key={s} value={s}>
                {t('Thang {n}', { n: s })}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          {rows.map((r, i) => (
            <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                fullWidth
                label={t('Môn học')}
                value={r.name}
                onChange={(e) => patch(i, { name: e.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Stack direction="row" spacing={1.5} sx={{ width: '100%' }}>
                <NumField label={t('Điểm')} value={r.score} onChange={(v) => patch(i, { score: v })} max={scale} />
                <NumField label={t('Tín chỉ / hệ số')} value={r.weight} onChange={(v) => patch(i, { weight: v })} />
                {rows.length > 1 && (
                  <IconButton aria-label={t('Xoá môn này')} onClick={() => setRows(rows.filter((_, k) => k !== i))}>
                    <CloseIcon />
                  </IconButton>
                )}
              </Stack>
            </Stack>
          ))}
          <Button startIcon={<AddIcon />} onClick={() => setRows([...rows, EMPTY])} sx={{ alignSelf: 'flex-start' }}>
            {t('Thêm môn')}
          </Button>
        </Stack>
      </Section>
      <Section title={t('Kết quả')}>
        {used.length > 0 ? (
          <StatGrid
            min={200}
            items={[
              { label: t('Điểm trung bình'), value: `${round2(average)} / ${scale}`, primary: true },
              { label: t('Tổng tín chỉ / hệ số'), value: formatNumber(weight) },
            ]}
          />
        ) : (
          <Typography color="text.secondary">{t('Nhập điểm và tín chỉ của ít nhất một môn.')}</Typography>
        )}
      </Section>
      <Section title={t('Cần bao nhiêu điểm nữa?')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <NumField label={t('Điểm trung bình mong muốn')} value={target} onChange={setTarget} max={scale} />
            <NumField label={t('Tín chỉ / hệ số còn lại')} value={rest} onChange={setRest} />
          </Stack>
          {Number.isFinite(need) &&
            (need > scale + 1e-9 ? (
              <Alert severity="warning">{t('Không thể đạt: phần còn lại cần trung bình {score}, vượt thang {max}.', { score: round2(need), max: scale })}</Alert>
            ) : need <= 0 ? (
              <Alert severity="success">{t('Chắc chắn đạt, dù phần còn lại được 0 điểm.')}</Alert>
            ) : (
              // Làm tròn lên để nhập đúng con số này là đủ đạt
              <Alert severity="info">{t('Phần còn lại cần trung bình từ {score} trở lên.', { score: formatNumber(Math.ceil(need * 100 - 1e-6) / 100) })}</Alert>
            ))}
        </Stack>
      </Section>
    </Stack>
  )
}
