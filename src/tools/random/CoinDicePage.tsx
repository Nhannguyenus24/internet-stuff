import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import CasinoIcon from '@mui/icons-material/Casino'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { randomBelow, randomInt } from './rng.ts'

const SIDES = [4, 6, 8, 10, 12, 20] as const
const HISTORY = 20

const flip = keyframes`
  0% { transform: rotateY(0) scale(1); }
  50% { transform: rotateY(540deg) scale(1.15); }
  100% { transform: rotateY(1080deg) scale(1); }
`
const shake = keyframes`
  0% { transform: rotate(0) translateY(0); }
  25% { transform: rotate(-12deg) translateY(-6px); }
  50% { transform: rotate(10deg) translateY(0); }
  75% { transform: rotate(-6deg) translateY(-3px); }
  100% { transform: rotate(0) translateY(0); }
`
const noMotion = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }

/** Vị trí chấm trên mặt xúc xắc 6 mặt, theo lưới 3×3 (0…8). */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

function Die({ value, sides, roll }: { value: number; sides: number; roll: number }) {
  const common = {
    width: 72,
    height: 72,
    borderRadius: 2,
    border: 2,
    borderColor: 'text.primary',
    bgcolor: 'background.paper',
    animation: `${shake} 380ms ease-out`,
    ...noMotion,
  }
  if (sides === 6) {
    return (
      <Box
        key={roll}
        role="img"
        aria-label={String(value)}
        sx={{ ...common, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', p: '10px', gap: '2px' }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <Box
            key={i}
            sx={{ borderRadius: '50%', bgcolor: PIPS[value].includes(i) ? 'text.primary' : 'transparent', m: '3px' }}
          />
        ))}
      </Box>
    )
  }
  return (
    <Box
      key={roll}
      sx={{
        ...common,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.875rem',
        fontWeight: 800,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {value}
    </Box>
  )
}

function CoinSection() {
  const [side, setSide] = useState<'heads' | 'tails' | null>(null)
  const [roll, setRoll] = useState(0)
  const [tally, setTally] = useState({ heads: 0, tails: 0 })
  const [history, setHistory] = useState<('heads' | 'tails')[]>([])
  const label = (s: 'heads' | 'tails') => (s === 'heads' ? t('Ngửa') : t('Sấp'))

  const doFlip = () => {
    const s: 'heads' | 'tails' = randomBelow(2) === 0 ? 'heads' : 'tails'
    setSide(s)
    setRoll((r) => r + 1)
    setTally((x) => ({ ...x, [s]: x[s] + 1 }))
    setHistory((h) => [s, ...h].slice(0, HISTORY))
  }
  const total = tally.heads + tally.tails
  const pct = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : '—')

  return (
    <Section
      title={t('Tung đồng xu')}
      action={
        total > 0 && (
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              setTally({ heads: 0, tails: 0 })
              setHistory([])
              setSide(null)
            }}
          >
            {t('Đặt lại')}
          </Button>
        )
      }
    >
      <Stack spacing={2.5} sx={{ alignItems: 'center' }}>
        <Box sx={{ perspective: 600 }}>
          <Box
            key={roll}
            role="status"
            sx={{
              width: 150,
              height: 150,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              fontSize: '1.625rem',
              fontWeight: 800,
              color: '#4a3510',
              bgcolor: side === 'tails' ? '#d9c38c' : '#f3d27a',
              border: '6px solid #c9a43f',
              boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.45)',
              animation: roll ? `${flip} 700ms ease-out` : 'none',
              ...noMotion,
            }}
          >
            {side ? label(side) : '?'}
          </Box>
        </Box>
        <Button variant="contained" size="large" onClick={doFlip} sx={{ px: 5 }}>
          {t('Tung')}
        </Button>
        {total > 0 && (
          <Box sx={{ width: '100%' }}>
            <StatGrid
              items={[
                { label: t('Ngửa'), value: tally.heads, hint: pct(tally.heads) },
                { label: t('Sấp'), value: tally.tails, hint: pct(tally.tails) },
                { label: t('Tổng số lần'), value: total, primary: true },
              ]}
            />
            <Typography color="text.secondary" sx={{ mt: 1.5, overflowWrap: 'anywhere' }}>
              {t('Gần đây')}: {history.map(label).join(' · ')}
            </Typography>
          </Box>
        )}
      </Stack>
    </Section>
  )
}

