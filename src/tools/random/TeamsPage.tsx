import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CasinoIcon from '@mui/icons-material/Casino'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { loadText, parseLines, saveText } from './lines.ts'
import { shuffle } from './rng.ts'
import { celebrate } from './celebrate.ts'

const STORAGE_KEY = 'random-teams-names'

type Mode = 'pick' | 'teams' | 'size'

interface Result {
  mode: Mode
  groups: string[][]
}

/** Chia đều: lần lượt chia từng người vào K đội (các đội chênh nhau tối đa 1 người). */
function splitIntoTeams(names: readonly string[], k: number): string[][] {
  const teams: string[][] = Array.from({ length: k }, () => [])
  shuffle(names).forEach((n, i) => teams[i % k].push(n))
  return teams
}

/** Chia theo số người mỗi đội: đội cuối có thể ít hơn. */
function splitBySize(names: readonly string[], m: number): string[][] {
  const s = shuffle(names)
  const out: string[][] = []
  for (let i = 0; i < s.length; i += m) out.push(s.slice(i, i + m))
  return out
}

const toInt = (v: string) => (/^\s*\d+\s*$/.test(v) ? Number(v) : NaN)

export default function TeamsPage() {
  const [text, setText] = useState(() => loadText(STORAGE_KEY, ''))
  const [mode, setMode] = useState<Mode>('pick')
  const [n, setN] = useState('1')
  const [k, setK] = useState('2')
  const [m, setM] = useState('3')
  const [dedupe, setDedupe] = useState(true)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => saveText(STORAGE_KEY, text), [text])

  const names = useMemo(() => {
    const all = parseLines(text)
    return dedupe ? [...new Set(all)] : all
  }, [text, dedupe])
  const total = names.length

  const value = mode === 'pick' ? toInt(n) : mode === 'teams' ? toInt(k) : toInt(m)
  let error = ''
  if (total === 0) error = t('Hãy nhập ít nhất một tên.')
  else if (!Number.isInteger(value) || value < 1) error = t('Hãy nhập một số nguyên lớn hơn 0.')
  else if (mode === 'pick' && value > total) error = t('Chỉ có {total} tên — không bốc được {count} người.', { total, count: value })
  else if (mode === 'teams' && value > total) error = t('Số đội không được nhiều hơn số người ({total}).', { total })

  const run = () => {
    if (error) return
    if (mode === 'pick') setResult({ mode, groups: [shuffle(names).slice(0, value)] })
    else if (mode === 'teams') setResult({ mode, groups: splitIntoTeams(names, value) })
    else setResult({ mode, groups: splitBySize(names, value) })
    celebrate({ intensity: 0.5 })
  }

  const teamLabel = (i: number) => t('Đội {n}', { n: i + 1 })
  const copyText = result
    ? result.mode === 'pick'
      ? result.groups[0].join('\n')
      : result.groups.map((g, i) => `${teamLabel(i)}: ${g.join(', ')}`).join('\n')
    : ''

  const numberField = (label: string, val: string, set: (v: string) => void) => (
    <TextField
      label={label}
      value={val}
      onChange={(e) => set(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && run()}
      sx={{ width: { xs: '100%', sm: 220 } }}
      slotProps={{ htmlInput: { inputMode: 'numeric' } }}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Bốc thăm tên & chia đội')}
        description={t('Bốc ngẫu nhiên một hay nhiều người không trùng nhau, hoặc chia danh sách thành các đội đều nhau.')}
        note={t('Chạy hoàn toàn trên trình duyệt. Danh sách chỉ được lưu trên máy này để lần sau mở lại vẫn còn.')}
      />
      <Section title={t('Danh sách tên ({count})', { count: total.toLocaleString(locale()) })}>
        <Stack spacing={1}>
          <TextField
            multiline
            fullWidth
            minRows={6}
            maxRows={14}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Mỗi dòng một tên')}
            slotProps={{ htmlInput: { 'aria-label': t('Danh sách tên') } }}
          />
          <FormControlLabel
            control={<Switch checked={dedupe} onChange={(e) => setDedupe(e.target.checked)} />}
            label={t('Bỏ tên trùng nhau')}
          />
        </Stack>
      </Section>
      <Section title={t('Cách chọn')}>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            value={mode}
            onChange={(_, v: Mode | null) => v && setMode(v)}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="pick">{t('Bốc thăm')}</ToggleButton>
            <ToggleButton value="teams">{t('Chia theo số đội')}</ToggleButton>
            <ToggleButton value="size">{t('Chia theo số người mỗi đội')}</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            {mode === 'pick' && numberField(t('Số người cần bốc'), n, setN)}
            {mode === 'teams' && numberField(t('Số đội'), k, setK)}
            {mode === 'size' && numberField(t('Số người mỗi đội'), m, setM)}
            <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={run} disabled={!!error}>
              {mode === 'pick' ? t('Bốc thăm') : t('Chia đội')}
            </Button>
          </Stack>
          {error && total > 0 && <Typography color="error">{error}</Typography>}
        </Stack>
      </Section>
      {result && (
        <Section title={t('Kết quả')} action={<CopyButton text={copyText} label={t('Chép kết quả')} />}>
          {result.mode === 'pick' ? (
            <Box component="ol" sx={{ m: 0, pl: 4 }} role="status">
              {result.groups[0].map((name, i) => (
                <Typography component="li" key={i} sx={{ fontSize: '1.5rem', fontWeight: 700, py: 0.5, overflowWrap: 'anywhere' }}>
                  {name}
                </Typography>
              ))}
            </Box>
          ) : (
            <Box
              role="status"
              sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))' }}
            >
              {result.groups.map((g, i) => (
                <Paper key={i} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                  <Typography variant="h6" component="h3" sx={{ color: 'primary.main' }}>
                    {teamLabel(i)}{' '}
                    <Typography component="span" color="text.secondary">
                      ({t('{count} người', { count: g.length })})
                    </Typography>
                  </Typography>
                  <Box component="ul" sx={{ m: 0, mt: 1, pl: 3 }}>
                    {g.map((name, j) => (
                      <Typography component="li" key={j} sx={{ overflowWrap: 'anywhere' }}>
                        {name}
                      </Typography>
                    ))}
                  </Box>
                </Paper>
              ))}
            </Box>
          )}
          <Button sx={{ mt: 2 }} startIcon={<CasinoIcon />} onClick={run} disabled={!!error}>
            {t('Làm lại')}
          </Button>
        </Section>
      )}
    </Stack>
  )
}
