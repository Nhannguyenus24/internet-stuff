import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import ReplayIcon from '@mui/icons-material/Replay'
import SkipNextIcon from '@mui/icons-material/SkipNext'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { clockFrameSx, formatClock, loadJSON, notify, playAlarm, playChime, primeAudio, saveJSON, useDocumentTitle, useTicker } from './clock.ts'
import { BigClock, FullscreenButton, Hint, NotifyButton } from './parts.tsx'

const STORE = 'internet-stuff-pomodoro'

type Phase = 'work' | 'short' | 'long'

interface Settings {
  work: number // phút
  short: number
  long: number
  /** Nghỉ dài sau mỗi N phiên làm việc */
  every: number
  autoStart: boolean
  sound: boolean
}

const DEFAULTS: Settings = { work: 25, short: 5, long: 15, every: 4, autoStart: true, sound: true }

const clampInt = (v: unknown, min: number, max: number, fb: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb
}

function readSettings(): Settings {
  const s = loadJSON<Settings>(STORE, DEFAULTS)
  return {
    work: clampInt(s.work, 1, 180, DEFAULTS.work),
    short: clampInt(s.short, 1, 60, DEFAULTS.short),
    long: clampInt(s.long, 1, 120, DEFAULTS.long),
    every: clampInt(s.every, 1, 12, DEFAULTS.every),
    autoStart: s.autoStart !== false,
    sound: s.sound !== false,
  }
}

const PHASE_LABEL: Record<Phase, string> = {
  work: t('Tập trung'),
  short: t('Nghỉ ngắn'),
  long: t('Nghỉ dài'),
}
const PHASE_COLOR: Record<Phase, string> = { work: 'error.main', short: 'success.main', long: 'info.main' }

