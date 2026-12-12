import { useEffect, useRef, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { isVideoFile } from './accept.ts'
import type { JobState, ResultFile } from './useJob.ts'

interface PickerProps {
  file: File | null
  onFile: (file: File | null) => void
  accept: string
  title: string
  subtitle: string
  /** Nhận thẻ <video>/<audio> xem trước (để đọc currentTime) */
  onMediaEl?: (el: HTMLMediaElement | null) => void
  /** Gọi khi trình duyệt đọc được độ dài / kích thước của file */
  onMeta?: (meta: { duration: number; width: number; height: number }) => void
  disabled?: boolean
}

/** Chọn một file media + xem trước. */
export function MediaPicker({ file, onFile, accept, title, subtitle, onMediaEl, onMeta, disabled }: PickerProps) {
  if (!file) {
    return (
      <FileDropzone
        accept={accept}
        title={title}
        subtitle={subtitle}
        multiple={false}
        onFiles={(files) => onFile(files[0] ?? null)}
      />
    )
  }
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap title={file.name} sx={{ fontWeight: 500 }}>
              {file.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {formatBytes(file.size)}
            </Typography>
          </Box>
          <Button size="small" color="inherit" disabled={disabled} onClick={() => onFile(null)} sx={{ flexShrink: 0 }}>
            {t('Chọn file khác')}
          </Button>
        </Stack>
        <Preview key={`${file.name}-${file.size}-${file.lastModified}`} file={file} onMediaEl={onMediaEl} onMeta={onMeta} />
      </Stack>
    </Paper>
  )
}

function Preview({ file, onMediaEl, onMeta }: Pick<PickerProps, 'onMediaEl' | 'onMeta'> & { file: File }) {
  const [playable, setPlayable] = useState(true)
  const local = useRef<HTMLMediaElement | null>(null)

  // Gán src trực tiếp lên thẻ media: object URL sống đúng bằng vòng đời của effect
  useEffect(() => {
    const u = URL.createObjectURL(file)
    if (local.current) local.current.src = u
    return () => URL.revokeObjectURL(u)
  }, [file])

  const setRef = (el: HTMLMediaElement | null) => {
    local.current = el
    onMediaEl?.(el)
  }

  const onLoaded = (e: { currentTarget: HTMLMediaElement }) => {
    const el = e.currentTarget
    onMeta?.({
      duration: Number.isFinite(el.duration) ? el.duration : 0,
      width: el instanceof HTMLVideoElement ? el.videoWidth : 0,
      height: el instanceof HTMLVideoElement ? el.videoHeight : 0,
    })
  }

  if (!playable) {
    return (
      <Alert severity="info">
        {t('Trình duyệt không xem trước được định dạng này, nhưng vẫn xử lý được bình thường.')}
      </Alert>
    )
  }
  return isVideoFile(file) ? (
    <Box
      component="video"
      ref={setRef}
      controls
      playsInline
      preload="metadata"
      onLoadedMetadata={onLoaded}
      onError={() => setPlayable(false)}
      sx={{ width: '100%', maxHeight: 360, borderRadius: 1, bgcolor: 'black' }}
    />
  ) : (
    <Box
      component="audio"
      ref={setRef}
      controls
      preload="metadata"
      onLoadedMetadata={onLoaded}
      onError={() => setPlayable(false)}
      sx={{ width: '100%' }}
    />
  )
}

/** Thanh tiến độ khi đang chạy, hoặc thông báo lỗi kèm log ffmpeg. */
export function JobStatus({ state, onCancel }: { state: JobState; onCancel: () => void }) {
  if (state.status === 'running') {
    const percent = Math.round(state.progress * 100)
    const engine = state.stage === 'engine'
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ mb: 1, fontVariantNumeric: 'tabular-nums' }}>
              {engine ? t('Đang nạp bộ xử lý (khoảng 32 MB, chỉ tải ở lần đầu)…') : t('Đang xử lý… {percent}%', { percent })}
            </Typography>
            <LinearProgress
              variant={engine ? 'indeterminate' : 'determinate'}
              value={engine ? undefined : percent}
              sx={{ borderRadius: 1 }}
            />
          </Box>
          <Button variant="outlined" color="inherit" onClick={onCancel} sx={{ flexShrink: 0 }}>
            {t('Huỷ')}
          </Button>
        </Stack>
      </Paper>
    )
  }
  if (state.status === 'error') {
    return (
      <Alert severity="error">
        {state.message}
        {state.log && (
          <Box component="details" sx={{ mt: 1 }}>
            <summary>{t('Chi tiết kỹ thuật')}</summary>
            <Box
              component="pre"
              sx={{ m: 0, mt: 1, fontSize: '0.9375rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 200, overflow: 'auto' }}
            >
              {state.log}
            </Box>
          </Box>
        )}
      </Alert>
    )
  }
  return null
}

/** Một file kết quả: xem trước (nếu được) + dung lượng + nút tải. */
export function ResultCard({
  result,
  originalSize,
  children,
}: {
  result: ResultFile
  originalSize?: number
  children?: ReactNode
}) {
  const kind = result.mime.split('/')[0]
  const delta = originalSize ? Math.round((result.size / originalSize - 1) * 100) : 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-testid="media-result">
      <Stack spacing={1.5}>
        {kind === 'video' && (
          <Box
            component="video"
            src={result.url}
            controls
            playsInline
            sx={{ width: '100%', maxHeight: 360, borderRadius: 1, bgcolor: 'black' }}
          />
        )}
        {kind === 'audio' && <Box component="audio" src={result.url} controls sx={{ width: '100%' }} />}
        {kind === 'image' && (
          <Box
            component="img"
            src={result.url}
            alt={t('Xem trước {name}', { name: result.name })}
            sx={{ maxWidth: '100%', maxHeight: 420, alignSelf: 'center', borderRadius: 1 }}
          />
        )}
        {children}
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap title={result.name} sx={{ fontWeight: 500 }}>
              {result.name}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {result.label ? `${result.label} · ` : ''}
              {formatBytes(result.size)}
              {originalSize && delta !== 0
                ? ` · ${delta > 0 ? t('lớn hơn file gốc {percent}%', { percent: Math.abs(delta) }) : t('nhỏ hơn file gốc {percent}%', { percent: Math.abs(delta) })}`
                : ''}
            </Typography>
          </Box>
          <Button
            component="a"
            href={result.url}
            download={result.name}
            variant="contained"
            startIcon={<DownloadIcon />}
            sx={{ flexShrink: 0 }}
          >
            {t('Tải về')}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  )
}

/** Lời nhắc thật thà về giới hạn của việc xử lý media trong trình duyệt. */
export function LimitsNote() {
  return (
    <Typography variant="caption" color="text.secondary" component="p">
      {t(
        'Chạy bằng ffmpeg biên dịch sang WebAssembly (một luồng) nên chậm hơn phần mềm cài trên máy nhiều lần, nhất là khi phải mã hoá lại video. File vài trăm MB trở lên có thể làm trình duyệt hết bộ nhớ.',
      )}
    </Typography>
  )
}

/** Ô nhập mốc thời gian dạng 1:23.5 hoặc số giây. */
export function TimeField({
  label,
  value,
  onChange,
  error,
  helperText,
  disabled,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  error?: boolean
  helperText?: string
  disabled?: boolean
}) {
  return (
    <TextField
      size="small"
      label={label}
      value={value}
      disabled={disabled}
      error={error}
      helperText={helperText}
      placeholder="0:00"
      onChange={(e) => onChange(e.target.value)}
      sx={{ width: 150 }}
      slotProps={{ htmlInput: { inputMode: 'decimal' } }}
    />
  )
}
