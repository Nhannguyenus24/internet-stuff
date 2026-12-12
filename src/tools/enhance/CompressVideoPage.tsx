import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { PlanError, renameWith, type JobContext, type JobPlan } from '../media/ffmpeg.ts'
import { VIDEO_ACCEPT } from '../media/accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard } from '../media/parts.tsx'
import { useJob } from '../media/useJob.ts'

type Mode = 'quality' | 'size'
type Level = 'high' | 'balanced' | 'small'
type Height = 'keep' | 1080 | 720 | 480

const CRF: Record<Level, number> = { high: 23, balanced: 28, small: 32 }
const MIB = 1024 * 1024
/** Trên mức này trình duyệt dễ hết bộ nhớ hoặc chạy rất lâu */
const LARGE_FILE = 500 * MIB
/** Bitrate video thấp nhất còn xem được (kbit/s) */
const MIN_VIDEO_KBPS = 60

/** Bộ lọc thu nhỏ: cạnh ngắn của video về `target` (video dọc thì cạnh ngắn là chiều rộng). Không phóng to. */
function scaleFilter(target: Height, w: number, h: number): string[] {
  if (target === 'keep' || !w || !h || Math.min(w, h) <= target) return []
  const scale = w >= h ? `-2:${target}` : `${target}:-2`
  return ['-vf', `scale=${scale}:flags=lanczos,setsar=1`]
}

/** Tính bitrate (kbit/s) cho video và tiếng để ra đúng dung lượng đích. */
function bitrates(targetMiB: number, duration: number, withAudio: boolean) {
  // Chừa ~10% cho khung chứa MP4 và phần bộ mã hoá vượt mức ở đầu video (nhỏ hơn đích còn hơn vượt)
  const totalKbps = (targetMiB * MIB * 8 * 0.9) / duration / 1000
  const audioKbps = withAudio ? (totalKbps >= 400 ? 128 : totalKbps >= 200 ? 96 : 64) : 0
  return { video: Math.floor(totalKbps - audioKbps), audio: audioKbps }
}

