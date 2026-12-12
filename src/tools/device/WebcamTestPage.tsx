import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera'
import StopIcon from '@mui/icons-material/Stop'
import VideocamIcon from '@mui/icons-material/Videocam'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'
import { deviceLabel, mediaErrorMessage, stopStream, useDevices } from './media.ts'

const RESOLUTIONS = [
  { id: 'auto', label: t('Tự động'), width: 0, height: 0 },
  { id: '480', label: '640 × 480 (VGA)', width: 640, height: 480 },
  { id: '720', label: '1280 × 720 (HD)', width: 1280, height: 720 },
  { id: '1080', label: '1920 × 1080 (Full HD)', width: 1920, height: 1080 },
  { id: '2160', label: '3840 × 2160 (4K)', width: 3840, height: 2160 },
] as const

type ResolutionId = (typeof RESOLUTIONS)[number]['id']

interface Stats {
  width: number
  height: number
  /** fps đo thực tế từ số khung hình hiển thị */
  measuredFps?: number
  settings: MediaTrackSettings
  label: string
}

export default function WebcamTestPage() {
  const { devices, refresh } = useDevices('videoinput')
  const [deviceId, setDeviceId] = useState('')
  const [resolution, setResolution] = useState<ResolutionId>('720')
  const [mirror, setMirror] = useState(true)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stop = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    setStream(null)
    setStats(null)
  }, [])

  const start = useCallback(
    async (id: string, res: ResolutionId) => {
      stop()
      setError('')
      setStarting(true)
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
        const r = RESOLUTIONS.find((x) => x.id === res)!
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            ...(id ? { deviceId: { exact: id } } : {}),
            ...(r.width ? { width: { ideal: r.width }, height: { ideal: r.height } } : {}),
          },
        })
        streamRef.current = s
        const did = s.getVideoTracks()[0]?.getSettings().deviceId
        if (did) setDeviceId(did)
        setStream(s)
        refresh()
      } catch (e) {
        setError(mediaErrorMessage(e, 'video'))
      } finally {
        setStarting(false)
      }
    },
    [refresh, stop],
  )

  useEffect(() => stop, [stop])

  // Gắn luồng vào <video> và đo fps thật
  useEffect(() => {
    const video = videoRef.current
    if (!stream || !video) return
    video.srcObject = stream
    void video.play().catch(() => {})
    const track = stream.getVideoTracks()[0]
    const settings = track?.getSettings() ?? {}
    let alive = true
    let frames = 0
    let since = performance.now()
    let fps: number | undefined
    const update = () =>
      setStats({
        width: video.videoWidth || settings.width || 0,
        height: video.videoHeight || settings.height || 0,
        measuredFps: fps,
        settings: track?.getSettings() ?? settings,
        label: track?.label ?? '',
      })
    const hasRvfc = 'requestVideoFrameCallback' in video
    const onFrame = () => {
      if (!alive) return
      frames++
      const now = performance.now()
      if (now - since >= 1000) {
        fps = (frames * 1000) / (now - since)
        frames = 0
        since = now
        update()
      }
      video.requestVideoFrameCallback(onFrame)
    }
    if (hasRvfc) video.requestVideoFrameCallback(onFrame)
    video.addEventListener('loadedmetadata', update)
    video.addEventListener('resize', update)
    const timer = hasRvfc ? undefined : setInterval(update, 1000)
    return () => {
      alive = false
      clearInterval(timer)
      video.removeEventListener('loadedmetadata', update)
      video.removeEventListener('resize', update)
      video.srcObject = null
    }
  }, [stream])

  const snapshot = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const g = canvas.getContext('2d')
    if (!g) return
    if (mirror) {
      g.translate(canvas.width, 0)
      g.scale(-1, 1)
    }
    g.drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `webcam-${new Date().toISOString().replace(/[:.]/g, '-')}.png`)
    }, 'image/png')
  }

  const running = stream !== null
  const s = stats?.settings
  const rows: [string, string][] = stats
    ? [
        [t('Tên'), stats.label || '—'],
        [t('Độ phân giải thực tế'), `${stats.width} × ${stats.height}`],
        [t('Khung hình/giây (đo được)'), stats.measuredFps ? stats.measuredFps.toFixed(1) : '—'],
        [t('Khung hình/giây (khai báo)'), s?.frameRate ? String(Math.round(s.frameRate * 10) / 10) : '—'],
        [t('Tỉ lệ khung hình'), s?.aspectRatio ? s.aspectRatio.toFixed(3) : stats.height ? (stats.width / stats.height).toFixed(3) : '—'],
        [t('Hướng camera'), s?.facingMode || '—'],
      ]
    : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra webcam')}
        description={t('Xem hình từ webcam, độ phân giải và số khung hình/giây thực tế, chụp thử một ảnh — trước khi vào họp online.')}
      />

      <Section>
        <Stack spacing={2}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 2fr) minmax(0, 1fr) auto' },
              alignItems: 'center',
            }}
          >
            <TextField
              select
              label={t('Camera')}
              value={devices.some((d) => d.deviceId === deviceId) ? deviceId : ''}
              onChange={(e) => {
                setDeviceId(e.target.value)
                if (running) void start(e.target.value, resolution)
              }}
              disabled={devices.length === 0}
            >
              {devices.length === 0 && <MenuItem value="">{t('Mặc định')}</MenuItem>}
              {devices.map((d, i) => (
                <MenuItem key={d.deviceId} value={d.deviceId}>
                  {deviceLabel(d, i, 'video')}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label={t('Độ phân giải mong muốn')}
              value={resolution}
              onChange={(e) => {
                const r = e.target.value as ResolutionId
                setResolution(r)
                if (running) void start(deviceId, r)
              }}
            >
              {RESOLUTIONS.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.label}
                </MenuItem>
              ))}
            </TextField>
            {running ? (
              <Button variant="outlined" color="inherit" size="large" startIcon={<StopIcon />} onClick={stop}>
                {t('Tắt camera')}
              </Button>
            ) : (
              <Button
                variant="contained"
                size="large"
                startIcon={<VideocamIcon />}
                disabled={starting}
                onClick={() => void start(deviceId, resolution)}
              >
                {t('Bật camera')}
              </Button>
            )}
          </Box>
          {error && <Alert severity="error">{error}</Alert>}
          {!running && !error && (
            <Typography variant="body2" color="text.secondary">
              {t('Bấm “Bật camera” và cho phép trình duyệt dùng camera. Hình ảnh chỉ hiển thị trên máy bạn, không được gửi đi đâu.')}
            </Typography>
          )}
        </Stack>
      </Section>

      {running && (
        <Section
          title={t('Xem trước')}
          action={
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <FormControlLabel
                control={<Switch checked={mirror} onChange={(e) => setMirror(e.target.checked)} />}
                label={t('Lật như gương')}
              />
              <Button variant="contained" startIcon={<PhotoCameraIcon />} onClick={snapshot}>
                {t('Chụp ảnh')}
              </Button>
            </Stack>
          }
        >
          <Box
            component="video"
            ref={videoRef}
            muted
            playsInline
            autoPlay
            sx={{
              display: 'block',
              width: '100%',
              maxHeight: '70vh',
              objectFit: 'contain',
              bgcolor: '#000',
              borderRadius: 2,
              transform: mirror ? 'scaleX(-1)' : 'none',
            }}
          />
        </Section>
      )}

      {stats && (
        <Section title={t('Thông số')}>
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
            {rows.map(([k, v]) => (
              <Box key={k} sx={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </Box>
            ))}
          </Box>
        </Section>
      )}
    </Stack>
  )
}
