import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import Typography from '@mui/material/Typography'
import FlipIcon from '@mui/icons-material/Flip'
import RotateLeftIcon from '@mui/icons-material/RotateLeft'
import RotateRightIcon from '@mui/icons-material/RotateRight'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { PlanError, renameWith } from '../media/ffmpeg.ts'
import { VIDEO_ACCEPT } from '../media/accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard } from '../media/parts.tsx'
import { formatTime } from '../media/time.ts'
import { useJob } from '../media/useJob.ts'
import { buildSpeedArgs, isIdentity, onlyMute, type Rotation, type SpeedOptions } from './speed.ts'

/** Các nấc tốc độ trên thanh trượt */
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
const COPY_EXT = /\.(mp4|m4v|mov|mkv|webm)$/i

export default function VideoSpeedPage() {
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState(0)
  const [opts, setOpts] = useState<SpeedOptions>({ speed: 1, rotate: 0, flipH: false, flipV: false, mute: false })
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const set = (patch: Partial<SpeedOptions>) => {
    reset()
    setOpts((o) => ({ ...o, ...patch }))
  }

  // Xem trước ngay trên thẻ video: tốc độ phát, xoay/lật bằng CSS, tắt tiếng
  useEffect(() => {
    const el = mediaRef.current
    if (!(el instanceof HTMLVideoElement)) return
    el.playbackRate = opts.speed
    el.preservesPitch = true
    el.muted = opts.mute
    const quarter = opts.rotate % 180 !== 0
    // Xoay 90° thì khung hình nằm ngang thành dọc: thu nhỏ để vẫn lọt khung xem trước
    const fit = quarter && el.clientWidth > 0 ? Math.min(1, el.clientHeight / el.clientWidth) : 1
    // CSS áp dụng từ phải sang trái: xoay trước rồi mới lật, đúng thứ tự bộ lọc khi xuất (videoFilters)
    el.style.transform = `scale(${(opts.flipH ? -1 : 1) * fit}, ${(opts.flipV ? -1 : 1) * fit}) rotate(${opts.rotate}deg)`
  }, [opts, file])

  const process = () => {
    if (!file || isIdentity(opts)) return
    void run(file, ({ input, info }) => {
      if (!info.video) throw new PlanError(t('File này không có hình ảnh.'))
      const copyMute = onlyMute(opts)
      const ext = copyMute && COPY_EXT.test(file.name) ? /\.([a-z0-9]+)$/i.exec(file.name)![1].toLowerCase() : 'mp4'
      const mime = ext === 'webm' ? 'video/webm' : ext === 'mkv' ? 'video/x-matroska' : ext === 'mov' ? 'video/quicktime' : 'video/mp4'
      const out = `out.${ext}`
      const suffix = opts.speed !== 1 ? `-${opts.speed}x` : copyMute ? '-khong-tieng' : '-xoay'
      const total = (info.duration || duration) / opts.speed
      return {
        commands: [buildSpeedArgs(opts, input, info, out)],
        outputs: [{ name: out, mime, downloadName: renameWith(file.name, ext, suffix) }],
        totalSeconds: total > 0 ? total : undefined,
      }
    })
  }

  // Đang lật một chiều thì góc xoay (áp dụng trước khi lật) phải đi ngược lại để hình trên màn hình xoay đúng hướng nút bấm
  const rotateBy = (deg: 90 | -90) => {
    const step = opts.flipH !== opts.flipV ? -deg : deg
    set({ rotate: (((opts.rotate + step) % 360) + 360) % 360 as Rotation })
  }
  const idx = SPEEDS.indexOf(opts.speed)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi tốc độ, xoay, tắt tiếng video')}
        description={t('Tua nhanh hoặc làm chậm video (0,25×–4×, giữ cao độ giọng nói), xoay 90°/180°, lật gương, bỏ tiếng — xem trước ngay rồi xuất MP4.')}
      />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setDuration(0)
          setFile(f)
        }}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        onMediaEl={(el) => {
          mediaRef.current = el
        }}
        onMeta={(m) => {
          setDuration(m.duration)
          setOpts((o) => ({ ...o })) // áp lại xem trước khi đã biết kích thước
        }}
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={3}>
            <Box>
              <Typography variant="body2" id="speed-label">
                {tRich('Tốc độ: <b>{speed}×</b>', { b: (c) => <b>{c}</b>, speed: opts.speed })}
                {duration > 0 && opts.speed !== 1 && (
                  <Box component="span" sx={{ color: 'text.secondary' }}>
                    {' — '}
                    {t('dài {from} → {to}', { from: formatTime(duration), to: formatTime(duration / opts.speed) })}
                  </Box>
                )}
              </Typography>
              <Slider
                aria-labelledby="speed-label"
                value={idx < 0 ? 3 : idx}
                min={0}
                max={SPEEDS.length - 1}
                step={1}
                disabled={running}
                onChange={(_, v) => set({ speed: SPEEDS[v as number] })}
                valueLabelDisplay="auto"
                valueLabelFormat={(v) => `${SPEEDS[v]}×`}
                marks={SPEEDS.map((s, i) => ({ value: i, label: [0.25, 1, 2, 4].includes(s) ? `${s}×` : undefined }))}
              />
              <Typography variant="caption" color="text.secondary">
                {t('Âm thanh được co giãn theo nhưng giữ nguyên cao độ. Làm chậm không tạo thêm khung hình nên chuyển động sẽ giật hơn.')}
              </Typography>
            </Box>

            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Xoay và lật')}
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Button variant="outlined" startIcon={<RotateLeftIcon />} disabled={running} onClick={() => rotateBy(-90)}>
                  {t('Xoay trái')}
                </Button>
                <Button variant="outlined" startIcon={<RotateRightIcon />} disabled={running} onClick={() => rotateBy(90)}>
                  {t('Xoay phải')}
                </Button>
                <ToggleButton
                  value="h"
                  size="small"
                  selected={opts.flipH}
                  disabled={running}
                  onChange={() => set({ flipH: !opts.flipH })}
                  sx={{ px: 1.5 }}
                >
                  <FlipIcon fontSize="small" sx={{ mr: 0.75 }} />
                  {t('Lật ngang')}
                </ToggleButton>
                <ToggleButton
                  value="v"
                  size="small"
                  selected={opts.flipV}
                  disabled={running}
                  onChange={() => set({ flipV: !opts.flipV })}
                  sx={{ px: 1.5 }}
                >
                  <FlipIcon fontSize="small" sx={{ mr: 0.75, transform: 'rotate(90deg)' }} />
                  {t('Lật dọc')}
                </ToggleButton>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {t('Đang xoay {deg}°', { deg: opts.flipH !== opts.flipV ? (360 - opts.rotate) % 360 : opts.rotate })}
                </Typography>
              </Stack>
            </Box>

            <FormControlLabel
              control={<Switch checked={opts.mute} disabled={running} onChange={(e) => set({ mute: e.target.checked })} />}
              label={t('Bỏ âm thanh (video không tiếng)')}
            />

            {onlyMute(opts) && (
              <Alert severity="info">{t('Chỉ bỏ tiếng nên hình được giữ nguyên, không mã hoá lại — xong trong vài giây.')}</Alert>
            )}

            {!running && (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Button variant="contained" size="large" disabled={isIdentity(opts)} onClick={process}>
                  {t('Xuất video')}
                </Button>
                <Button color="inherit" disabled={isIdentity(opts)} onClick={() => set({ speed: 1, rotate: 0, flipH: false, flipV: false, mute: false })}>
                  {t('Đặt lại')}
                </Button>
                {isIdentity(opts) && (
                  <Typography variant="body2" color="text.secondary">
                    {t('Chọn ít nhất một thay đổi.')}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>
        </Paper>
      )}

      <JobStatus state={state} onCancel={cancel} />
      {state.status === 'done' && state.results.map((r) => <ResultCard key={r.url} result={r} originalSize={file?.size} />)}
      <LimitsNote />
    </Stack>
  )
}