export default function PomodoroPage() {
  const [settings, setSettings] = useState<Settings>(readSettings)
  const [phase, setPhase] = useState<Phase>('work')
  const [running, setRunning] = useState(false)
  const [endAt, setEndAt] = useState(0)
  const [left, setLeft] = useState(() => readSettings().work * 60000)
  const [done, setDone] = useState(0) // số phiên tập trung đã xong
  const stopAlarm = useRef<(() => void) | null>(null)
  const frame = useRef<HTMLDivElement>(null)

  const now = useTicker(running, 200, (n) => {
    if (n >= endAt) finishPhase()
  })
  const remaining = running ? Math.max(0, endAt - now) : left
  const phaseMs = (p: Phase, s = settings) => (p === 'work' ? s.work : p === 'short' ? s.short : s.long) * 60000

  useEffect(() => saveJSON(STORE, settings), [settings])
  useEffect(() => () => stopAlarm.current?.(), [])

  const goTo = (p: Phase, autoRun: boolean) => {
    setPhase(p)
    const ms = phaseMs(p)
    setLeft(ms)
    if (autoRun) {
      setEndAt(Date.now() + ms)
      setRunning(true)
    } else setRunning(false)
  }

  const nextPhase = (completedWork: number): Phase =>
    phase === 'work' ? (completedWork % settings.every === 0 ? 'long' : 'short') : 'work'

  // Hết một pha
  function finishPhase() {
    const completed = phase === 'work' ? done + 1 : done
    if (phase === 'work') setDone(completed)
    const next = nextPhase(completed)
    if (settings.sound) {
      stopAlarm.current?.()
      if (settings.autoStart) playChime()
      else stopAlarm.current = playAlarm(4)
    }
    notify(
      phase === 'work' ? t('Hết phiên tập trung') : t('Hết giờ nghỉ'),
      t('Tiếp theo: {phase} ({min} phút).', { phase: PHASE_LABEL[next], min: phaseMs(next) / 60000 }),
    )
    goTo(next, settings.autoStart)
  }

  const start = () => {
    primeAudio()
    stopAlarm.current?.()
    setEndAt(Date.now() + left)
    setRunning(true)
  }
  const pause = () => {
    setLeft(Math.max(0, endAt - Date.now()))
    setRunning(false)
  }
  const skip = () => {
    stopAlarm.current?.()
    const completed = phase === 'work' ? done + 1 : done
    if (phase === 'work') setDone(completed)
    goTo(nextPhase(completed), running)
  }
  const resetAll = () => {
    stopAlarm.current?.()
    setDone(0)
    goTo('work', false)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (running) pause()
        else start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useDocumentTitle(running || remaining !== phaseMs(phase) ? `${formatClock(remaining)} · ${PHASE_LABEL[phase]}` : null)

  const update = (k: 'work' | 'short' | 'long' | 'every', min: number, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 3)
    const v = raw === '' ? min : clampInt(raw, min, max, DEFAULTS[k])
    const next = { ...settings, [k]: v }
    setSettings(next)
    // Đang dừng ở pha này thì áp dụng ngay độ dài mới
    if (!running && k !== 'every' && phase === k) setLeft(v * 60000)
  }

  const total = phaseMs(phase)
  const inCycle = done % settings.every
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đồng hồ Pomodoro')}
        description={t('Làm việc tập trung 25 phút rồi nghỉ 5 phút, cứ 4 phiên thì nghỉ dài — có chuông và thông báo khi chuyển pha.')}
      />

      <Section>
        <Box ref={frame} sx={clockFrameSx}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            value={phase}
            onChange={(_, p: Phase | null) => {
              if (p) {
                stopAlarm.current?.()
                goTo(p, false)
              }
            }}
            sx={{ mb: 2, maxWidth: 560, mx: 'auto', display: 'flex' }}
          >
            {(['work', 'short', 'long'] as Phase[]).map((p) => (
              <ToggleButton key={p} value={p} sx={{ fontSize: '1rem' }}>
                {PHASE_LABEL[p]}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <BigClock label={t('Thời gian còn lại')} color={PHASE_COLOR[phase]}>
            {formatClock(remaining)}
          </BigClock>
          <LinearProgress
            variant="determinate"
            value={total ? (1 - remaining / total) * 100 : 0}
            color={phase === 'work' ? 'error' : phase === 'short' ? 'success' : 'info'}
            aria-label={t('Tiến độ')}
            sx={{ height: 10, borderRadius: 5, my: 2, width: '100%' }}
          />
          <Typography sx={{ textAlign: 'center', fontSize: '1.125rem', mb: 2 }} color="text.secondary">
            {t('Đã xong {n} phiên tập trung', { n: done })} ·{' '}
            {t('{a}/{b} trước lần nghỉ dài', { a: inCycle, b: settings.every })}
          </Typography>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {running ? (
              <Button size="large" variant="contained" startIcon={<PauseIcon />} onClick={pause}>
                {t('Tạm dừng')}
              </Button>
            ) : (
              <Button size="large" variant="contained" startIcon={<PlayArrowIcon />} onClick={start}>
                {remaining < total ? t('Tiếp tục') : t('Bắt đầu')}
              </Button>
            )}
            <Button size="large" variant="outlined" startIcon={<SkipNextIcon />} onClick={skip}>
              {t('Bỏ qua pha này')}
            </Button>
            <Button size="large" variant="outlined" startIcon={<ReplayIcon />} onClick={resetAll}>
              {t('Làm lại từ đầu')}
            </Button>
            <FullscreenButton target={frame} />
          </Stack>
        </Box>
      </Section>

      <Section title={t('Cài đặt')}>
        <Stack spacing={2.5}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 100%), 1fr))' }}>
            <TextField label={t('Tập trung (phút)')} value={settings.work} onChange={update('work', 1, 180)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
            <TextField label={t('Nghỉ ngắn (phút)')} value={settings.short} onChange={update('short', 1, 60)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
            <TextField label={t('Nghỉ dài (phút)')} value={settings.long} onChange={update('long', 1, 120)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
            <TextField label={t('Nghỉ dài sau mỗi (phiên)')} value={settings.every} onChange={update('every', 1, 12)} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
          </Box>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Switch checked={settings.autoStart} onChange={(e) => setSettings({ ...settings, autoStart: e.target.checked })} />}
              label={t('Tự chạy pha tiếp theo')}
            />
            <FormControlLabel
              control={<Switch checked={settings.sound} onChange={(e) => setSettings({ ...settings, sound: e.target.checked })} />}
              label={t('Chuông khi chuyển pha')}
            />
          </Stack>
          <NotifyButton />
          <Hint>{t('Cài đặt được lưu trên trình duyệt này. Phím tắt: Space để bắt đầu / tạm dừng.')}</Hint>
        </Stack>
      </Section>
    </Stack>
  )
}
