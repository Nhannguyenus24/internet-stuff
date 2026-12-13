import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { deviceLabel, mediaErrorMessage, stopStream, useDevices } from '../device/media.ts'
import { renameWith } from '../media/ffmpeg.ts'
import { JobStatus, ResultCard } from '../media/parts.tsx'
import { useJob } from '../media/useJob.ts'
import { clock, extForMime, fixInfiniteDuration, pickMime, stamp, Stopwatch, workerTicker } from './recorder.ts'

type Phase = 'idle' | 'countdown' | 'recording' | 'paused'
type Corner = 'br' | 'bl' | 'tr' | 'tl'
type CamSize = 's' | 'm' | 'l'
type Quality = 'low' | 'medium' | 'high'

const MIMES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
]
/** bit/giây cho hình */
const BITRATE: Record<Quality, number> = { low: 1_500_000, medium: 4_000_000, high: 8_000_000 }
/** Chiều rộng ảnh webcam theo phần cạnh dài của khung hình */
const CAM_WIDTH: Record<CamSize, number> = { s: 0.12, m: 0.17, l: 0.23 }
/** Cạnh dài tối đa khi phải ghép webcam lên màn hình (vẽ lại từng khung hình tốn CPU) */
const MAX_COMPOSITE = 1920

interface Recording {
  url: string
  blob: Blob
  mime: string
  name: string
  ms: number
}

const supported = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getDisplayMedia &&
  typeof MediaRecorder !== 'undefined'

