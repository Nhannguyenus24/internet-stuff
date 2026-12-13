import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { deviceLabel, mediaErrorMessage, stopStream, useDevices } from '../device/media.ts'
import { isBusy, MediaError, runJob } from '../media/ffmpeg.ts'
import { clock, encodeWav, extForMime, fixInfiniteDuration, pickMime, stamp, Stopwatch } from './recorder.ts'

type Phase = 'idle' | 'recording' | 'paused'
type Processing = { echoCancellation: boolean; noiseSuppression: boolean; autoGainControl: boolean }

const MIMES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm']
const FLOOR_DB = -60

const PROCESSING: { key: keyof Processing; label: string }[] = [
  { key: 'noiseSuppression', label: t('Lọc tiếng ồn') },
  { key: 'echoCancellation', label: t('Khử tiếng vọng') },
  { key: 'autoGainControl', label: t('Tự chỉnh âm lượng') },
]

interface Take {
  id: number
  name: string
  blob: Blob
  url: string
  mime: string
  ms: number
  /** Đang đổi định dạng: tên định dạng + tiến độ 0–1 */
  busy?: { format: string; progress: number }
  error?: string
}

let nextId = 1

export default function VoiceRecorderPage() {
  const theme = useTheme()
  const { devices, refresh } = useDevices('audioinput')
  const [deviceId, setDeviceId] = useState('')
  const [processing, setProcessing] = useState<Processing>({
    echoCancellation: false,
    noiseSuppression: true,
    autoGainControl: true,
  })
  const [phase, setPhase] = useState<Phase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [takes, setTakes] = useState<Take[]>([])
  const [stream, setStream] = useState<MediaStream | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const watch = useRef(new Stopwatch())
  const takesRef = useRef<Take[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const pausedRef = useRef(false)

  useEffect(() => {
    takesRef.current = takes
  }, [takes])

  const release = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    setStream(null)
  }, [])

  useEffect(
    () => () => {
      const r = recorderRef.current
      if (r && r.state !== 'inactive') {
        r.onstop = null
        r.stop()
      }
      release()
      takesRef.current.forEach((tk) => URL.revokeObjectURL(tk.url))
    },
    [release],
  )

  useEffect(() => {
    if (phase === 'idle') return
    const id = setInterval(() => setElapsed(watch.current.ms), 200)
    return () => clearInterval(id)
  }, [phase])

  // Mức âm + dạng sóng cuộn theo thời gian
  useEffect(() => {
    if (!stream) return
    const ctx = new AudioContext()
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    source.connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    const history: number[] = []
    const accent = theme.palette.error.main
    const muted = theme.palette.text.disabled
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      analyser.getFloatTimeDomainData(buf)
      let sum = 0
      let peak = 0
      for (const v of buf) {
        sum += v * v
        peak = Math.max(peak, Math.abs(v))
      }
      const db = Math.max(FLOOR_DB, 20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-8))
      if (barRef.current) barRef.current.style.clipPath = `inset(0 ${100 - ((db - FLOOR_DB) / -FLOOR_DB) * 100}% 0 0)`
      if (!pausedRef.current) history.push(peak)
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
      const step = 3
      const n = Math.floor(w / step)
      if (history.length > n) history.splice(0, history.length - n)
      g.fillStyle = pausedRef.current ? muted : accent
      history.forEach((p, i) => {
        // Thang căn bậc hai cho tiếng nhỏ vẫn thấy rõ
        const bh = Math.max(1, Math.sqrt(Math.min(1, p)) * h * 0.95)
        g.fillRect(w - (history.length - i) * step, (h - bh) / 2, step - 1, bh)
      })
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      source.disconnect()
      void ctx.close()
    }
  }, [stream, theme])

  const start = async () => {
    setError('')
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(t('Trình duyệt này không hỗ trợ ghi âm.'))
      return
    }
    let s: MediaStream
    try {
      s = await navigator.mediaDevices.getUserMedia({
        audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), ...processing, channelCount: { ideal: 1 } },
      })
    } catch (e) {
      setError(mediaErrorMessage(e, 'audio'))
      return
    }
    streamRef.current = s
    setStream(s)
    refresh()
    const id = s.getAudioTracks()[0]?.getSettings().deviceId
    if (id) setDeviceId(id)

    const mime = pickMime(MIMES)
    const r = new MediaRecorder(s, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 128_000 })
    const chunks: Blob[] = []
    r.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    r.onstop = () => {
      watch.current.pause()
      const ms = watch.current.ms
      release()
      recorderRef.current = null
      pausedRef.current = false
      setPhase('idle')
      if (chunks.length === 0) return
      const type = (r.mimeType || mime || 'audio/webm').split(';')[0]
      const blob = new Blob(chunks, { type })
      const n = nextId++
      setTakes((list) => [
        { id: n, name: t('Ghi âm {n} — {time}', { n, time: stamp().slice(9).replace(/(\d\d)(\d\d)(\d\d)/, '$1:$2:$3') }), blob, url: URL.createObjectURL(blob), mime: type, ms },
        ...list,
      ])
    }
    recorderRef.current = r
    r.start(1000)
    watch.current.start()
    pausedRef.current = false
    setElapsed(0)
    setPhase('recording')
  }

  const stop = () => {
    const r = recorderRef.current
    if (r && r.state !== 'inactive') r.stop()
  }

  const pause = () => {
    const r = recorderRef.current
    if (r?.state === 'recording') {
      r.pause()
      watch.current.pause()
      pausedRef.current = true
      setPhase('paused')
    } else if (r?.state === 'paused') {
      r.resume()
      watch.current.resume()
      pausedRef.current = false
      setPhase('recording')
    }
  }

  const update = (id: number, patch: Partial<Take>) => setTakes((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)))

  const fileBase = (tk: Take) => tk.name.replace(/[\\/:*?"<>|]+/g, '-').trim() || `ghi-am-${tk.id}`

  const saveWav = async (tk: Take) => {
    update(tk.id, { busy: { format: 'WAV', progress: 0 }, error: undefined })
    const ctx = new AudioContext()
    try {
      const audio = await ctx.decodeAudioData(await tk.blob.arrayBuffer())
      downloadBlob(encodeWav(audio), `${fileBase(tk)}.wav`)
      update(tk.id, { busy: undefined })
    } catch {
      update(tk.id, { busy: undefined, error: t('Trình duyệt không giải mã được bản ghi này để xuất WAV.') })
    } finally {
      void ctx.close()
    }
  }

  const saveMp3 = async (tk: Take) => {
    update(tk.id, { busy: { format: 'MP3', progress: 0 }, error: undefined })
    try {
      const file = new File([tk.blob], `take.${extForMime(tk.mime)}`, { type: tk.mime })
      const [out] = await runJob(
        file,
        ({ input, info }) => ({
          commands: [['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', '160k', 'out.mp3']],
          outputs: [{ name: 'out.mp3', mime: 'audio/mpeg', downloadName: `${fileBase(tk)}.mp3` }],
          totalSeconds: info.duration || tk.ms / 1000,
        }),
        { onProgress: (progress) => update(tk.id, { busy: { format: 'MP3', progress } }) },
      )
      downloadBlob(out.blob, `${fileBase(tk)}.mp3`)
      update(tk.id, { busy: undefined })
    } catch (e) {
      update(tk.id, {
        busy: undefined,
        error: e instanceof MediaError || e instanceof Error ? e.message : String(e),
      })
    }
  }

  const remove = (tk: Take) => {
    URL.revokeObjectURL(tk.url)
    setTakes((list) => list.filter((x) => x.id !== tk.id))
  }

  const recording = phase !== 'idle'
  const anyBusy = takes.some((x) => x.busy)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ghi âm')}
        description={t('Ghi âm giọng nói bằng micro ngay trên trình duyệt: chọn micro, xem mức âm trực tiếp, tạm dừng, ghi nhiều bản rồi nghe lại và tải về WebM/OGG, MP3 hoặc WAV.')}
        note={t('Ghi và lưu ngay trên máy bạn — âm thanh không được tải lên đâu cả.')}
      />

      <Section>
        <Stack spacing={2.5}>
          <TextField
            select
            size="small"
            label={t('Micro')}
            value={devices.some((d) => d.deviceId === deviceId) ? deviceId : ''}
            disabled={recording}
            onChange={(e) => setDeviceId(e.target.value)}
          >
            <MenuItem value="">{t('Mặc định')}</MenuItem>
            {devices.map((d, i) => (
              <MenuItem key={d.deviceId} value={d.deviceId}>
                {deviceLabel(d, i, 'audio')}
              </MenuItem>
            ))}
          </TextField>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            {PROCESSING.map((p) => (
              <FormControlLabel
                key={p.key}
                control={
                  <Switch
                    checked={processing[p.key]}
                    disabled={recording}
                    onChange={(e) => setProcessing({ ...processing, [p.key]: e.target.checked })}
                  />
                }
                label={p.label}
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            {!recording ? (
              <Button variant="contained" color="error" size="large" startIcon={<FiberManualRecordIcon />} onClick={() => void start()}>
                {t('Ghi âm')}
              </Button>
            ) : (
              <>
                <Button variant="outlined" size="large" startIcon={phase === 'paused' ? <PlayArrowIcon /> : <PauseIcon />} onClick={pause}>
                  {phase === 'paused' ? t('Ghi tiếp') : t('Tạm dừng')}
                </Button>
                <Button variant="contained" color="inherit" size="large" startIcon={<StopIcon />} onClick={stop}>
                  {t('Dừng')}
                </Button>
              </>
            )}
            <Typography
              role="timer"
              sx={{ fontFamily: MONO, fontSize: '1.5rem', fontVariantNumeric: 'tabular-nums', color: recording ? 'text.primary' : 'text.disabled' }}
            >
              {clock(recording ? elapsed : 0)}
            </Typography>
            {phase === 'paused' && (
              <Typography variant="body2" color="text.secondary">
                {t('Đang tạm dừng')}
              </Typography>
            )}
          </Stack>

          {recording && (
            <Stack spacing={1.5}>
              <Box sx={{ position: 'relative', height: 10, borderRadius: 5, overflow: 'hidden', bgcolor: 'action.hover' }} dir="ltr">
                <Box
                  ref={barRef}
                  sx={{
                    height: '100%',
                    clipPath: 'inset(0 100% 0 0)',
                    background: 'linear-gradient(90deg, #2e7d32 0%, #2e7d32 60%, #f9a825 80%, #c62828 100%)',
                  }}
                />
              </Box>
              <Box
                component="canvas"
                ref={canvasRef}
                dir="ltr"
                sx={{ width: '100%', height: 120, display: 'block', borderRadius: 2, bgcolor: 'action.hover' }}
              />
            </Stack>
          )}

          {error && <Alert severity="error">{error}</Alert>}
          {!recording && takes.length === 0 && !error && (
            <Typography variant="body2" color="text.secondary">
              {t('Bấm “Ghi âm” và cho phép trình duyệt dùng micro. Micro chỉ bật trong lúc ghi.')}
            </Typography>
          )}
        </Stack>
      </Section>

      {takes.length > 0 && (
        <Section title={t('Các bản ghi ({count})', { count: takes.length })}>
          <Stack spacing={1.5}>
            {takes.map((tk) => (
              <Paper key={tk.id} variant="outlined" sx={{ p: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <InputBase
                      value={tk.name}
                      onChange={(e) => update(tk.id, { name: e.target.value })}
                      inputProps={{ 'aria-label': t('Tên bản ghi') }}
                      sx={{ flexGrow: 1, minWidth: 0, fontWeight: 500 }}
                    />
                    <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                      {clock(tk.ms)} · {formatBytes(tk.blob.size)}
                    </Typography>
                    <Tooltip title={t('Xoá bản ghi')}>
                      <span>
                        <IconButton size="small" disabled={!!tk.busy} onClick={() => remove(tk)} aria-label={t('Xoá bản ghi')}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                  <Box
                    component="audio"
                    controls
                    src={tk.url}
                    preload="metadata"
                    onLoadedMetadata={(e: { currentTarget: HTMLAudioElement }) => fixInfiniteDuration(e.currentTarget)}
                    sx={{ width: '100%' }}
                  />
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<DownloadIcon />}
                      onClick={() => downloadBlob(tk.blob, `${fileBase(tk)}.${extForMime(tk.mime)}`)}
                    >
                      {extForMime(tk.mime).toUpperCase()}
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<DownloadIcon />} disabled={!!tk.busy || anyBusy || isBusy()} onClick={() => void saveMp3(tk)}>
                      MP3
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<DownloadIcon />} disabled={!!tk.busy} onClick={() => void saveWav(tk)}>
                      WAV
                    </Button>
                  </Stack>
                  {tk.busy && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        {tk.busy.format === 'MP3' && tk.busy.progress === 0
                          ? t('Đang nạp bộ xử lý (khoảng 32 MB, chỉ tải ở lần đầu)…')
                          : t('Đang tạo {format}…', { format: tk.busy.format })}
                      </Typography>
                      <LinearProgress
                        variant={tk.busy.progress > 0 ? 'determinate' : 'indeterminate'}
                        value={tk.busy.progress * 100}
                        sx={{ borderRadius: 1 }}
                      />
                    </Box>
                  )}
                  {tk.error && <Alert severity="error">{tk.error}</Alert>}
                </Stack>
              </Paper>
            ))}
            <Typography variant="caption" color="text.secondary">
              {t('Các bản ghi chỉ nằm trong thẻ này — đóng thẻ hoặc tải lại trang là mất, nhớ tải về những bản cần giữ. WebM/OGG nhỏ và nghe tốt trên trình duyệt; MP3 mở được ở mọi nơi; WAV không nén, hợp để chỉnh sửa.')}
            </Typography>
          </Stack>
        </Section>
      )}
    </Stack>
  )
}
