import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { basePath, locale, t } from '../../i18n/index.ts'
import { lunarToSolar } from '../datetime-extra/lunar.ts'
import { Section } from '../text/ui.tsx'
import { parseLocal, splitDuration, toLocal } from './calc.ts'

const MAX_NAME = 80

/** Lần tới của một dịp: `dateIn(năm)` trả về giá trị "YYYY-MM-DDT00:00" của năm đó. */
function next(dateIn: (year: number) => string): string {
  const y = new Date().getFullYear()
  return [y, y + 1].map(dateIn).find((s) => parseLocal(s)!.getTime() > Date.now()) ?? dateIn(y + 2)
}
const tet = (y: number) => {
  const s = lunarToSolar({ day: 1, month: 1, year: y, leap: false })!
  return toLocal(s.y, s.m, s.d)
}
const PRESETS = [
  { name: t('Tết Nguyên Đán'), at: next(tet) },
  { name: t('Năm mới'), at: next((y) => toLocal(y, 1, 1)) },
  { name: t('Giáng sinh'), at: next((y) => toLocal(y, 12, 25)) },
]

export default function CountdownPage() {
  const [params] = useSearchParams()
  const shared = parseLocal(params.get('t') ?? '') ? { at: params.get('t')!, name: (params.get('n') ?? '').slice(0, MAX_NAME) } : null
  const [name, setName] = useState(shared ? shared.name : PRESETS[0].name)
  const [at, setAt] = useState(shared ? shared.at : PRESETS[0].at)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const date = parseLocal(at)
  const label = name.trim() || t('Sự kiện')
  const past = !!date && date.getTime() <= now
  const left = date && splitDuration(date.getTime() - now)
  const link = `${location.origin}${basePath()}/datetime/countdown?${new URLSearchParams({ t: at, n: name.trim() })}`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đếm ngược tới ngày')}
        description={t('Còn bao nhiêu ngày tới Tết, kỳ thi, đám cưới… — có link để gửi cho người khác.')}
        note={t('Tính ngay trên máy bạn. Link chia sẻ chứa tên sự kiện và ngày giờ bạn nhập.')}
      />
      <Section>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
            {PRESETS.map((p) => (
              <Chip
                key={p.name}
                label={p.name}
                color={at === p.at ? 'primary' : 'default'}
                variant={at === p.at ? 'filled' : 'outlined'}
                onClick={() => {
                  setName(p.name)
                  setAt(p.at)
                }}
              />
            ))}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              label={t('Tên sự kiện')}
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, MAX_NAME))}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              fullWidth
              type="datetime-local"
              label={t('Ngày và giờ')}
              value={at}
              onChange={(e) => setAt(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
        </Stack>
      </Section>
      {date && left ? (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 }, textAlign: 'center' }}>
          <Typography variant="h5" component="h2" sx={{ overflowWrap: 'anywhere' }}>
            {past ? t('Đã qua: {name}', { name: label }) : t('Còn lại tới: {name}', { name: label })}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {date.toLocaleString(locale(), { dateStyle: 'full', timeStyle: 'short' })}
          </Typography>
          <Box role="timer" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1, mb: 3 }}>
            {(
              [
                [left.days, t('Ngày')],
                [left.hours, t('Giờ')],
                [left.minutes, t('Phút')],
                [left.seconds, t('Giây')],
              ] as const
            ).map(([value, unit]) => (
              <Box key={unit}>
                <Typography
                  sx={{ fontSize: 'clamp(1.75rem, 9vw, 4.5rem)', fontWeight: 800, lineHeight: 1.1, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}
                >
                  {value.toLocaleString(locale())}
                </Typography>
                <Typography color="text.secondary">{unit}</Typography>
              </Box>
            ))}
          </Box>
          <CopyButton text={link} label={t('Chép liên kết')} size="medium" />
        </Paper>
      ) : (
        <Typography color="text.secondary">{t('Chọn ngày và giờ để bắt đầu đếm ngược.')}</Typography>
      )}
    </Stack>
  )
}
