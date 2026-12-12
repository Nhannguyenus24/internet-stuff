import { useState } from 'react'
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
import { audioArgs, audioFormat, BITRATES, containerForCodec } from './formats.ts'
import { VIDEO_ACCEPT } from './accept.ts'
import { JobStatus, LimitsNote, MediaPicker, ResultCard } from './parts.tsx'
import { useJob } from './useJob.ts'

type Mode = 'copy' | 'mp3' | 'm4a' | 'wav'

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'copy', label: t('Giữ nguyên gốc'), hint: t('Sao chép thẳng luồng âm thanh — nhanh nhất, không giảm chất lượng. Định dạng file tuỳ theo video (thường là M4A).') },
  { id: 'mp3', label: 'MP3', hint: t('Mã hoá lại sang MP3 — mở được ở mọi nơi.') },
  { id: 'm4a', label: 'M4A (AAC)', hint: t('Mã hoá lại sang AAC — nhỏ gọn, hợp với thiết bị Apple.') },
  { id: 'wav', label: 'WAV', hint: t('Không nén — file lớn, hợp để chỉnh sửa tiếp.') },
]

export default function ExtractAudioPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<Mode>('copy')
  const [bitrate, setBitrate] = useState(192)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const start = () => {
    if (!file) return
    void run(file, ({ input, info }) => {
      if (!info.audio) throw new PlanError(t('Video này không có âm thanh.'))
      const base = ['-i', input, '-vn', '-map', '0:a:0']
      if (mode === 'copy') {
        const container = containerForCodec(info.audio.codec)
        if (container) {
          const name = `out.${container.ext}`
          return {
            commands: [[...base, '-c:a', 'copy', name]],
            outputs: [
              {
                name,
                mime: container.mime,
                downloadName: renameWith(file.name, container.ext),
                label: t('Giữ nguyên {codec}', { codec: info.audio.codec.toUpperCase() }),
              },
            ],
          }
        }
        // Codec lạ không có định dạng file riêng → đành mã hoá lại
        const aac = audioFormat('m4a')
        return {
          commands: [[...base, ...audioArgs(aac, 192), 'out.m4a']],
          outputs: [
            {
              name: 'out.m4a',
              mime: aac.mime,
              downloadName: renameWith(file.name, 'm4a'),
              label: t('Không sao chép thẳng được codec {codec} — đã mã hoá sang AAC 192 kbps', { codec: info.audio.codec }),
            },
          ],
        }
      }
      const format = audioFormat(mode)
      const name = `out.${format.ext}`
      return {
        commands: [[...base, ...audioArgs(format, bitrate), name]],
        outputs: [{ name, mime: format.mime, downloadName: renameWith(file.name, format.ext) }],
      }
    })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader title={t('Tách âm thanh khỏi video')} description={t('Lấy riêng phần tiếng của video thành file MP3, M4A hoặc WAV.')} />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setFile(f)
        }}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Lưu thành')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={mode}
                disabled={running}
                onChange={(_, v: Mode | null) => v && setMode(v)}
                aria-label={t('Định dạng âm thanh')}
                sx={{ flexWrap: 'wrap' }}
              >
                {MODES.map((m) => (
                  <ToggleButton key={m.id} value={m.id} sx={{ px: 2 }}>
                    {m.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {MODES.find((m) => m.id === mode)?.hint}
              </Typography>
            </Box>
            {(mode === 'mp3' || mode === 'm4a') && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Bitrate (kbps)')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  size="small"
                  value={bitrate}
                  disabled={running}
                  onChange={(_, v: number | null) => v && setBitrate(v)}
                  aria-label={t('Bitrate')}
                  sx={{ flexWrap: 'wrap' }}
                >
                  {BITRATES.map((b) => (
                    <ToggleButton key={b} value={b} sx={{ px: 2 }}>
                      {b}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
            )}
            {!running && (
              <Box>
                <Button variant="contained" size="large" onClick={start}>
                  {t('Tách âm thanh')}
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
