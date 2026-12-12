import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AudioFileIcon from '@mui/icons-material/AudioFile'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { cancelJob, CancelledError, renameWith, runJob } from './ffmpeg.ts'
import { audioArgs, audioFormat, AUDIO_FORMATS, BITRATES } from './formats.ts'
import { AUDIO_ACCEPT, VIDEO_ACCEPT } from './accept.ts'
import { LimitsNote } from './parts.tsx'

interface Item {
  id: number
  file: File
  status: 'queued' | 'working' | 'done' | 'error'
  /** 0–1; -1 = đang nạp bộ xử lý */
  progress: number
  result?: { url: string; name: string; size: number }
  error?: string
}

let nextId = 1

export default function AudioConvertPage() {
  const [items, setItems] = useState<Item[]>([])
  const [formatId, setFormatId] = useState('mp3')
  const [bitrate, setBitrate] = useState(192)
  const [running, setRunning] = useState(false)
  const urls = useRef(new Set<string>())
  const runningRef = useRef(false)

  useEffect(() => {
    const set = urls.current
    return () => {
      if (runningRef.current) cancelJob()
      set.forEach((u) => URL.revokeObjectURL(u))
      set.clear()
    }
  }, [])

  const format = audioFormat(formatId)
  const patch = (id: number, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))
  const release = (it: Item) => {
    if (!it.result) return
    URL.revokeObjectURL(it.result.url)
    urls.current.delete(it.result.url)
  }

  const addFiles = (files: File[]) =>
    setItems((list) => [
      ...list,
      ...files.map((file): Item => ({ id: nextId++, file, status: 'queued', progress: 0 })),
    ])

  const start = async () => {
    const queue = items.filter((it) => it.status === 'queued')
    if (queue.length === 0) return
    setRunning(true)
    runningRef.current = true
    try {
      for (const it of queue) {
        patch(it.id, { status: 'working', progress: -1 })
        try {
          const [out] = await runJob(
            it.file,
            ({ input }) => ({
              commands: [['-i', input, '-vn', '-map_metadata', '0', ...audioArgs(format, bitrate), `out.${format.ext}`]],
              outputs: [
                { name: `out.${format.ext}`, mime: format.mime, downloadName: renameWith(it.file.name, format.ext) },
              ],
            }),
            { onProgress: (progress) => patch(it.id, { progress }) },
          )
          const url = URL.createObjectURL(out.blob)
          urls.current.add(url)
          patch(it.id, { status: 'done', result: { url, name: out.downloadName, size: out.blob.size } })
        } catch (e) {
          if (e instanceof CancelledError) {
            patch(it.id, { status: 'queued', progress: 0 })
            return
          }
          patch(it.id, { status: 'error', error: e instanceof Error ? e.message : String(e) })
        }
      }
    } finally {
      runningRef.current = false
      setRunning(false)
    }
  }

  const requeue = () => {
    items.forEach(release)
    setItems((list) => list.map(({ id, file }) => ({ id, file, status: 'queued', progress: 0 })))
  }
  const clearAll = () => {
    items.forEach(release)
    setItems([])
  }
  const downloadAll = () => {
    for (const it of items) {
      if (!it.result) continue
      const a = document.createElement('a')
      a.href = it.result.url
      a.download = it.result.name
      a.click()
    }
  }

  const queued = items.filter((it) => it.status === 'queued').length
  const done = items.filter((it) => it.status === 'done').length
  const finished = items.filter((it) => it.status === 'done' || it.status === 'error').length

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi định dạng âm thanh')}
        description={t('Chuyển file nhạc, ghi âm (hoặc tiếng trong video) sang MP3, M4A, OGG, Opus, WAV, FLAC — nhiều file một lượt.')}
      />

      <FileDropzone
        accept={`${AUDIO_ACCEPT},${VIDEO_ACCEPT}`}
        title={t('Kéo thả file âm thanh vào đây')}
        subtitle={t('hoặc bấm để chọn — MP3, WAV, M4A, FLAC, OGG, WMA… và cả video')}
        onFiles={addFiles}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Đổi sang')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              color="primary"
              size="small"
              value={formatId}
              disabled={running}
              onChange={(_, id: string | null) => id && setFormatId(id)}
              aria-label={t('Định dạng đích')}
              sx={{ flexWrap: 'wrap' }}
            >
              {AUDIO_FORMATS.map((f) => (
                <ToggleButton key={f.id} value={f.id} sx={{ px: 2 }}>
                  {f.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>
          {format.lossy ? (
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Bitrate (kbps) — càng cao càng hay, file càng lớn')}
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
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('{format} không mất dữ liệu nên không cần chọn bitrate — file sẽ lớn hơn MP3/M4A nhiều.', { format: format.label })}
            </Typography>
          )}
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <Paper key={it.id} variant="outlined" sx={{ p: 2 }} data-testid="media-row">
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <AudioFileIcon color={it.status === 'error' ? 'error' : 'action'} />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={it.result?.name ?? it.file.name} sx={{ fontWeight: 500 }}>
                    {it.result?.name ?? it.file.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatBytes(it.file.size)}
                    {it.result && (
                      <>
                        {' → '}
                        <b>{formatBytes(it.result.size)}</b>
                      </>
                    )}
                    {it.status === 'working' &&
                      (it.progress < 0 ? ` · ${t('đang nạp bộ xử lý (khoảng 32 MB, chỉ lần đầu)…')}` : ` · ${Math.round(it.progress * 100)}%`)}
                  </Typography>
                </Box>
                {it.result && (
                  <Button
                    component="a"
                    href={it.result.url}
                    download={it.result.name}
                    variant="contained"
                    size="small"
                    startIcon={<DownloadIcon />}
                    sx={{ flexShrink: 0 }}
                  >
                    {t('Tải về')}
                  </Button>
                )}
                <Tooltip title={t('Bỏ file này')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={running}
                      aria-label={t('Bỏ {name}', { name: it.file.name })}
                      onClick={() => {
                        release(it)
                        setItems((list) => list.filter((x) => x.id !== it.id))
                      }}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
              {it.status === 'working' && (
                <LinearProgress
                  sx={{ mt: 1.5, borderRadius: 1 }}
                  variant={it.progress < 0 ? 'indeterminate' : 'determinate'}
                  value={it.progress < 0 ? undefined : it.progress * 100}
                />
              )}
              {it.result && <Box component="audio" src={it.result.url} controls sx={{ width: '100%', mt: 1.5 }} />}
              {it.status === 'error' && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {it.error}
                </Alert>
              )}
            </Paper>
          ))}
        </Stack>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {running ? (
            <Button variant="outlined" color="inherit" onClick={cancelJob}>
              {t('Huỷ')}
            </Button>
          ) : (
            <>
              {queued > 0 && (
                <Button variant="contained" size="large" onClick={start}>
                  {queued > 1
                    ? t('Đổi {count} file sang {format}', { count: queued, format: format.label })
                    : t('Đổi sang {format}', { format: format.label })}
                </Button>
              )}
              {done > 1 && (
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={downloadAll}>
                  {t('Tải tất cả')}
                </Button>
              )}
              {finished > 0 && (
                <Button variant="outlined" onClick={requeue}>
                  {t('Đổi lại với thiết lập hiện tại')}
                </Button>
              )}
              <Button color="inherit" onClick={clearAll}>
                {t('Xoá hết')}
              </Button>
            </>
          )}
        </Stack>
      )}

      <LimitsNote />
    </Stack>
  )
}