export default function CompressVideoPage() {
  const [file, setFile] = useState<File | null>(null)
  const [meta, setMeta] = useState({ duration: 0, width: 0, height: 0 })
  const [mode, setMode] = useState<Mode>('quality')
  const [level, setLevel] = useState<Level>('balanced')
  const [targetMb, setTargetMb] = useState('')
  const [height, setHeight] = useState<Height>('keep')
  const [mute, setMute] = useState(false)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const target = Number(targetMb.replace(',', '.'))
  const sizeInvalid = mode === 'size' && !(target > 0 && (!file || target * MIB < file.size))

  const pickFile = (f: File | null) => {
    reset()
    setMeta({ duration: 0, width: 0, height: 0 })
    setFile(f)
    // Gợi ý dung lượng đích: một nửa file gốc
    if (f) setTargetMb(String(Math.max(1, Math.round(f.size / MIB / 2))))
  }

  const compress = () => {
    if (!file || sizeInvalid) return
    void run(file, ({ input, info }: JobContext): JobPlan => {
      if (!info.video) throw new PlanError(t('File này không có hình ảnh.'))
      const vf = scaleFilter(height, info.video.width, info.video.height)
      const withAudio = !mute && !!info.audio
      const common = ['-map', '0:v:0', ...(withAudio ? ['-map', '0:a:0?'] : []), ...vf, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p']
      const out = { name: 'out.mp4', mime: 'video/mp4', downloadName: renameWith(file.name, 'mp4', '-nen') }

      if (mode === 'quality') {
        const audio = !withAudio ? ['-an'] : info.audio?.codec === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '128k']
        return {
          commands: [['-i', input, ...common, '-crf', String(CRF[level]), ...audio, '-movflags', '+faststart', out.name]],
          outputs: [out],
        }
      }

      const duration = info.duration || meta.duration
      if (!duration) throw new PlanError(t('Không đọc được độ dài video nên không tính được dung lượng đích. Hãy dùng chế độ “Theo chất lượng”.'))
      const rate = bitrates(target, duration, withAudio)
      if (rate.video < MIN_VIDEO_KBPS) {
        const min = Math.ceil(((MIN_VIDEO_KBPS + rate.audio) * 1000 * duration) / 8 / 0.9 / MIB)
        throw new PlanError(t('Dung lượng đích quá nhỏ cho video dài thế này — cần ít nhất khoảng {min} MB.', { min }))
      }
      // Một lượt với bitrate trung bình + giới hạn trần (VBV) để không vượt dung lượng đích.
      // (Nén 2 lượt của libx264 bị lỗi "Aborted()" trong ffmpeg.wasm nên không dùng.)
      return {
        commands: [
          [
            '-i', input, ...common,
            '-b:v', `${rate.video}k`, '-maxrate', `${rate.video}k`, '-bufsize', `${rate.video}k`,
            ...(withAudio ? ['-c:a', 'aac', '-b:a', `${rate.audio}k`] : ['-an']),
            '-movflags', '+faststart',
            out.name,
          ],
        ],
        outputs: [out],
      }
    })
  }

  const result = state.status === 'done' ? state.results[0] : undefined
  const saved = result && file ? Math.round((1 - result.size / file.size) * 100) : 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Nén video')}
        description={t('Giảm dung lượng video để gửi qua Zalo, email, Messenger… Chọn mức chất lượng hoặc nhập dung lượng mong muốn, xuất ra MP4 (H.264).')}
      />

      <MediaPicker
        file={file}
        onFile={pickFile}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        onMeta={setMeta}
        disabled={running}
      />

      {file && file.size > LARGE_FILE && (
        <Alert severity="warning">
          {t('Video này khá lớn ({size}). Nén ngay trong trình duyệt có thể mất nhiều phút và dễ hết bộ nhớ — nên dùng máy tính, đóng bớt thẻ khác, hoặc cắt ngắn video trước.', { size: formatBytes(file.size) })}
        </Alert>
      )}

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Cách nén')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                color="primary"
                value={mode}
                disabled={running}
                onChange={(_, v: Mode | null) => v && setMode(v)}
                aria-label={t('Cách nén')}
              >
                <ToggleButton value="quality">{t('Theo chất lượng')}</ToggleButton>
                <ToggleButton value="size">{t('Theo dung lượng')}</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {mode === 'quality' ? (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Mức nén')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  value={level}
                  disabled={running}
                  onChange={(_, v: Level | null) => v && setLevel(v)}
                  aria-label={t('Mức nén')}
                  sx={{ flexWrap: 'wrap' }}
                >
                  <ToggleButton value="high" sx={{ px: 2 }}>{t('Nét (nén nhẹ)')}</ToggleButton>
                  <ToggleButton value="balanced" sx={{ px: 2 }}>{t('Cân bằng')}</ToggleButton>
                  <ToggleButton value="small" sx={{ px: 2 }}>{t('Nhỏ nhất')}</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                  {t('“Cân bằng” thường giảm 40–80% mà khó thấy khác biệt khi xem trên điện thoại.')}
                </Typography>
              </Box>
            ) : (
              <Box>
                <TextField
                  label={t('Dung lượng mong muốn')}
                  value={targetMb}
                  disabled={running}
                  error={sizeInvalid}
                  helperText={
                    sizeInvalid
                      ? t('Nhập một số lớn hơn 0 và nhỏ hơn file gốc ({size}).', { size: formatBytes(file.size) })
                      : t('File gốc {size}. Kết quả thường lệch vài phần trăm so với con số này.', { size: formatBytes(file.size) })
                  }
                  onChange={(e) => setTargetMb(e.target.value)}
                  sx={{ width: 260, maxWidth: '100%' }}
                  slotProps={{
                    htmlInput: { inputMode: 'decimal' },
                    input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> },
                  }}
                />
              </Box>
            )}

            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {meta.width > 0
                  ? t('Thu nhỏ khung hình — video gốc {width}×{height}', { width: meta.width, height: meta.height })
                  : t('Thu nhỏ khung hình')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={height}
                disabled={running}
                onChange={(_, v: Height | null) => v && setHeight(v)}
                aria-label={t('Thu nhỏ khung hình')}
                sx={{ flexWrap: 'wrap' }}
              >
                <ToggleButton value="keep" sx={{ px: 2 }}>{t('Giữ nguyên')}</ToggleButton>
                {([1080, 720, 480] as const).map((h) => (
                  <ToggleButton key={h} value={h} sx={{ px: 2 }}>
                    {h}p
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {t('720p là đủ nét để xem trên điện thoại và giúp file nhỏ đi rất nhiều. Video nhỏ hơn mức chọn sẽ được giữ nguyên.')}
              </Typography>
            </Box>

            <FormControlLabel
              control={<Switch checked={mute} disabled={running} onChange={(e) => setMute(e.target.checked)} />}
              label={t('Bỏ âm thanh (video không tiếng)')}
            />

            {!running && (
              <Box>
                <Button variant="contained" size="large" disabled={sizeInvalid} onClick={compress}>
                  {t('Nén video')}
                </Button>
              </Box>
            )}
          </Stack>
        </Paper>
      )}

      <JobStatus state={state} onCancel={cancel} />
      {result && file && (
        <Alert severity={saved > 0 ? 'success' : 'info'} data-testid="compress-summary">
          {saved > 0
            ? t('Đã giảm từ {before} xuống {after} (nhỏ hơn {percent}%).', {
                before: formatBytes(file.size),
                after: formatBytes(result.size),
                percent: saved,
              })
            : t('Video gốc đã được nén tốt nên kết quả không nhỏ hơn ({before} → {after}). Hãy thử mức “Nhỏ nhất” hoặc thu nhỏ khung hình.', {
                before: formatBytes(file.size),
                after: formatBytes(result.size),
              })}
        </Alert>
      )}
      {state.status === 'done' && state.results.map((r) => <ResultCard key={r.url} result={r} originalSize={file?.size} />)}
      <LimitsNote />
    </Stack>
  )
}
