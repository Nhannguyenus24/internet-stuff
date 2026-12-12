import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { formatNumber, parseNumber, plainNumber } from './number.ts'
import { percent } from './stats.ts'

interface Calc {
  id: string
  title: string
  /** Nhãn hai ô nhập */
  a: string
  b: string
  /** Chữ nối giữa/sau các ô, để đọc thành một câu */
  words: [string, string, string]
  compute: (a: number, b: number) => number
  /** Kết quả là phần trăm? */
  isPercent?: boolean
  explain?: (a: number, b: number, r: number) => ReactNode
  example: [string, string]
}

const fmt = (n: number) => formatNumber(n, 10)

const CALCS: Calc[] = [
  {
    id: 'of',
    title: 'X% của Y là bao nhiêu?',
    a: 'Phần trăm (X)',
    b: 'Giá trị (Y)',
    words: ['', '% của', 'là'],
    compute: percent.of,
    example: ['15', '200'],
  },
  {
    id: 'what',
    title: 'X là bao nhiêu % của Y?',
    a: 'Giá trị (X)',
    b: 'Tổng (Y)',
    words: ['', 'là bao nhiêu % của', '→'],
    compute: percent.whatPercent,
    isPercent: true,
    example: ['30', '200'],
  },
  {
    id: 'change',
    title: 'Thay đổi bao nhiêu % từ A đến B?',
    a: 'Giá trị cũ (A)',
    b: 'Giá trị mới (B)',
    words: ['Từ', 'đến', '→'],
    compute: percent.change,
    isPercent: true,
    explain: (a, b, r) =>
      r === 0 ? 'Không thay đổi' : `${r > 0 ? 'Tăng' : 'Giảm'} ${fmt(Math.abs(r))}% (chênh ${fmt(b - a)})`,
    example: ['80', '100'],
  },
  {
    id: 'apply',
    title: 'Tăng / giảm một số đi X%',
    a: 'Giá trị gốc',
    b: 'Phần trăm (âm = giảm)',
    words: ['', 'thay đổi', '% →'],
    compute: percent.apply,
    explain: (a, _b, r) => `Chênh lệch: ${fmt(r - a)}`,
    example: ['200', '-15'],
  },
  {
    id: 'reverse',
    title: 'Tìm giá gốc trước khi tăng / giảm X%',
    a: 'Giá sau thay đổi',
    b: 'Phần trăm đã áp dụng (âm = đã giảm)',
    words: ['', 'là sau khi thay đổi', '% → giá gốc'],
    compute: percent.reverse,
    explain: (a, _b, r) => `Phần đã cộng/trừ: ${fmt(a - r)}`,
    example: ['110', '10'],
  },
]

function PercentCard({ calc }: { calc: Calc }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const x = parseNumber(a)
  const y = parseNumber(b)
  const ready = a.trim() !== '' && b.trim() !== ''
  const valid = !Number.isNaN(x) && !Number.isNaN(y)
  const r = valid ? calc.compute(x, y) : NaN
  const ok = ready && valid && Number.isFinite(r)

  return (
    <Section title={calc.title}>
      <Stack spacing={1.5} data-calc={calc.id}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          {calc.words[0] && <Typography color="text.secondary">{calc.words[0]}</Typography>}
          <TextField
            label={calc.a}
            value={a}
            placeholder={calc.example[0]}
            error={a.trim() !== '' && Number.isNaN(x)}
            onChange={(e) => setA(e.target.value)}
            sx={{ flex: 1 }}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'decimal' } }}
          />
          <Typography color="text.secondary" sx={{ flexShrink: 0 }}>
            {calc.words[1]}
          </Typography>
          <TextField
            label={calc.b}
            value={b}
            placeholder={calc.example[1]}
            error={b.trim() !== '' && Number.isNaN(y)}
            onChange={(e) => setB(e.target.value)}
            sx={{ flex: 1 }}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'decimal' } }}
          />
          <Typography color="text.secondary" sx={{ flexShrink: 0 }}>
            {calc.words[2]}
          </Typography>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
            <Typography
              role="status"
              aria-label="Kết quả"
              sx={{
                fontSize: '1.375rem',
                fontWeight: 700,
                color: ok ? 'primary.main' : 'text.disabled',
                fontVariantNumeric: 'tabular-nums',
                overflowWrap: 'anywhere',
              }}
            >
              {ok ? `${fmt(r)}${calc.isPercent ? '%' : ''}` : '—'}
            </Typography>
            {ok && <CopyButton text={plainNumber(r)} />}
          </Stack>
        </Stack>
        <Box sx={{ minHeight: 20 }}>
          <Typography variant="body2" color={ready && !ok ? 'error' : 'text.secondary'}>
            {ready && !valid && 'Hãy nhập số hợp lệ (dùng dấu phẩy hoặc dấu chấm thập phân).'}
            {ready && valid && !Number.isFinite(r) && 'Không tính được — phép chia cho 0.'}
            {ok && calc.explain?.(x, y, r)}
          </Typography>
        </Box>
      </Stack>
    </Section>
  )
}

export default function PercentagePage() {
  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tính phần trăm"
        description="Năm phép tính phần trăm hay gặp: X% của Y, tỉ lệ %, % tăng giảm, áp dụng % và tìm giá gốc."
      />
      {CALCS.map((c) => (
        <PercentCard key={c.id} calc={c} />
      ))}
    </Stack>
  )
}
