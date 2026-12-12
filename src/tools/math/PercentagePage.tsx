import { Fragment, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber, parseNumber, plainNumber } from './number.ts'
import { percent } from './stats.ts'

interface Calc {
  id: string
  title: string
  /** Nhãn hai ô nhập */
  a: string
  b: string
  /** Cả câu, với {a} {b} {result} là chỗ đặt hai ô nhập và kết quả (thứ tự đổi được theo ngôn ngữ) */
  sentence: string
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
    title: t('X% của Y là bao nhiêu?'),
    a: t('Phần trăm (X)'),
    b: t('Giá trị (Y)'),
    sentence: t('{a} % của {b} là {result}'),
    compute: percent.of,
    example: ['15', '200'],
  },
  {
    id: 'what',
    title: t('X là bao nhiêu % của Y?'),
    a: t('Giá trị (X)'),
    b: t('Tổng (Y)'),
    sentence: t('{a} là bao nhiêu % của {b} → {result}'),
    compute: percent.whatPercent,
    isPercent: true,
    example: ['30', '200'],
  },
  {
    id: 'change',
    title: t('Thay đổi bao nhiêu % từ A đến B?'),
    a: t('Giá trị cũ (A)'),
    b: t('Giá trị mới (B)'),
    sentence: t('Từ {a} đến {b} → {result}'),
    compute: percent.change,
    isPercent: true,
    explain: (a, b, r) =>
      r === 0
        ? t('Không thay đổi')
        : r > 0
          ? t('Tăng {percent}% (chênh {diff})', { percent: fmt(Math.abs(r)), diff: fmt(b - a) })
          : t('Giảm {percent}% (chênh {diff})', { percent: fmt(Math.abs(r)), diff: fmt(b - a) }),
    example: ['80', '100'],
  },
  {
    id: 'apply',
    title: t('Tăng / giảm một số đi X%'),
    a: t('Giá trị gốc'),
    b: t('Phần trăm (âm = giảm)'),
    sentence: t('{a} thay đổi {b} % → {result}'),
    compute: percent.apply,
    explain: (a, _b, r) => t('Chênh lệch: {diff}', { diff: fmt(r - a) }),
    example: ['200', '-15'],
  },
  {
    id: 'reverse',
    title: t('Tìm giá gốc trước khi tăng / giảm X%'),
    a: t('Giá sau thay đổi'),
    b: t('Phần trăm đã áp dụng (âm = đã giảm)'),
    sentence: t('{a} là sau khi thay đổi {b} % → giá gốc {result}'),
    compute: percent.reverse,
    explain: (a, _b, r) => t('Phần đã cộng/trừ: {diff}', { diff: fmt(a - r) }),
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

  const fieldA = (
    <TextField
      label={calc.a}
      value={a}
      placeholder={calc.example[0]}
      error={a.trim() !== '' && Number.isNaN(x)}
      onChange={(e) => setA(e.target.value)}
      sx={{ flex: 1 }}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'decimal' } }}
    />
  )
  const fieldB = (
    <TextField
      label={calc.b}
      value={b}
      placeholder={calc.example[1]}
      error={b.trim() !== '' && Number.isNaN(y)}
      onChange={(e) => setB(e.target.value)}
      sx={{ flex: 1 }}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'decimal' } }}
    />
  )
  const resultNode = (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
      <Typography
        role="status"
        aria-label={t('Kết quả')}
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
  )

  return (
    <Section title={calc.title}>
      <Stack spacing={1.5} data-calc={calc.id}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          {calc.sentence.split(/(\{(?:a|b|result)\})/).map((part, i) => {
            if (part === '{a}') return <Fragment key={i}>{fieldA}</Fragment>
            if (part === '{b}') return <Fragment key={i}>{fieldB}</Fragment>
            if (part === '{result}') return <Fragment key={i}>{resultNode}</Fragment>
            const text = part.trim()
            return text ? (
              <Typography key={i} color="text.secondary" sx={{ flexShrink: 0 }}>
                {text}
              </Typography>
            ) : null
          })}
        </Stack>
        <Box sx={{ minHeight: 20 }}>
          <Typography variant="body2" color={ready && !ok ? 'error' : 'text.secondary'}>
            {ready && !valid && t('Hãy nhập số hợp lệ (dùng dấu phẩy hoặc dấu chấm thập phân).')}
            {ready && valid && !Number.isFinite(r) && t('Không tính được — phép chia cho 0.')}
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
        title={t('Tính phần trăm')}
        description={t('Năm phép tính phần trăm hay gặp: X% của Y, tỉ lệ %, % tăng giảm, áp dụng % và tìm giá gốc.')}
      />
      {CALCS.map((c) => (
        <PercentCard key={c.id} calc={c} />
      ))}
    </Stack>
  )
}
