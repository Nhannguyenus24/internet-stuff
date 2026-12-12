import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord'
import MicIcon from '@mui/icons-material/Mic'
import StopIcon from '@mui/icons-material/Stop'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'
import { deviceLabel, mediaErrorMessage, stopStream, useDevices } from './media.ts'

type Processing = { echoCancellation: boolean; noiseSuppression: boolean; autoGainControl: boolean }
type View = 'wave' | 'spectrum'

const RECORD_SECONDS = 5
/** Mức dB thấp nhất hiển thị trên thanh đo */
const FLOOR_DB = -60

const PROCESSING: { key: keyof Processing; label: string }[] = [
  { key: 'echoCancellation', label: t('Khử tiếng vọng') },
  { key: 'noiseSuppression', label: t('Lọc tiếng ồn') },
  { key: 'autoGainControl', label: t('Tự chỉnh âm lượng') },
]

interface Info {
  label: string
  sampleRate?: number
  channelCount?: number
  latency?: number
}

export default function MicTestPage() {
  const theme = useTheme()
  const { devices, refresh } = useDevices('audioinput')
  const [deviceId, setDeviceId] = useState('')
  const [processing, setProcessing] = useState<Processing>({
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  })
  const [view, setView] = useState<View>('wave')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [info, setInfo] = useState<Info | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [heard, setHeard] = useState(false)
  const [recording, setRecording] = useState(0) // giây còn lại; 0 = không ghi
  const [clip, setClip] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const peakRef = useRef<HTMLDivElement>(null)
  const dbRef = useRef<HTMLSpanElement>(null)
  const viewRef = useRef<View>(view)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const clipRef = useRef<string | null>(null)

  useEffect(() => {
    viewRef.current = view
  }, [view])

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    stopStream(streamRef.current)
    streamRef.current = null
    setStream(null)
    setInfo(null)
  }, [])

  const start = useCallback(
    async (id: string, p: Processing) => {
      stop()
      setError('')
      setStarting(true)
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
        const s = await navigator.mediaDevices.getUserMedia({
          audio: { ...(id ? { deviceId: { exact: id } } : {}), ...p },
        })
        streamRef.current = s
        const track = s.getAudioTracks()[0]
        const st = track?.getSettings() ?? {}
        if (st.deviceId) setDeviceId(st.deviceId)
        setInfo({
          label: track?.label ?? '',
          sampleRate: st.sampleRate,
          channelCount: st.channelCount,
          latency: (st as MediaTrackSettings & { latency?: number }).latency,
        })
        setStream(s)
        setHeard(false)
        refresh() // sau khi cấp quyền mới đọc được tên thiết bị
      } catch (e) {
        setError(mediaErrorMessage(e, 'audio'))
      } finally {
        setStarting(false)
      }
    },
    [refresh, stop],
  )

  // Dọn dẹp khi rời trang
  useEffect(
    () => () => {
      stop()
      if (clipRef.current) URL.revokeObjectURL(clipRef.current)
    },
    [stop],
  )

  // Vòng vẽ: thanh mức âm + sóng / phổ
  useEffect(() => {
    if (!stream) return
    const ctx = new AudioContext()
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0.75
    source.connect(analyser)

    const time = new Float32Array(analyser.fftSize)
    const freq = new Uint8Array(analyser.frequencyBinCount)
    let peak = FLOOR_DB
    let peakAt = 0
    let raf = 0
    let heardOnce = false
    const accent = theme.palette.primary.main
    const grid = theme.palette.divider

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      analyser.getFloatTimeDomainData(time)
      let sum = 0
      let max = 0
      for (const v of time) {
        sum += v * v
        max = Math.max(max, Math.abs(v))
      }
      const rms = Math.sqrt(sum / time.length)
      const db = Math.max(FLOOR_DB, 20 * Math.log10(rms || 1e-8))
      const peakDb = Math.max(FLOOR_DB, 20 * Math.log10(max || 1e-8))
      if (peakDb >= peak || now - peakAt > 1500) {
        peak = peakDb
        peakAt = now
      }
      const pct = (d: number) => ((d - FLOOR_DB) / -FLOOR_DB) * 100
      if (barRef.current) barRef.current.style.clipPath = `inset(0 ${100 - pct(db)}% 0 0)`
      if (peakRef.current) peakRef.current.style.left = `calc(${pct(peak)}% - 3px)`
      if (dbRef.current) dbRef.current.textContent = `${db.toFixed(0)} dB`
      if (!heardOnce && db > -45) {
        heardOnce = true
        setHeard(true)
      }

      const canvas = canvasRef.current
      const g = canvas?.getContext('2d')
      if (!canvas || !g) return
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.strokeStyle = grid
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(0, h / 2)
      g.lineTo(w, h / 2)
      g.stroke()
      if (viewRef.current === 'wave') {
        g.strokeStyle = accent
        g.lineWidth = 2
        g.beginPath()
        for (let i = 0; i < time.length; i++) {
          const x = (i / (time.length - 1)) * w
          const y = h / 2 - time[i] * (h / 2) * 0.95
          if (i === 0) g.moveTo(x, y)
          else g.lineTo(x, y)
        }
        g.stroke()
      } else {
        analyser.getByteFrequencyData(freq)
        // Trục tần số dạng log từ 20 Hz đến nửa tần số lấy mẫu
        const nyquist = ctx.sampleRate / 2
        const bars = Math.max(16, Math.floor(w / 6))
        g.fillStyle = accent
        for (let b = 0; b < bars; b++) {
          const f0 = 20 * Math.pow(nyquist / 20, b / bars)
          const f1 = 20 * Math.pow(nyquist / 20, (b + 1) / bars)
          const i0 = Math.floor((f0 / nyquist) * freq.length)
          const i1 = Math.max(i0 + 1, Math.floor((f1 / nyquist) * freq.length))
          let v = 0
          for (let i = i0; i < i1 && i < freq.length; i++) v = Math.max(v, freq[i])
          const bh = (v / 255) * h
          g.fillRect((b / bars) * w + 1, h - bh, w / bars - 2, bh)
        }
      }
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      source.disconnect()
      void ctx.close()
    }
  }, [stream, theme])

  const record = () => {
    const s = streamRef.current
    if (!s || typeof MediaRecorder === 'undefined') return
    const rec = new MediaRecorder(s)
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data)
    rec.onstop = () => {
      clearInterval(timer)
      setRecording(0)
      if (chunks.length === 0) return
      if (clipRef.current) URL.revokeObjectURL(clipRef.current)
      const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }))
      clipRef.current = url
      setClip(url)
    }
    recorderRef.current = rec
    rec.start()
    let left = RECORD_SECONDS
    setRecording(left)
    const timer = setInterval(() => {
      left -= 1
      if (left <= 0 || rec.state !== 'recording') {
        if (rec.state === 'recording') rec.stop()
      } else setRecording(left)
    }, 1000)
  }

  const running = stream !== null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra micro')}
        description={t('Xem micro có thu được tiếng không, to hay nhỏ, rồi ghi thử vài giây và nghe lại — hữu ích trước buổi họp online.')}
      />

      <Section>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
            <TextField
              select
              label={t('Micro')}
              value={devices.some((d) => d.deviceId === deviceId) ? deviceId : ''}
              onChange={(e) => {
                setDeviceId(e.target.value)
                if (running) void start(e.target.value, processing)
              }}
              disabled={devices.length === 0}
              sx={{ flexGrow: 1, minWidth: 0 }}
            >
              {devices.length === 0 && <MenuItem value="">{t('Mặc định')}</MenuItem>}
              {devices.map((d, i) => (
                <MenuItem key={d.deviceId} value={d.deviceId}>
                  {deviceLabel(d, i, 'audio')}
                </MenuItem>
              ))}
            </TextField>
            {running ? (
              <Button variant="outlined" color="inherit" size="large" startIcon={<StopIcon />} onClick={stop}>
                {t('Tắt micro')}
              </Button>
            ) : (
              <Button
                variant="contained"
                size="large"
                startIcon={<MicIcon />}
                disabled={starting}
                onClick={() => void start(deviceId, processing)}
              >
                {t('Bật micro')}
              </Button>
            )}
          </Stack>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            {PROCESSING.map((p) => (
              <FormControlLabel
                key={p.key}
                control={
                  <Switch
                    checked={processing[p.key]}
                    onChange={(e) => {
                      const next = { ...processing, [p.key]: e.target.checked }
                      setProcessing(next)
                      if (running) void start(deviceId, next)
                    }}
                  />
                }
                label={p.label}
              />
            ))}
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          {!running && !error && (
            <Typography variant="body2" color="text.secondary">
              {t('Bấm “Bật micro” và cho phép trình duyệt dùng micro. Âm thanh chỉ được xử lý trên máy bạn.')}
            </Typography>
          )}
        </Stack>
      </Section>

      {running && (
        <Section
          title={t('Mức âm thanh')}
          action={
            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v: View | null) => v && setView(v)}>
              <ToggleButton value="wave">{t('Dạng sóng')}</ToggleButton>
              <ToggleButton value="spectrum">{t('Phổ tần số')}</ToggleButton>
            </ToggleButtonGroup>
          }
        >
          <Stack spacing={2}>
            <Stack direction="row" dir="ltr" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box
                sx={{
                  position: 'relative',
                  flexGrow: 1,
                  height: 18,
                  borderRadius: 9,
                  overflow: 'hidden',
                  bgcolor: 'action.hover',
                }}
              >
                <Box
                  ref={barRef}
                  sx={{
                    height: '100%',
                    clipPath: 'inset(0 100% 0 0)',
                    background: 'linear-gradient(90deg, #2e7d32 0%, #2e7d32 60%, #f9a825 80%, #c62828 100%)',
                  }}
                />
                <Box
                  ref={peakRef}
                  sx={{ position: 'absolute', top: 0, bottom: 0, width: 3, bgcolor: 'text.primary', left: 0 }}
                />
              </Box>
              <Typography
                component="span"
                ref={dbRef}
                sx={{ fontFamily: MONO, width: '4.5rem', textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}
              >
                {FLOOR_DB} dB
              </Typography>
            </Stack>
            <Box
              component="canvas"
              ref={canvasRef}
              sx={{ width: '100%', height: 180, display: 'block', borderRadius: 2, bgcolor: 'action.hover' }}
            />
            <Alert severity={heard ? 'success' : 'info'} role="status">
              {heard
                ? t('Micro đang hoạt động — đã thu được âm thanh.')
                : t('Hãy nói thử vài câu. Nếu thanh đo không nhúc nhích, micro có thể đang bị tắt tiếng hoặc chọn nhầm thiết bị.')}
            </Alert>
          </Stack>
        </Section>
      )}

      {running && (
        <Section title={t('Ghi thử và nghe lại')}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
              <Button
                variant="contained"
                color="error"
                startIcon={<FiberManualRecordIcon />}
                disabled={recording > 0 || typeof MediaRecorder === 'undefined'}
                onClick={record}
              >
                {recording > 0
                  ? t('Đang ghi… {seconds} giây', { seconds: recording })
                  : t('Ghi {seconds} giây', { seconds: RECORD_SECONDS })}
              </Button>
              {recording > 0 && (
                <Button color="inherit" onClick={() => recorderRef.current?.stop()}>
                  {t('Dừng')}
                </Button>
              )}
            </Stack>
            {clip && <Box component="audio" controls src={clip} sx={{ width: '100%' }} />}
          </Stack>
        </Section>
      )}

      {info && (
        <Section title={t('Thông tin thiết bị')}>
          <Box
            component="dl"
            sx={{
              m: 0,
              display: 'grid',
              gridTemplateColumns: 'max-content minmax(0, 1fr)',
              columnGap: 3,
              rowGap: 1,
              '& dt': { color: 'text.secondary' },
              '& dd': { m: 0, fontFamily: MONO, overflowWrap: 'anywhere' },
            }}
          >
            <dt>{t('Tên')}</dt>
            <dd>{info.label || '—'}</dd>
            <dt>{t('Tần số lấy mẫu')}</dt>
            <dd>{info.sampleRate ? `${info.sampleRate} Hz` : '—'}</dd>
            <dt>{t('Số kênh')}</dt>
            <dd>
              {info.channelCount === undefined
                ? '—'
                : info.channelCount === 1
                  ? t('1 (mono)')
                  : t('{count} (stereo)', { count: info.channelCount })}
            </dd>
            {info.latency !== undefined && (
              <>
                <dt>{t('Độ trễ')}</dt>
                <dd>{`${(info.latency * 1000).toFixed(1)} ms`}</dd>
              </>
            )}
          </Box>
        </Section>
      )}
    </Stack>
  )
}
