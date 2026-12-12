import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { formatNumber } from './number.ts'
import { computeStats, parseNumbers, weightedMean } from './stats.ts'
import { MONO } from '../../theme.ts'

const f = (n: number) => formatNumber(n, 10)

export default function AveragePage() {
  const [text, setText] = useState('')
  const [commaDecimal, setCommaDecimal] = useState(false)
  const [weighted, setWeighted] = useState(false)
  const [weightText, setWeightText] = useState('')

  const parsed = useMemo(() => parseNumbers(text, commaDecimal), [text, commaDecimal])
  const weights = useMemo(() => parseNumbers(weightText, commaDecimal), [weightText, commaDecimal])
  const s = useMemo(() => computeStats(parsed.values), [parsed])
  const wm = weighted ? weightedMean(parsed.values, weights.values) : null
  const weightProblem = !weighted
    ? ''
    : weights.invalid.length > 0
      ? `Trọng số không đọc được: ${weights.invalid.slice(0, 5).join(', ')}`
      : weights.values.length !== parsed.values.length
        ? `Cần ${parsed.values.length} trọng số (đang có ${weights.values.length}) — mỗi số một trọng số, theo đúng thứ tự.`
        : parsed.values.length > 0 && wm === null
          ? 'Tổng các trọng số bằng 0 nên không tính được.'
          : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tính trung bình"
        description="Dán một dãy số để xem trung bình cộng, trung vị, mode, độ lệch chuẩn và các thống kê cơ bản khác."
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: weighted ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' } }}>
        <CodeField
          label="Dãy số"
          value={text}
          onChange={setText}
          placeholder={commaDecimal ? 'vd: 7,5 8 6,25 9' : 'vd: 7.5, 8, 6.25, 9 — cách nhau bởi dấu phẩy, khoảng trắng hoặc xuống dòng'}
          minRows={5}
          actions={
            <>
              <Button size="small" onClick={() => setText(commaDecimal ? '7,5 8 6,25 9 8 10' : '7.5, 8, 6.25, 9, 8, 10')}>
                Ví dụ
              </Button>
              <Button size="small" disabled={!text} onClick={() => setText('')}>
                Xoá
              </Button>
            </>
          }
        />
        {weighted && (
          <CodeField
            label="Trọng số (hệ số)"
            value={weightText}
            onChange={setWeightText}
            placeholder="vd: 1 1 2 2 3 3 — cùng số lượng và thứ tự với dãy số"
            minRows={5}
            error={Boolean(weightProblem) && weightText.trim() !== ''}
          />
        )}
      </Box>
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
        <FormControlLabel
          control={<Switch checked={commaDecimal} onChange={(e) => setCommaDecimal(e.target.checked)} />}
          label="Dấu phẩy là dấu thập phân (7,5)"
        />
        <FormControlLabel
          control={<Switch checked={weighted} onChange={(e) => setWeighted(e.target.checked)} />}
          label="Trung bình có trọng số"
        />
      </Stack>

      {parsed.invalid.length > 0 && (
        <Alert severity="warning">
          Bỏ qua {parsed.invalid.length} mục không phải số: {parsed.invalid.slice(0, 8).join(', ')}
          {parsed.invalid.length > 8 ? '…' : ''}
        </Alert>
      )}
      {weighted && weightProblem && parsed.values.length > 0 && <Alert severity="warning">{weightProblem}</Alert>}

      {!s && <Typography color="text.secondary">Nhập ít nhất một số để xem kết quả.</Typography>}
      {s && (
        <>
          <StatGrid
            min={170}
            items={[
              { label: 'Trung bình cộng', value: f(s.mean), primary: true },
              ...(wm !== null ? [{ label: 'Trung bình có trọng số', value: f(wm), primary: true }] : []),
              { label: 'Trung vị (median)', value: f(s.median) },
              {
                label: 'Yếu vị (mode)',
                value: s.modes.length ? s.modes.slice(0, 6).map(f).join('; ') + (s.modes.length > 6 ? '…' : '') : 'Không có',
                hint: s.modes.length ? `xuất hiện ${s.modeCount} lần` : 'mọi giá trị xuất hiện như nhau',
              },
              { label: 'Số lượng', value: f(s.count) },
              { label: 'Tổng', value: f(s.sum) },
              { label: 'Nhỏ nhất', value: f(s.min) },
              { label: 'Lớn nhất', value: f(s.max) },
              { label: 'Khoảng biến thiên', value: f(s.range), hint: 'lớn nhất − nhỏ nhất' },
              { label: 'Độ lệch chuẩn (mẫu)', value: f(s.sdSample), hint: 'chia cho n − 1' },
              { label: 'Độ lệch chuẩn (tổng thể)', value: f(s.sdPopulation), hint: 'chia cho n' },
              { label: 'Phương sai (mẫu)', value: f(s.varianceSample) },
              { label: 'Phương sai (tổng thể)', value: f(s.variancePopulation) },
              {
                label: 'Trung bình nhân',
                value: f(s.geometricMean),
                hint: Number.isNaN(s.geometricMean) ? 'chỉ tính khi mọi số đều dương' : undefined,
              },
            ]}
          />
          <Section title="Dãy đã sắp xếp">
            <Typography sx={{ fontFamily: MONO, fontSize: '0.9375rem', overflowWrap: 'anywhere' }}>
              {parsed.values
                .toSorted((a, b) => a - b)
                .slice(0, 500)
                .map(f)
                .join('  ·  ')}
              {parsed.values.length > 500 ? '  …' : ''}
            </Typography>
          </Section>
        </>
      )}
    </Stack>
  )
}
