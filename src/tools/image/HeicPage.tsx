import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import ImageIcon from '@mui/icons-material/Image'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { baseName } from './util.ts'
import { downloadZip } from './zip.ts'

type Target = 'jpg' | 'png' | 'webp'

const TARGETS: Record<Target, { label: string; mime: `image/${string}`; ext: string; lossy: boolean }> = {
  jpg: { label: 'JPG', mime: 'image/jpeg', ext: 'jpg', lossy: true },
  png: { label: 'PNG', mime: 'image/png', ext: 'png', lossy: false },
  webp: { label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true },
}

interface Result {
  url: string
  name: string
  blob: Blob
}

interface Item {
  id: number
  file: File
  status: 'queued' | 'working' | 'done' | 'error'
  result?: Result
  error?: string
}

let nextId = 1

const isHeicFile = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]/i.test(f.type)

export default function HeicPage() {
  const [target, setTarget] = useState<Target>('jpg')
  const [quality, setQuality] = useState(90)
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const [rejected, setRejected] = useState<string[]>([])
  const urlsRef = useRef(new Set<string>())
  const cancelRef = useRef(false)

  useEffect(() => {
    const urls = urlsRef.current
    return () => {
      cancelRef.current = true
      urls.forEach((u) => URL.revokeObjectURL(u))
      urls.clear()
    }
  }, [])

  const track = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    urlsRef.current.add(url)
    return url
  }
  const release = (url?: string) => {
    if (!url) return
    URL.revokeObjectURL(url)
    urlsRef.current.delete(url)
  }
  const patch = (id: number, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))

  const addFiles = (files: File[]) => {
    const ok = files.filter(isHeicFile)
    setRejected(files.filter((f) => !isHeicFile(f)).map((f) => f.name))
    if (ok.length === 0) return
    setItems((list) => [...list, ...ok.map((file): Item => ({ id: nextId++, file, status: 'queued' }))])
  }

  const remove = (it: Item) => {
    release(it.result?.url)
    setItems((list) => list.filter((x) => x.id !== it.id))
  }
  const clearAll = () => {
    items.forEach((it) => release(it.result?.url))
    setItems([])
    setRejected([])
  }
  const requeue = () => {
    items.forEach((it) => release(it.result?.url))
    setItems((list) => list.map(({ id, file }) => ({ id, file, status: 'queued' })))
  }

  const start = async () => {
    const queue = items.filter((it) => it.status === 'queued')
    if (queue.length === 0) return
    cancelRef.current = false
    setRunning(true)
    try {
      const { heicTo } = await import('heic-to')
      const fmt = TARGETS[target]
      for (const it of queue) {
        if (cancelRef.current) return
        patch(it.id, { status: 'working' })
        try {
          const blob = await heicTo({ blob: it.file, type: fmt.mime, quality: fmt.lossy ? quality / 100 : undefined })
          if (cancelRef.current) {
            patch(it.id, { status: 'queued' })
            return
          }
          patch(it.id, {
            status: 'done',
            result: { url: track(blob), name: `${baseName(it.file.name)}.${fmt.ext}`, blob },
          })
        } catch {
          patch(it.id, { status: 'error', error: t('Không đọc được file này — có thể không phải HEIC/HEIF hoặc file bị hỏng.') })
        }
      }
    } catch {
      setItems((list) =>
        list.map((it) =>
          it.status === 'working' || it.status === 'queued'
            ? { ...it, status: 'error', error: t('Không tải được bộ giải mã HEIC. Kiểm tra kết nối mạng rồi thử lại.') }
            : it,
        ),
      )
    } finally {
      setRunning(false)
    }
  }

  const queued = items.filter((it) => it.status === 'queued').length
  const done = items.filter((it): it is Item & { result: Result } => !!it.result)
  const finished = items.filter((it) => it.status === 'done' || it.status === 'error').length
  const fmt = TARGETS[target]

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('HEIC sang JPG')}
        description={t(
          'Đổi ảnh HEIC/HEIF chụp từ iPhone, iPad sang JPG, PNG hoặc WebP để mở được ở mọi nơi — nhiều ảnh một lượt.',
        )}
        note={t('Ảnh được giải mã ngay trên máy bạn — không tải ảnh riêng tư của bạn lên máy chủ nào.')}
      />

      <FileDropzone
        accept=".heic,.heif,image/heic,image/heif"
        title={t('Kéo thả ảnh HEIC vào đây')}
        subtitle={t('hoặc bấm để chọn — .heic, .heif')}
        onFiles={addFiles}
      />
      {rejected.length > 0 && (
        <Alert severity="warning" onClose={() => setRejected([])}>
          {t('Bỏ qua {count} file không phải HEIC/HEIF: {names}', { count: rejected.length, names: rejected.join(', ') })}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Đổi sang')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={target}
              disabled={running}
              onChange={(_, next: Target | null) => next && setTarget(next)}
              aria-label={t('Đổi sang')}
            >
              {(Object.keys(TARGETS) as Target[]).map((k) => (
                <ToggleButton key={k} value={k}>
                  {TARGETS[k].label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>
          {fmt.lossy && (
            <Box>
              <Typography variant="body2" id="heic-quality-label">
                {tRich('Chất lượng: <b>{quality}%</b>', { b: (c) => <b>{c}</b>, quality })}
              </Typography>
              <Slider
                aria-labelledby="heic-quality-label"
                value={quality}
                min={40}
                max={100}
                disabled={running}
                onChange={(_, v) => setQuality(v as number)}
              />
            </Box>
          )}
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <Row key={it.id} item={it} disabled={running} onRemove={() => remove(it)} />
          ))}
        </Stack>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {running ? (
            <Button variant="outlined" color="inherit" onClick={() => (cancelRef.current = true)}>
              {t('Huỷ')}
            </Button>
          ) : (
            <>
              {queued > 0 && (
                <Button variant="contained" size="large" onClick={start}>
                  {queued > 1
                    ? t('Chuyển {count} ảnh sang {format}', { count: queued, format: fmt.label })
                    : t('Chuyển sang {format}', { format: fmt.label })}
                </Button>
              )}
              {done.length > 1 && (
                <Button
                  variant="contained"
                  startIcon={<FolderZipIcon />}
                  onClick={() => downloadZip(done.map((it) => it.result), 'heic-converted.zip')}
                >
                  {t('Tải tất cả (.zip)')}
                </Button>
              )}
              {finished > 0 && (
                <Button variant="outlined" onClick={requeue}>
                  {t('Chuyển lại với thiết lập hiện tại')}
                </Button>
              )}
              <Button color="inherit" onClick={clearAll}>
                {t('Xoá hết')}
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}

function Row({ item, disabled, onRemove }: { item: Item; disabled: boolean; onRemove: () => void }) {
  const { file, status, result, error } = item
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        {result ? (
          <Box
            component="img"
            src={result.url}
            alt=""
            sx={{ width: 48, height: 48, flexShrink: 0, objectFit: 'cover', borderRadius: 1, bgcolor: 'action.hover' }}
          />
        ) : (
          <Box
            sx={{
              width: 48,
              height: 48,
              flexShrink: 0,
              borderRadius: 1,
              bgcolor: 'action.hover',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <ImageIcon color="action" />
          </Box>
        )}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && (
              <>
                {' → '}
                <b>{formatBytes(result.blob.size)}</b>
              </>
            )}
          </Typography>
        </Box>
        {status === 'working' && <CircularProgress size={22} />}
        {result && (
          <Button
            component="a"
            href={result.url}
            download={result.name}
            variant="contained"
            size="small"
            startIcon={<DownloadIcon />}
            sx={{ flexShrink: 0 }}
          >
            {t('Tải về')}
          </Button>
        )}
        <Tooltip title={t('Bỏ ảnh này')}>
          <span>
            <IconButton size="small" disabled={disabled} onClick={onRemove} aria-label={t('Bỏ {name}', { name: file.name })}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {status === 'error' && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}
    </Paper>
  )
}
