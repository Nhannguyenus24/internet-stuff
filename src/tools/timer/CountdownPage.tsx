import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import ReplayIcon from '@mui/icons-material/Replay'
import StopIcon from '@mui/icons-material/Stop'
import AddIcon from '@mui/icons-material/Add'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { clockFrameSx, formatClock, loadJSON, notify, playAlarm, primeAudio, saveJSON, useDocumentTitle, useTicker } from './clock.ts'
import { BigClock, FullscreenButton, Hint, NotifyButton } from './parts.tsx'

const STORE = 'internet-stuff-countdown'
const PRESETS = [1, 3, 5, 10, 15, 25, 30, 45, 60] // phút

type Status = 'idle' | 'running' | 'paused' | 'done'

interface Saved {
  h: string
  m: string
  s: string
}

const toNum = (v: string) => {
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export default function CountdownPage() {
  const [fields, setFields] = useState<Saved>(() => loadJSON<Saved>(STORE, { h: '0', m: '5', s: '0' }))
  const [status, setStatus] = useState<Status>('idle')
  const [total, setTotal] = useState(0) // ms của lần đếm hiện tại
  const [endAt, setEndAt] = useState(0) // khi đang chạy
  const [left, setLeft] = useState(0) // khi tạm dừng
  const stopAlarm = useRef<(() => void) | null>(null)
  const frame = useRef<HTMLDivElement>(null)

  const finish = () => {
    setStatus('done')
    stopAlarm.current?.()
    stopAlarm.current = playAlarm(10)
    notify(t('Hết giờ!'), t('Đã đếm ngược xong {time}.', { time: formatClock(total) }))
  }
  const now = useTicker(status === 'running', 100, (n) => {
    if (n >= endAt) finish()
  })
  const remaining = status === 'running' ? Math.max(0, endAt - now) : status === 'paused' ? left : 0
  const inputMs = (toNum(fields.h) * 3600 + toNum(fields.m) * 60 + toNum(fields.s)) * 1000

  useEffect(() => () => stopAlarm.current?.(), [])

  useDocumentTitle(
    status === 'running' || status === 'paused'
      ? `${status === 'paused' ? '⏸' : '⏱'} ${formatClock(remaining)} · ${t('Hẹn giờ')}`
      : status === 'done'
        ? `⏰ ${t('Hết giờ!')}`
        : null,
  )

  const silence = () => {
    stopAlarm.current?.()
    stopAlarm.current = null
  }

  const start = (ms = inputMs) => {
    if (ms <= 0) return
    primeAudio()
    silence()
    saveJSON(STORE, fields)
    setTotal(ms)
    setEndAt(Date.now() + ms)
    setStatus('running')
  }

  const startPreset = (min: number) => {
    const f = { h: String(Math.floor(min / 60)), m: String(min % 60), s: '0' }
    setFields(f)
    saveJSON(STORE, f)
    primeAudio()
    silence()
    setTotal(min * 60000)
    setEndAt(Date.now() + min * 60000)
    setStatus('running')
  }

  const pause = () => {
    setLeft(Math.max(0, endAt - Date.now()))
    setStatus('paused')
  }
  const resume = () => {
    primeAudio()
    setEndAt(Date.now() + left)
    setStatus('running')
  }
  const reset = () => {
    silence()
    setStatus('idle')
  }
  const addMinute = () => {
    if (status === 'running') {
      setEndAt((e) => e + 60000)
      setTotal((x) => x + 60000)
    } else if (status === 'paused') {
      setLeft((l) => l + 60000)
      setTotal((x) => x + 60000)
    } else if (status === 'done') {
      silence()
      setTotal(60000)
      setEndAt(Date.now() + 60000)
      setStatus('running')
    }
  }

  // Phím tắt: Space bắt đầu / tạm dừng, R đặt lại
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (status === 'running') pause()
        else if (status === 'paused') resume()
        else if (status === 'idle') start()
        else silence()
      } else if (e.key === 'r' || e.key === 'R') reset()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const shown = status === 'idle' ? inputMs : remaining
  const progress = total > 0 && status !== 'idle' ? (1 - remaining / total) * 100 : 0
  const setField = (k: keyof Saved) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value.replace(/\D/g, '').slice(0, 3) }))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Hẹn giờ đếm ngược')}
        description={t('Đặt giờ, phút, giây rồi bấm Bắt đầu. Hết giờ sẽ có chuông, và thông báo nếu bạn cho phép.')}
      />

      <Section>
        <Box ref={frame} sx={clockFrameSx}>
          <BigClock
            label={t('Thời gian còn lại')}
            color={status === 'done' ? 'error.main' : status === 'paused' ? 'text.secondary' : undefined}
          >
            {formatClock(shown)}
          </BigClock>
          {status === 'done' && (
            <Typography variant="h5" color="error.main" sx={{ textAlign: 'center', fontWeight: 700 }}>
              {t('Hết giờ!')}
            </Typography>
          )}
          <LinearProgress
            variant="determinate"
            value={progress}
            aria-label={t('Tiến độ')}
            sx={{ height: 10, borderRadius: 5, my: 2, width: '100%' }}
          />
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {status === 'idle' && (
              <Button size="large" variant="contained" startIcon={<PlayArrowIcon />} disabled={inputMs <= 0} onClick={() => start()}>
                {t('Bắt đầu')}
              </Button>
            )}
            {status === 'running' && (
              <Button size="large" variant="contained" startIcon={<PauseIcon />} onClick={pause}>
                {t('Tạm dừng')}
              </Button>
            )}
            {status === 'paused' && (
              <Button size="large" variant="contained" startIcon={<PlayArrowIcon />} onClick={resume}>
                {t('Tiếp tục')}
              </Button>
            )}
            {status === 'done' && (
              <Button size="large" variant="contained" color="error" startIcon={<StopIcon />} onClick={reset}>
                {t('Tắt chuông')}
              </Button>
            )}
            {status !== 'idle' && (
              <Button size="large" variant="outlined" startIcon={<AddIcon />} onClick={addMinute}>
                {t('Thêm 1 phút')}
              </Button>
            )}
            {(status === 'running' || status === 'paused') && (
              <Button size="large" variant="outlined" startIcon={<ReplayIcon />} onClick={reset}>
                {t('Đặt lại')}
              </Button>
            )}
            <FullscreenButton target={frame} />
          </Stack>
        </Box>
      </Section>

      <Section title={t('Đặt thời gian')}>
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1.5}>
            {(
              [
                ['h', t('Giờ')],
                ['m', t('Phút')],
                ['s', t('Giây')],
              ] as const
            ).map(([k, label]) => (
              <TextField
                key={k}
                label={label}
                value={fields[k]}
                onChange={setField(k)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') start()
                }}
                disabled={status === 'running'}
                sx={{ flex: 1, minWidth: 0 }}
                slotProps={{ htmlInput: { inputMode: 'numeric', 'aria-label': label, style: { fontSize: '1.5rem', textAlign: 'center' } } }}
              />
            ))}
          </Stack>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Chọn nhanh — bấm là chạy ngay:')}
            </Typography>
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
              {PRESETS.map((min) => (
                <Chip
                  key={min}
                  label={min >= 60 ? t('{n} giờ', { n: min / 60 }) : t('{n} phút', { n: min })}
                  onClick={() => startPreset(min)}
                  color="primary"
                  variant="outlined"
                  sx={{ fontSize: '1rem', height: 40, px: 0.5 }}
                />
              ))}
            </Stack>
          </Box>
          <NotifyButton />
          <Hint>
            {t('Phím tắt: Space để bắt đầu / tạm dừng, R để đặt lại. Đồng hồ vẫn chạy đúng khi bạn chuyển sang tab khác — thời gian còn lại hiện trên tiêu đề tab.')}
          </Hint>
        </Stack>
      </Section>
    </Stack>
  )
}
