import { useState } from 'react'
import Alert from '@mui/material/Alert'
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
import { VIDEO_ACCEPT } from './accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard, TimeField } from './parts.tsx'
import { formatTime, parseTime } from './time.ts'
import { useJob } from './useJob.ts'

const FPS = [8, 10, 15, 20, 25]
/** 0 = giữ nguyên chiều rộng gốc */
const WIDTHS = [240, 320, 480, 640, 0]

export default function VideoToGifPage() {
  const [file, setFile] = useState<File | null>(null)
  const [sourceDuration, setSourceDuration] = useState(0)
  const [start, setStart] = useState('0:00')
  const [length, setLength] = useState('5')
  const [fps, setFps] = useState(15)
  const [width, setWidth] = useState(480)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const startSec = parseTime(start)
  const lengthSec = parseTime(length)
  const startError =
    Number.isNaN(startSec) || (sourceDuration > 0 && startSec >= sourceDuration)
      ? t('Mốc không hợp lệ')
      : undefined
  const lengthError = Number.isNaN(lengthSec) || lengthSec <= 0 ? t('Nhập số giây lớn hơn 0') : undefined
  const frames = lengthError ? 0 : Math.round(lengthSec * fps)

  const convert = () => {
    if (!file || startError || lengthError) return
    void run(file, ({ input, info }) => {
      if (!info.video) throw new PlanError(t('File này không có hình ảnh để làm GIF.'))
      const duration = info.duration > 0 ? Math.min(lengthSec, info.duration - startSec) : lengthSec
      if (duration <= 0) throw new PlanError(t('Điểm bắt đầu nằm ngoài độ dài video.'))
      const filters = `fps=${fps}${width ? `,scale=${width}:-1:flags=lanczos` : ''}`
      const cut = ['-ss', String(startSec), '-t', String(duration), '-i', input]
      return {
        // Hai lượt: lượt 1 dựng bảng 256 màu riêng cho đoạn này, lượt 2 vẽ GIF bằng bảng màu đó
        commands: [
          [...cut, '-vf', `${filters},palettegen=stats_mode=diff`, '-update', '1', 'palette.png'],
          [
            ...cut,
            '-i',
            'palette.png',
            '-lavfi',
            `${filters}[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
            '-loop',
            '0',
            'out.gif',
          ],
        ],
        temps: ['palette.png'],
        outputs: [{ name: 'out.gif', mime: 'image/gif', downloadName: renameWith(file.name, 'gif') }],
        totalSeconds: duration,
      }
    })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Video sang GIF')}
        description={t('Cắt một đoạn video thành ảnh GIF động, có bảng màu tối ưu riêng nên màu đẹp hơn cách chuyển thông thường.')}
      />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setSourceDuration(0)
          setFile(f)
        }}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        onMeta={(m) => setSourceDuration(m.duration)}
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <TimeField label={t('Bắt đầu từ')} value={start} onChange={setStart} error={!!startError} helperText={startError} disabled={running} />
              <TimeField label={t('Độ dài (giây)')} value={length} onChange={setLength} error={!!lengthError} helperText={lengthError} disabled={running} />
              {sourceDuration > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ pt: 1 }}>
                  {t('Video dài {length}', { length: formatTime(sourceDuration) })}
                </Typography>
              )}
            </Stack>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Số khung hình mỗi giây')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={fps}
                disabled={running}
                onChange={(_, v: number | null) => v && setFps(v)}
                aria-label={t('Số khung hình mỗi giây')}
              >
                {FPS.map((f) => (
                  <ToggleButton key={f} value={f} sx={{ px: 2 }}>
                    {f}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Chiều rộng (px)')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={width}
                disabled={running}
                onChange={(_, v: number | null) => v !== null && setWidth(v)}
                aria-label={t('Chiều rộng')}
                sx={{ flexWrap: 'wrap' }}
              >
                {WIDTHS.map((w) => (
                  <ToggleButton key={w} value={w} sx={{ px: 2 }}>
                    {w || t('Gốc')}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>
            {frames > 300 && (
              <Alert severity="warning">
                {t('Khoảng {frames} khung hình — GIF sẽ rất nặng. Nên giảm độ dài, số khung hình hoặc chiều rộng.', { frames })}
              </Alert>
            )}
            {!running && (
              <Box>
                <Button variant="contained" size="large" disabled={!!startError || !!lengthError} onClick={convert}>
                  {t('Tạo GIF')}
                </Button>
              </Box>
            )}
          </Stack>
        </Paper>
      )}

      <JobStatus state={state} onCancel={cancel} />
      {state.status === 'done' && state.results.map((r) => <ResultCard key={r.url} result={r} />)}
      <LimitsNote />
    </Stack>
  )
}
