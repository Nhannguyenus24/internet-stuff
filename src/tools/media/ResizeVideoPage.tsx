import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { PlanError, renameWith } from './ffmpeg.ts'
import { VIDEO_ACCEPT } from './accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard } from './parts.tsx'
import { useJob } from './useJob.ts'

const PRESETS = [1080, 720, 480, 360]
type Target = number | 'custom'

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
const validSide = (s: string) => {
  const n = Number(s)
  return Number.isInteger(n) && n >= 16 && n <= 7680
}

export default function ResizeVideoPage() {
  const [file, setFile] = useState<File | null>(null)
  const [source, setSource] = useState({ width: 0, height: 0 })
  const [target, setTarget] = useState<Target>(720)
  const [customW, setCustomW] = useState('1280')
  const [customH, setCustomH] = useState('720')
  const [keepAspect, setKeepAspect] = useState(true)
  const [crf, setCrf] = useState(23)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const custom = target === 'custom'
  const wInvalid = custom && !validSide(customW)
  const hInvalid = custom && !keepAspect && !validSide(customH)
  const invalid = wInvalid || hInvalid
  const upscale = !custom && source.height > 0 && target > source.height

  const convert = () => {
    if (!file || invalid) return
    void run(file, ({ input, info }) => {
      if (!info.video) throw new PlanError(t('File này không có hình ảnh.'))
      // -2 = ffmpeg tự tính cạnh còn lại theo tỉ lệ gốc và làm tròn về số chẵn (H.264 yêu cầu)
      const scale = custom
        ? keepAspect
          ? `${even(Number(customW))}:-2`
          : `${even(Number(customW))}:${even(Number(customH))}`
        : `-2:${target}`
      const suffix = custom ? `-${even(Number(customW))}${keepAspect ? 'w' : `x${even(Number(customH))}`}` : `-${target}p`
      const audio = !info.audio ? ['-an'] : info.audio.codec === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '128k']
      return {
        commands: [
          [
            '-i', input,
            '-map', '0:v:0', '-map', '0:a:0?',
            // setsar=1: giữ điểm ảnh vuông sau khi làm tròn kích thước về số chẵn
            '-vf', `scale=${scale}:flags=lanczos,setsar=1`,
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p',
            ...audio,
            '-movflags', '+faststart',
            'out.mp4',
          ],
        ],
        outputs: [{ name: 'out.mp4', mime: 'video/mp4', downloadName: renameWith(file.name, 'mp4', suffix) }],
      }
    })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi độ phân giải video')}
        description={t('Thu nhỏ (hoặc phóng to) video về 1080p, 720p, 480p, 360p hay kích thước tuỳ ý, xuất ra MP4 (H.264).')}
      />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setSource({ width: 0, height: 0 })
          setFile(f)
        }}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        onMeta={(m) => setSource({ width: m.width, height: m.height })}
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {source.width > 0
                  ? t('Độ phân giải mới — video gốc {width}×{height}', { width: source.width, height: source.height })
                  : t('Độ phân giải mới')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={target}
                disabled={running}
                onChange={(_, v: Target | null) => v && setTarget(v)}
                aria-label={t('Độ phân giải')}
                sx={{ flexWrap: 'wrap' }}
              >
                {PRESETS.map((p) => (
                  <ToggleButton key={p} value={p} sx={{ px: 2 }}>
                    {p}p
                  </ToggleButton>
                ))}
                <ToggleButton value="custom" sx={{ px: 2 }}>
                  {t('Tuỳ chỉnh')}
                </ToggleButton>
              </ToggleButtonGroup>
              {upscale && (
                <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>
                  {t('Lớn hơn video gốc — phóng to không làm hình nét hơn, chỉ làm file nặng hơn.')}
                </Typography>
              )}
            </Box>

            {custom && (
              <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <TextField
                  size="small"
                  label={t('Rộng')}
                  value={customW}
                  disabled={running}
                  error={wInvalid}
                  helperText={wInvalid ? t('Số nguyên 16–7680') : undefined}
                  onChange={(e) => setCustomW(e.target.value)}
                  sx={{ width: 140 }}
                  slotProps={{
                    htmlInput: { inputMode: 'numeric' },
                    input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                  }}
                />
                {!keepAspect && (
                  <TextField
                    size="small"
                    label={t('Cao')}
                    value={customH}
                    disabled={running}
                    error={hInvalid}
                    helperText={hInvalid ? t('Số nguyên 16–7680') : undefined}
                    onChange={(e) => setCustomH(e.target.value)}
                    sx={{ width: 140 }}
                    slotProps={{
                      htmlInput: { inputMode: 'numeric' },
                      input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                    }}
                  />
                )}
                <FormControlLabel
                  control={<Switch checked={keepAspect} disabled={running} onChange={(e) => setKeepAspect(e.target.checked)} />}
                  label={t('Giữ tỉ lệ khung hình (tự tính chiều cao)')}
                />
              </Stack>
            )}

            <Box>
              <Typography variant="body2" id="crf-label">
                {tRich('Chất lượng (CRF): <b>{crf}</b> — {note}', {
                  b: (c) => <b>{c}</b>,
                  crf,
                  note: crf <= 20 ? t('rất nét, file lớn') : crf <= 25 ? t('cân bằng') : t('file nhỏ, hình kém hơn'),
                })}
              </Typography>
              <Slider
                aria-labelledby="crf-label"
                value={crf}
                min={18}
                max={32}
                disabled={running}
                onChange={(_, v) => setCrf(v as number)}
                marks={[{ value: 18, label: '18' }, { value: 23, label: '23' }, { value: 32, label: '32' }]}
              />
              <Typography variant="caption" color="text.secondary">
                {t('Số càng nhỏ càng nét. Kích thước lẻ được làm tròn về số chẵn vì H.264 yêu cầu vậy.')}
              </Typography>
            </Box>

            {!running && (
              <Box>
                <Button variant="contained" size="large" disabled={invalid} onClick={convert}>
                  {t('Đổi độ phân giải')}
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
