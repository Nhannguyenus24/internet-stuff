import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import FlagIcon from '@mui/icons-material/Flag'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import ReplayIcon from '@mui/icons-material/Replay'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { clockFrameSx, formatClock, useDocumentTitle, useTicker } from './clock.ts'
import { BigClock, FullscreenButton, Hint } from './parts.tsx'

export default function StopwatchPage() {
  const [running, setRunning] = useState(false)
  const [startedAt, setStartedAt] = useState(0) // Date.now() lúc chạy tiếp gần nhất
  const [banked, setBanked] = useState(0) // ms đã tích trước lần chạy hiện tại
  const [laps, setLaps] = useState<number[]>([]) // tổng thời gian tại mỗi lần bấm vòng
  const frame = useRef<HTMLDivElement>(null)

  const now = useTicker(running, 40)
  const elapsed = banked + (running ? Math.max(0, now - startedAt) : 0)
  const current = () => banked + (running ? Date.now() - startedAt : 0)

  const toggle = () => {
    if (running) {
      setBanked(current())
      setRunning(false)
    } else {
      setStartedAt(Date.now())
      setRunning(true)
    }
  }
  const lap = () => {
    if (!running) return
    setLaps((l) => [...l, current()])
  }
  const reset = () => {
    setRunning(false)
    setBanked(0)
    setLaps([])
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'l' || e.key === 'L') lap()
      else if (e.key === 'r' || e.key === 'R') reset()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useDocumentTitle(running ? `⏱ ${formatClock(elapsed)} · ${t('Bấm giờ')}` : null)

  const splits = laps.map((total, i) => ({ n: i + 1, total, lap: total - (i > 0 ? laps[i - 1] : 0) }))
  let best = -1
  let worst = -1
  if (splits.length >= 2) {
    best = splits.reduce((b, s) => (s.lap < splits[b].lap ? s.n - 1 : b), 0)
    worst = splits.reduce((w, s) => (s.lap > splits[w].lap ? s.n - 1 : w), 0)
  }
  const fmt = (ms: number) => formatClock(ms, { centis: true })
  const csv = [
    [t('Vòng'), t('Thời gian vòng'), t('Tổng thời gian')].join(','),
    ...splits.map((s) => [s.n, fmt(s.lap), fmt(s.total)].join(',')),
  ].join('\n')

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đồng hồ bấm giờ')}
        description={t('Bấm giờ chính xác tới phần trăm giây, ghi lại từng vòng và tự đánh dấu vòng nhanh nhất, chậm nhất.')}
      />

      <Section>
        <Box ref={frame} sx={clockFrameSx}>
          <BigClock label={t('Thời gian đã trôi qua')}>{fmt(elapsed)}</BigClock>
          {running && splits.length > 0 && (
            <Typography color="text.secondary" sx={{ textAlign: 'center', fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>
              {t('Vòng {n}: {time}', { n: splits.length + 1, time: fmt(elapsed - laps[laps.length - 1]) })}
            </Typography>
          )}
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ justifyContent: 'center', flexWrap: 'wrap', mt: 2 }}>
            <Button
              size="large"
              variant="contained"
              color={running ? 'warning' : 'primary'}
              startIcon={running ? <PauseIcon /> : <PlayArrowIcon />}
              onClick={toggle}
            >
              {running ? t('Dừng') : elapsed > 0 ? t('Tiếp tục') : t('Bắt đầu')}
            </Button>
            <Button size="large" variant="outlined" startIcon={<FlagIcon />} onClick={lap} disabled={!running}>
              {t('Ghi vòng')}
            </Button>
            <Button size="large" variant="outlined" startIcon={<ReplayIcon />} onClick={reset} disabled={elapsed === 0 && laps.length === 0}>
              {t('Đặt lại')}
            </Button>
            <FullscreenButton target={frame} />
          </Stack>
        </Box>
        <Box sx={{ mt: 2 }}>
          <Hint>{t('Phím tắt: Space bắt đầu / dừng, L ghi vòng, R đặt lại.')}</Hint>
        </Box>
      </Section>

      {splits.length > 0 && (
        <Section title={t('Các vòng ({n})', { n: splits.length })} action={<CopyButton text={csv} label={t('Chép CSV')} />}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('Vòng')}</TableCell>
                  <TableCell align="right">{t('Thời gian vòng')}</TableCell>
                  <TableCell align="right">{t('Tổng thời gian')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {[...splits].reverse().map((s) => {
                  const isBest = s.n - 1 === best
                  const isWorst = s.n - 1 === worst
                  return (
                    <TableRow key={s.n}>
                      <TableCell sx={{ fontSize: '1rem' }}>
                        {s.n}
                        {isBest && (
                          <Typography component="span" color="success.main" sx={{ ml: 1, fontSize: '0.875rem', fontWeight: 600 }}>
                            {t('nhanh nhất')}
                          </Typography>
                        )}
                        {isWorst && (
                          <Typography component="span" color="error.main" sx={{ ml: 1, fontSize: '0.875rem', fontWeight: 600 }}>
                            {t('chậm nhất')}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{
                          fontSize: '1rem',
                          fontVariantNumeric: 'tabular-nums',
                          fontWeight: isBest || isWorst ? 700 : 400,
                          color: isBest ? 'success.main' : isWorst ? 'error.main' : undefined,
                        }}
                      >
                        {fmt(s.lap)}
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '1rem', fontVariantNumeric: 'tabular-nums' }}>
                        {fmt(s.total)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Box>
        </Section>
      )}
    </Stack>
  )
}