interface Roll {
  sides: number
  values: number[]
}

function DiceSection() {
  const [count, setCount] = useState(2)
  const [sides, setSides] = useState<number>(6)
  const [current, setCurrent] = useState<Roll | null>(null)
  const [roll, setRoll] = useState(0)
  const [history, setHistory] = useState<Roll[]>([])

  const doRoll = () => {
    const r = { sides, values: Array.from({ length: count }, () => randomInt(1, sides)) }
    setCurrent(r)
    setRoll((x) => x + 1)
    setHistory((h) => [r, ...h].slice(0, HISTORY))
  }
  const sum = (r: Roll) => r.values.reduce((a, b) => a + b, 0)

  return (
    <Section
      title={t('Đổ xúc xắc')}
      action={
        history.length > 0 && (
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              setHistory([])
              setCurrent(null)
            }}
          >
            {t('Đặt lại')}
          </Button>
        )
      }
    >
      <Stack spacing={2.5}>
        <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', rowGap: 2, alignItems: 'center' }}>
          <TextField
            select
            label={t('Số xúc xắc')}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            sx={{ minWidth: 140 }}
          >
            {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
              <MenuItem key={n} value={n}>
                {n}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label={t('Loại xúc xắc')} value={sides} onChange={(e) => setSides(Number(e.target.value))} sx={{ minWidth: 180 }}>
            {SIDES.map((s) => (
              <MenuItem key={s} value={s}>
                {t('{sides} mặt (d{sides})', { sides: s })}
              </MenuItem>
            ))}
          </TextField>
          <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={doRoll} sx={{ px: 4 }}>
            {t('Đổ')}
          </Button>
        </Stack>
        {current && (
          <Stack spacing={2} role="status">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              {current.values.map((v, i) => (
                <Die key={`${roll}-${i}`} value={v} sides={current.sides} roll={roll} />
              ))}
            </Box>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {t('Tổng')}: <Box component="span" sx={{ color: 'primary.main' }}>{sum(current)}</Box>
              {current.values.length > 1 && (
                <Typography component="span" color="text.secondary" sx={{ ml: 1.5, fontSize: '1rem', fontWeight: 400 }}>
                  ({current.values.join(' + ')})
                </Typography>
              )}
            </Typography>
          </Stack>
        )}
        {history.length > 1 && (
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              {t('Các lần đổ trước')}
            </Typography>
            <Box component="ol" sx={{ m: 0, pl: 3, maxHeight: 220, overflow: 'auto' }}>
              {history.slice(1).map((r, i) => (
                <Typography component="li" key={i} sx={{ py: 0.25, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>
                  {`${r.values.length}d${r.sides}: `}
                  <b>{sum(r)}</b>
                  {r.values.length > 1 && ` (${r.values.join(' + ')})`}
                </Typography>
              ))}
            </Box>
          </Box>
        )}
      </Stack>
    </Section>
  )
}

export default function CoinDicePage() {
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tung đồng xu & đổ xúc xắc')}
        description={t('Tung đồng xu sấp ngửa hoặc đổ 1–20 viên xúc xắc 4, 6, 8, 10, 12, 20 mặt, có thống kê và lịch sử.')}
        note={t('Dùng bộ sinh số ngẫu nhiên an toàn của trình duyệt (crypto), phân bố đều, không thiên lệch.')}
      />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(0, 3fr)' } }}>
        <CoinSection />
        <DiceSection />
      </Box>
    </Stack>
  )
}
