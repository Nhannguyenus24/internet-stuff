import { useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { PlanError, renameWith } from './ffmpeg.ts'
import { audioArgs, AUDIO_FORMATS } from './formats.ts'
import { AUDIO_ACCEPT, VIDEO_ACCEPT } from './accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard, TimeField } from './parts.tsx'
import { formatTime, parseTime } from './time.ts'
import { useJob } from './useJob.ts'

type Mode = 'fast' | 'accurate'

const MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  avi: 'video/x-msvideo',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
}

export default function TrimPage() {
  const [file, setFile] = useState<File | null>(null)
  const [sourceDuration, setSourceDuration] = useState(0)
  const [start, setStart] = useState('0:00')
  const [end, setEnd] = useState('')
  const [mode, setMode] = useState<Mode>('fast')
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const startSec = parseTime(start)
  // Bỏ trống điểm cuối = cắt đến hết file
  const endSec = end.trim() === '' ? Infinity : parseTime(end)
  const startError = Number.isNaN(startSec) ? t('Mốc không hợp lệ') : undefined
  const endError = Number.isNaN(endSec)
    ? t('Mốc không hợp lệ')
    : !startError && endSec <= startSec
      ? t('Phải sau điểm đầu')
      : undefined
  const invalid = !!startError || !!endError

  const current = () => formatTime(mediaRef.current?.currentTime ?? 0)

  const trim = () => {
    if (!file || invalid) return
    void run(file, ({ input, info }) => {
      const stop = Math.min(endSec, info.duration > 0 ? info.duration : Infinity)
      if (info.duration > 0 && startSec >= info.duration) throw new PlanError(t('Điểm đầu nằm ngoài độ dài file.'))
      const length = stop - startSec
      const cut = ['-ss', String(startSec), '-i', input, ...(Number.isFinite(length) ? ['-t', String(length)] : [])]
      const srcExt = (/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? '').toLowerCase()
      const totalSeconds = Number.isFinite(length) ? length : undefined

      if (mode === 'fast') {
        const ext = MIME_BY_EXT[srcExt] ? srcExt : info.video ? 'mp4' : 'm4a'
        const name = `out.${ext}`
        return {
          commands: [[...cut, '-map', '0:v:0?', '-map', '0:a:0?', '-c', 'copy', '-avoid_negative_ts', 'make_zero', name]],
          outputs: [{ name, mime: MIME_BY_EXT[ext], downloadName: renameWith(file.name, ext, '-cat') }],
          totalSeconds,
        }
      }
      if (info.video) {
        return {
          commands: [
            [
              ...cut,
              '-map', '0:v:0', '-map', '0:a:0?',
              '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
              '-c:a', 'aac', '-b:a', '160k',
              '-movflags', '+faststart',
              'out.mp4',
            ],
          ],
          outputs: [{ name: 'out.mp4', mime: 'video/mp4', downloadName: renameWith(file.name, 'mp4', '-cat') }],
          totalSeconds,
        }
      }
      // File chỉ có tiếng: mã hoá lại về đúng định dạng gốc nếu được, không thì MP3
      const format = AUDIO_FORMATS.find((f) => f.ext === srcExt) ?? AUDIO_FORMATS[0]
      const name = `out.${format.ext}`
      return {
        commands: [[...cut, '-vn', ...audioArgs(format, 192), name]],
        outputs: [{ name, mime: format.mime, downloadName: renameWith(file.name, format.ext, '-cat') }],
        totalSeconds,
      }
    })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader title={t('Cắt âm thanh / video')} description={t('Giữ lại một đoạn của file nhạc hoặc video, bỏ phần đầu và phần cuối.')} />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setSourceDuration(0)
          setStart('0:00')
          setEnd('')
          setFile(f)
        }}
        accept={`${VIDEO_ACCEPT},${AUDIO_ACCEPT}`}
        title={t('Kéo thả video hoặc file âm thanh vào đây')}
        subtitle={t('hoặc bấm để chọn')}
        onMediaEl={(el) => {
          mediaRef.current = el
        }}
        onMeta={(m) => {
          setSourceDuration(m.duration)
          if (m.duration > 0) setEnd(formatTime(m.duration))
        }}
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
              <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                <TimeField label={t('Điểm đầu')} value={start} onChange={setStart} error={!!startError} helperText={startError} disabled={running} />
                <Button size="small" disabled={running} onClick={() => setStart(current())}>
                  {t('Đặt điểm đầu từ vị trí đang phát')}
                </Button>
              </Stack>
              <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                <TimeField label={t('Điểm cuối')} value={end} onChange={setEnd} error={!!endError} helperText={endError ?? (end.trim() === '' ? t('Bỏ trống = đến hết file') : undefined)} disabled={running} />
                <Button size="small" disabled={running} onClick={() => setEnd(current())}>
                  {t('Đặt điểm cuối từ vị trí đang phát')}
                </Button>
              </Stack>
            </Box>
            {!invalid && (
              <Typography variant="body2" color="text.secondary">
                {Number.isFinite(endSec)
                  ? sourceDuration > 0
                    ? t('Đoạn giữ lại dài {length} (file gốc dài {total}).', { length: formatTime(endSec - startSec), total: formatTime(sourceDuration) })
                    : t('Đoạn giữ lại dài {length}.', { length: formatTime(endSec - startSec) })
                  : sourceDuration > 0
                    ? t('Giữ từ {start} đến hết file (file gốc dài {total}).', { start: formatTime(startSec), total: formatTime(sourceDuration) })
                    : t('Giữ từ {start} đến hết file.', { start: formatTime(startSec) })}{' '}
                {t('Nhập dạng phút:giây, ví dụ 1:23.5.')}
              </Typography>
            )}
            <Box>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={mode}
                disabled={running}
                onChange={(_, v: Mode | null) => v && setMode(v)}
                aria-label={t('Cách cắt')}
              >
                <ToggleButton value="fast" sx={{ px: 2 }}>{t('Nhanh')}</ToggleButton>
                <ToggleButton value="accurate" sx={{ px: 2 }}>{t('Chính xác')}</ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {mode === 'fast'
                  ? t('Sao chép nguyên dữ liệu, không giảm chất lượng, xong gần như tức thì. Với video, điểm đầu có thể lệch tới khung hình khoá gần nhất (thường trong vòng vài giây).')
                  : t('Mã hoá lại để cắt đúng từng khung hình. Chậm hơn nhiều và video được xuất ra MP4 (H.264).')}
              </Typography>
            </Box>
            {!running && (
              <Box>
                <Button variant="contained" size="large" disabled={invalid} onClick={trim}>
                  {t('Cắt')}
                </Button>
              </Box>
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