/** Ghép màn hình + webcam lên canvas; trả về track hình của canvas. */
async function composite(
  screen: MediaStreamTrack,
  cam: MediaStreamTrack,
  opts: { corner: Corner; size: CamSize; circle: boolean; fps: number },
): Promise<{ track: MediaStreamTrack; stop: () => void }> {
  const play = async (track: MediaStreamTrack) => {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.srcObject = new MediaStream([track])
    await v.play()
    return v
  }
  const sv = await play(screen)
  const cv = await play(cam)
  const sw = sv.videoWidth || 1280
  const sh = sv.videoHeight || 720
  const k = Math.min(1, MAX_COMPOSITE / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((sw * k) / 2) * 2
  canvas.height = Math.round((sh * k) / 2) * 2
  const g = canvas.getContext('2d')!

  const draw = () => {
    const W = canvas.width
    const H = canvas.height
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    // Cửa sổ được quay có thể đổi kích thước giữa chừng: vẽ vừa khung, giữ tỉ lệ
    const vw = sv.videoWidth || W
    const vh = sv.videoHeight || H
    const s = Math.min(W / vw, H / vh)
    g.drawImage(sv, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s)

    const cw = cv.videoWidth
    const ch = cv.videoHeight
    if (!cw || !ch) return
    const boxW = Math.round(Math.max(W, H) * CAM_WIDTH[opts.size])
    const boxH = opts.circle ? boxW : Math.round((boxW * ch) / cw)
    const m = Math.round(Math.min(W, H) * 0.03)
    const x = opts.corner.endsWith('l') ? m : W - m - boxW
    const y = opts.corner.startsWith('t') ? m : H - m - boxH
    // Cắt giữa ảnh webcam cho vừa khung (tròn thì cắt vuông)
    const srcAspect = boxW / boxH
    let sx = 0
    let sy = 0
    let sW = cw
    let sH = ch
    if (cw / ch > srcAspect) {
      sW = ch * srcAspect
      sx = (cw - sW) / 2
    } else {
      sH = cw / srcAspect
      sy = (ch - sH) / 2
    }
    g.save()
    g.beginPath()
    if (opts.circle) g.arc(x + boxW / 2, y + boxH / 2, boxW / 2, 0, Math.PI * 2)
    else g.roundRect(x, y, boxW, boxH, Math.round(boxW * 0.05))
    g.clip()
    // Lật gương cho tự nhiên như khi soi gương
    g.translate(x + boxW, y)
    g.scale(-1, 1)
    g.drawImage(cv, sx, sy, sW, sH, 0, 0, boxW, boxH)
    g.restore()
    g.lineWidth = Math.max(2, boxW * 0.015)
    g.strokeStyle = 'rgba(255,255,255,0.9)'
    g.beginPath()
    if (opts.circle) g.arc(x + boxW / 2, y + boxH / 2, boxW / 2, 0, Math.PI * 2)
    else g.roundRect(x, y, boxW, boxH, Math.round(boxW * 0.05))
    g.stroke()
  }
  draw()
  const stopTicker = workerTicker(1000 / opts.fps, draw)
  const track = canvas.captureStream(opts.fps).getVideoTracks()[0]
  return {
    track,
    stop: () => {
      stopTicker()
      track.stop()
      sv.srcObject = null
      cv.srcObject = null
    },
  }
}

export default function ScreenRecorderPage() {
  const [systemAudio, setSystemAudio] = useState(true)
  const [mic, setMic] = useState(false)
  const [micId, setMicId] = useState('')
  const [cam, setCam] = useState(false)
  const [camId, setCamId] = useState('')
  const [corner, setCorner] = useState<Corner>('br')
  const [camSize, setCamSize] = useState<CamSize>('m')
  const [circle, setCircle] = useState(true)
  const [countdown, setCountdown] = useState(3)
  const [fps, setFps] = useState(30)
  const [quality, setQuality] = useState<Quality>('medium')

  const [phase, setPhase] = useState<Phase>('idle')
  const [left, setLeft] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [rec, setRec] = useState<Recording | null>(null)
  const [live, setLive] = useState<MediaStream | null>(null)

  const mics = useDevices('audioinput')
  const cams = useDevices('videoinput')
  const job = useJob()

  const recorderRef = useRef<MediaRecorder | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const watch = useRef(new Stopwatch())
  const countdownTimer = useRef(0)
  const recUrl = useRef<string | null>(null)
  const liveRef = useRef<HTMLVideoElement | null>(null)

  const teardown = useCallback(() => {
    clearInterval(countdownTimer.current)
    cleanupRef.current?.()
    cleanupRef.current = null
    setLive(null)
  }, [])

  useEffect(
    () => () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.ondataavailable = null
        recorderRef.current.onstop = null
        recorderRef.current.stop()
      }
      teardown()
      if (recUrl.current) URL.revokeObjectURL(recUrl.current)
    },
    [teardown],
  )

  // Đồng hồ hiển thị
  useEffect(() => {
    if (phase !== 'recording' && phase !== 'paused') return
    const id = setInterval(() => setElapsed(watch.current.ms), 250)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (liveRef.current) liveRef.current.srcObject = live
  }, [live])

  const stop = useCallback(() => {
    const r = recorderRef.current
    if (r && r.state !== 'inactive') r.stop()
    else {
      teardown()
      setPhase('idle')
    }
  }, [teardown])

  const start = async () => {
    setError('')
    setWarning('')
    job.reset()
    const owned: MediaStream[] = []
    const cleanups: (() => void)[] = []
    const cleanup = () => {
      cleanups.forEach((f) => f())
      owned.forEach(stopStream)
    }
    try {
      let display: MediaStream
      try {
        display = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: fps } },
          audio: systemAudio,
          // Tuỳ chọn riêng của Chrome: cho phép chọn âm thanh hệ thống / đổi nguồn giữa chừng
          ...({ systemAudio: 'include', surfaceSwitching: 'include' } as object),
        } as DisplayMediaStreamOptions)
      } catch (e) {
        if (e instanceof DOMException && e.name === 'NotAllowedError') {
          setWarning(t('Bạn chưa chọn màn hình, cửa sổ hoặc thẻ nào để quay.'))
          return
        }
        throw e
      }
      owned.push(display)
      const screenTrack = display.getVideoTracks()[0]
      const notes: string[] = []
      if (systemAudio && display.getAudioTracks().length === 0) {
        notes.push(t('Không thu được âm thanh hệ thống — hãy tích “Chia sẻ âm thanh” trong hộp thoại chọn màn hình (Chrome/Edge; quay cả màn hình chỉ có trên Windows/ChromeOS, trên macOS chỉ thu được tiếng của một thẻ).'))
      }

      let micStream: MediaStream | null = null
      if (mic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: { ...(micId ? { deviceId: { exact: micId } } : {}), echoCancellation: true, noiseSuppression: true },
          })
          owned.push(micStream)
          mics.refresh()
        } catch (e) {
          notes.push(t('Không bật được micro: {error}', { error: mediaErrorMessage(e, 'audio') }))
        }
      }

      let videoTrack = screenTrack
      if (cam) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { ...(camId ? { deviceId: { exact: camId } } : {}), width: { ideal: 640 }, height: { ideal: 480 } },
          })
          owned.push(camStream)
          cams.refresh()
          const comp = await composite(screenTrack, camStream.getVideoTracks()[0], { corner, size: camSize, circle, fps })
          cleanups.push(comp.stop)
          videoTrack = comp.track
        } catch (e) {
          notes.push(t('Không bật được webcam: {error}', { error: mediaErrorMessage(e, 'video') }))
        }
      }

      // Trộn âm thanh hệ thống + micro thành một track
      const audioTracks = [...display.getAudioTracks(), ...(micStream?.getAudioTracks() ?? [])]
      let audioTrack: MediaStreamTrack | null = null
      if (audioTracks.length === 1) audioTrack = audioTracks[0]
      else if (audioTracks.length > 1) {
        const ctx = new AudioContext()
        const dest = ctx.createMediaStreamDestination()
        for (const tr of audioTracks) ctx.createMediaStreamSource(new MediaStream([tr])).connect(dest)
        audioTrack = dest.stream.getAudioTracks()[0]
        cleanups.push(() => void ctx.close())
      }
      if (notes.length) setWarning(notes.join(' '))

      const stream = new MediaStream([videoTrack, ...(audioTrack ? [audioTrack] : [])])
      cleanupRef.current = cleanup
      setLive(new MediaStream([videoTrack]))
      // Người dùng bấm "Dừng chia sẻ" của trình duyệt
      screenTrack.addEventListener('ended', stop)

      const begin = () => {
        const mime = pickMime(MIMES)
        const r = new MediaRecorder(stream, {
          ...(mime ? { mimeType: mime } : {}),
          videoBitsPerSecond: BITRATE[quality],
          audioBitsPerSecond: 128_000,
        })
        const chunks: Blob[] = []
        r.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data)
        }
        r.onstop = () => {
          watch.current.pause()
          const ms = watch.current.ms
          teardown()
          setPhase('idle')
          recorderRef.current = null
          if (chunks.length === 0) return
          const type = (r.mimeType || mime || 'video/webm').split(';')[0]
          const blob = new Blob(chunks, { type })
          if (recUrl.current) URL.revokeObjectURL(recUrl.current)
          const url = URL.createObjectURL(blob)
          recUrl.current = url
          setRec({ url, blob, mime: type, name: `quay-man-hinh-${stamp()}.${extForMime(type)}`, ms })
        }
        recorderRef.current = r
        r.start(1000)
        watch.current.start()
        setElapsed(0)
        setPhase('recording')
      }

      if (countdown > 0) {
        let n = countdown
        setLeft(n)
        setPhase('countdown')
        countdownTimer.current = window.setInterval(() => {
          n -= 1
          if (n <= 0) {
            clearInterval(countdownTimer.current)
            if (screenTrack.readyState === 'live') begin()
          } else setLeft(n)
        }, 1000)
      } else begin()
    } catch (e) {
      cleanup()
      cleanupRef.current = null
      setLive(null)
      setPhase('idle')
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const pause = () => {
    const r = recorderRef.current
    if (r?.state === 'recording') {
      r.pause()
      watch.current.pause()
      setPhase('paused')
    } else if (r?.state === 'paused') {
      r.resume()
      watch.current.resume()
      setPhase('recording')
    }
  }

  const toMp4 = () => {
    if (!rec) return
    const file = new File([rec.blob], rec.name, { type: rec.mime })
    void job.run(file, ({ input, info }) => ({
      commands: [
        [
          '-i', input,
          '-map', '0:v:0', '-map', '0:a:0?',
          '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
          ...(info.audio ? ['-c:a', 'aac', '-b:a', '128k'] : []),
          '-movflags', '+faststart',
          'out.mp4',
        ],
      ],
      outputs: [{ name: 'out.mp4', mime: 'video/mp4', downloadName: renameWith(rec.name, 'mp4') }],
      totalSeconds: info.duration || rec.ms / 1000,
    }))
  }

  const active = phase !== 'idle'

  if (!supported()) {
    return (
      <Stack spacing={3}>
        <ToolHeader title={t('Quay màn hình')} description={t('Quay màn hình, cửa sổ hoặc một thẻ trình duyệt kèm tiếng và webcam, tải về WebM hoặc MP4.')} />
        <Alert severity="warning">
          {t('Trình duyệt này không cho trang web quay màn hình. Điện thoại và máy tính bảng (iPhone, iPad, Android) đều chưa hỗ trợ — hãy dùng Chrome, Edge, Firefox hoặc Safari trên máy tính.')}
        </Alert>
      </Stack>
    )
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Quay màn hình')}
        description={t('Quay màn hình, cửa sổ hoặc một thẻ trình duyệt kèm âm thanh hệ thống, giọng nói qua micro và hình webcam ở góc. Tạm dừng được, tải về WebM hoặc đổi sang MP4.')}
        note={t('Quay và lưu ngay trên máy bạn — video không được tải lên đâu cả.')}
      />

      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2.5}>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Switch checked={systemAudio} disabled={active} onChange={(e) => setSystemAudio(e.target.checked)} />}
              label={t('Âm thanh hệ thống / thẻ')}
            />
            <FormControlLabel
              control={<Switch checked={mic} disabled={active} onChange={(e) => setMic(e.target.checked)} />}
              label={t('Micro')}
            />
            <FormControlLabel
              control={<Switch checked={cam} disabled={active} onChange={(e) => setCam(e.target.checked)} />}
              label={t('Webcam ở góc')}
            />
          </Stack>

          {(mic || cam) && (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
              {mic && (
                <TextField
                  select
                  size="small"
                  label={t('Micro')}
                  value={mics.devices.some((d) => d.deviceId === micId) ? micId : ''}
                  disabled={active}
                  onChange={(e) => setMicId(e.target.value)}
                >
                  <MenuItem value="">{t('Mặc định')}</MenuItem>
                  {mics.devices.map((d, i) => (
                    <MenuItem key={d.deviceId} value={d.deviceId}>
                      {deviceLabel(d, i, 'audio')}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {cam && (
                <TextField
                  select
                  size="small"
                  label={t('Camera')}
                  value={cams.devices.some((d) => d.deviceId === camId) ? camId : ''}
                  disabled={active}
                  onChange={(e) => setCamId(e.target.value)}
                >
                  <MenuItem value="">{t('Mặc định')}</MenuItem>
                  {cams.devices.map((d, i) => (
                    <MenuItem key={d.deviceId} value={d.deviceId}>
                      {deviceLabel(d, i, 'video')}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Box>
          )}

          {cam && (
            <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={corner}
                disabled={active}
                onChange={(_, v: Corner | null) => v && setCorner(v)}
                aria-label={t('Góc đặt webcam')}
              >
                <ToggleButton value="tl">{t('↖ Trên trái')}</ToggleButton>
                <ToggleButton value="tr">{t('↗ Trên phải')}</ToggleButton>
                <ToggleButton value="bl">{t('↙ Dưới trái')}</ToggleButton>
                <ToggleButton value="br">{t('↘ Dưới phải')}</ToggleButton>
              </ToggleButtonGroup>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={camSize}
                disabled={active}
                onChange={(_, v: CamSize | null) => v && setCamSize(v)}
                aria-label={t('Cỡ webcam')}
              >
                <ToggleButton value="s">{t('Nhỏ')}</ToggleButton>
                <ToggleButton value="m">{t('Vừa')}</ToggleButton>
                <ToggleButton value="l">{t('Lớn')}</ToggleButton>
              </ToggleButtonGroup>
              <FormControlLabel
                control={<Switch checked={circle} disabled={active} onChange={(e) => setCircle(e.target.checked)} />}
                label={t('Khung tròn')}
              />
            </Stack>
          )}

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' } }}>
            <TextField select size="small" label={t('Đếm ngược')} value={countdown} disabled={active} onChange={(e) => setCountdown(Number(e.target.value))}>
              <MenuItem value={0}>{t('Không đếm ngược')}</MenuItem>
              {[3, 5, 10].map((n) => (
                <MenuItem key={n} value={n}>
                  {t('{count} giây', { count: n })}
                </MenuItem>
              ))}
            </TextField>
            <TextField select size="small" label={t('Khung hình/giây')} value={fps} disabled={active} onChange={(e) => setFps(Number(e.target.value))}>
              <MenuItem value={15}>{t('15 fps (slide, tài liệu)')}</MenuItem>
              <MenuItem value={30}>30 fps</MenuItem>
              <MenuItem value={60}>{t('60 fps (game, cuộn mượt)')}</MenuItem>
            </TextField>
            <TextField select size="small" label={t('Chất lượng')} value={quality} disabled={active} onChange={(e) => setQuality(e.target.value as Quality)}>
              <MenuItem value="low">{t('Thấp — file nhỏ (~11 MB/phút)')}</MenuItem>
              <MenuItem value="medium">{t('Vừa (~30 MB/phút)')}</MenuItem>
              <MenuItem value="high">{t('Cao (~60 MB/phút)')}</MenuItem>
            </TextField>
          </Box>

          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            {phase === 'idle' ? (
              <Button variant="contained" color="error" size="large" startIcon={<FiberManualRecordIcon />} onClick={() => void start()}>
                {t('Bắt đầu quay')}
              </Button>
            ) : (
              <>
                {phase !== 'countdown' && (
                  <Button variant="outlined" size="large" startIcon={phase === 'paused' ? <PlayArrowIcon /> : <PauseIcon />} onClick={pause}>
                    {phase === 'paused' ? t('Quay tiếp') : t('Tạm dừng')}
                  </Button>
                )}
                <Button variant="contained" color="inherit" size="large" startIcon={<StopIcon />} onClick={stop}>
                  {phase === 'countdown' ? t('Huỷ') : t('Dừng và lưu')}
                </Button>
              </>
            )}
            {(phase === 'recording' || phase === 'paused') && (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="timer" aria-live="off">
                <FiberManualRecordIcon
                  fontSize="small"
                  sx={{
                    color: phase === 'paused' ? 'text.disabled' : 'error.main',
                    animation: phase === 'recording' ? 'mmBlink 1s steps(2, start) infinite' : 'none',
                    '@keyframes mmBlink': { to: { visibility: 'hidden' } },
                  }}
                />
                <Typography sx={{ fontFamily: MONO, fontSize: '1.25rem', fontVariantNumeric: 'tabular-nums' }}>{clock(elapsed)}</Typography>
                {phase === 'paused' && (
                  <Typography variant="body2" color="text.secondary">
                    {t('Đang tạm dừng')}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>

          {error && <Alert severity="error">{error}</Alert>}
          {warning && <Alert severity="warning">{warning}</Alert>}
          {phase === 'idle' && !rec && !error && (
            <Typography variant="body2" color="text.secondary">
              {t('Bấm “Bắt đầu quay”, chọn màn hình / cửa sổ / thẻ cần quay trong hộp thoại của trình duyệt. Muốn dừng, quay lại thẻ này hoặc bấm “Dừng chia sẻ” trên thanh của trình duyệt.')}
            </Typography>
          )}
        </Stack>
      </Section>

      {active && (
        <Paper variant="outlined" sx={{ p: 2, position: 'relative' }}>
          <Box
            component="video"
            ref={liveRef}
            autoPlay
            muted
            playsInline
            sx={{ display: 'block', width: '100%', maxHeight: 360, borderRadius: 1, bgcolor: 'black' }}
          />
          {phase === 'countdown' && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'rgba(0,0,0,0.55)',
                color: '#fff',
                borderRadius: 1,
              }}
            >
              <Typography sx={{ fontSize: '6rem', fontWeight: 700, lineHeight: 1 }} aria-live="assertive">
                {left}
              </Typography>
            </Box>
          )}
        </Paper>
      )}

      {rec && phase === 'idle' && (
        <Section title={t('Bản quay')}>
          <Stack spacing={2}>
            <Box
              component="video"
              src={rec.url}
              controls
              playsInline
              onLoadedMetadata={(e: { currentTarget: HTMLVideoElement }) => fixInfiniteDuration(e.currentTarget)}
              sx={{ width: '100%', maxHeight: 420, borderRadius: 1, bgcolor: 'black' }}
            />
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography noWrap title={rec.name} sx={{ fontWeight: 500 }}>
                  {rec.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {clock(rec.ms)} · {formatBytes(rec.blob.size)}
                </Typography>
              </Box>
              <Button component="a" href={rec.url} download={rec.name} variant="contained" startIcon={<DownloadIcon />}>
                {t('Tải về {format}', { format: extForMime(rec.mime).toUpperCase() })}
              </Button>
              {!rec.mime.includes('mp4') && job.state.status !== 'running' && (
                <Button variant="outlined" onClick={toMp4}>
                  {t('Đổi sang MP4')}
                </Button>
              )}
            </Stack>
            {!rec.mime.includes('mp4') && (
              <Typography variant="caption" color="text.secondary">
                {t('WebM xem được trên Chrome, Firefox, Edge, VLC và tải lên YouTube được. Cần gửi qua Zalo, iPhone hay chỉnh sửa trong phần mềm dựng phim thì đổi sang MP4 (mã hoá lại ngay trong trình duyệt nên mất một lúc).')}
              </Typography>
            )}
          </Stack>
        </Section>
      )}

      <JobStatus state={job.state} onCancel={job.cancel} />
      {job.state.status === 'done' && job.state.results.map((r) => <ResultCard key={r.url} result={r} originalSize={rec?.blob.size} />)}
    </Stack>
  )
}
