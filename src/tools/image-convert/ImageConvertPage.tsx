import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import LockIcon from '@mui/icons-material/LockOutlined'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { convertImage, detectFormats, type OutputFormat } from './convert.ts'

interface Result {
  url: string
  name: string
  size: number
  width: number
  height: number
}

interface Item {
  id: number
  file: File
  /** Ảnh xem trước của file gốc */
  preview: string
  status: 'queued' | 'working' | 'done' | 'error'
  result?: Result
  error?: string
}

let nextId = 1

const isImage = (f: File) =>
  f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|gif|bmp|svg|ico|heic|heif|tiff?)$/i.test(f.name)

export default function ImageConvertPage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [formatId, setFormatId] = useState('jpg')
  const [quality, setQuality] = useState(85)
  const [resize, setResize] = useState(false)
  const [maxSide, setMaxSide] = useState('1920')
  const [background, setBackground] = useState('#ffffff')
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const urlsRef = useRef(new Set<string>())
  const cancelRef = useRef(false)

  useEffect(() => {
    let alive = true
    detectFormats().then((f) => alive && setFormats(f))
    const urls = urlsRef.current
    return () => {
      alive = false
      cancelRef.current = true
      urls.forEach((u) => URL.revokeObjectURL(u))
      urls.clear()
    }
  }, [])

  const format = formats.find((f) => f.id === formatId) ?? formats[0]
  const maxSideValue = Number(maxSide)
  const maxSideInvalid = resize && !(Number.isInteger(maxSideValue) && maxSideValue >= 1 && maxSideValue <= 16384)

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
    const images = files.filter(isImage)
    if (images.length === 0) return
    setItems((list) => [
      ...list,
      ...images.map((file): Item => ({ id: nextId++, file, preview: track(file), status: 'queued' })),
    ])
  }

  const remove = (it: Item) => {
    release(it.preview)
    release(it.result?.url)
    setItems((list) => list.filter((x) => x.id !== it.id))
  }

  const clearAll = () => {
    items.forEach((it) => {
      release(it.preview)
      release(it.result?.url)
    })
    setItems([])
  }

  const requeue = () => {
    items.forEach((it) => release(it.result?.url))
    setItems((list) => list.map(({ id, file, preview }) => ({ id, file, preview, status: 'queued' })))
  }

  const start = async () => {
    const queue = items.filter((it) => it.status === 'queued')
    if (queue.length === 0 || !format) return
    cancelRef.current = false
    setRunning(true)
    try {
      for (const it of queue) {
        if (cancelRef.current) return
        patch(it.id, { status: 'working' })
        try {
          const r = await convertImage(it.file, {
            format,
            quality,
            maxSide: resize ? maxSideValue : 0,
            background,
          })
          if (cancelRef.current) {
            patch(it.id, { status: 'queued' })
            return
          }
          patch(it.id, {
            status: 'done',
            result: {
              url: track(r.blob),
              name: `${it.file.name.replace(/\.[^.]+$/, '')}.${format.ext}`,
              size: r.blob.size,
              width: r.width,
              height: r.height,
            },
          })
        } catch (e) {
          patch(it.id, { status: 'error', error: e instanceof Error ? e.message : String(e) })
        }
      }
    } finally {
      setRunning(false)
    }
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
      <Box>
        <Typography variant="h4" component="h1" gutterBottom>
          {t('Đổi định dạng ảnh')}
        </Typography>
        <Typography color="text.secondary">
          {t('Chuyển ảnh sang JPG, PNG hoặc WebP (và AVIF nếu trình duyệt hỗ trợ) — nhiều ảnh một lượt, có thể thu nhỏ luôn.')}
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', color: 'text.secondary' }}>
          <LockIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption">{t('Xử lý ngay trên máy bạn — ảnh không được tải lên đâu cả.')}</Typography>
        </Stack>
      </Box>

      <FileDropzone
        accept="image/*,.heic,.heif"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP, AVIF, GIF, BMP, SVG…')}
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
              fullWidth
              color="primary"
              value={format?.id ?? null}
              disabled={running}
              onChange={(_, id: string | null) => id && setFormatId(id)}
              aria-label={t('Định dạng đích')}
            >
              {formats.map((f) => (
                <ToggleButton key={f.id} value={f.id}>
                  {f.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>

          {format?.lossy ? (
            <Box>
              <Typography variant="body2" id="img-quality-label">
                {tRich('Chất lượng: <b>{quality}%</b>', { b: (c) => <b>{c}</b>, quality })}
              </Typography>
              <Slider
                aria-labelledby="img-quality-label"
                value={quality}
                min={10}
                max={100}
                disabled={running}
                onChange={(_, v) => setQuality(v as number)}
              />
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('PNG không mất dữ liệu nên không có mức chất lượng — file thường lớn hơn JPG/WebP với ảnh chụp.')}
            </Typography>
          )}

          {format && !format.alpha && (
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box
                component="input"
                type="color"
                value={background}
                disabled={running}
                onChange={(e) => setBackground(e.target.value)}
                aria-label={t('Màu nền thay cho vùng trong suốt')}
                sx={{ width: 40, height: 32, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer' }}
              />
              <Typography variant="body2" color="text.secondary">
                {t('JPG không có nền trong suốt — vùng trong suốt sẽ được tô màu này.')}
              </Typography>
            </Stack>
          )}

          <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <FormControlLabel
              control={
                <Switch checked={resize} disabled={running} onChange={(e) => setResize(e.target.checked)} />
              }
              label={t('Thu nhỏ nếu cạnh dài vượt quá')}
            />
            {resize && (
              <TextField
                size="small"
                value={maxSide}
                disabled={running}
                error={maxSideInvalid}
                helperText={maxSideInvalid ? t('Số nguyên từ 1 đến 16384') : undefined}
                onChange={(e) => setMaxSide(e.target.value)}
                sx={{ width: 140 }}
                slotProps={{
                  htmlInput: { inputMode: 'numeric', 'aria-label': t('Cạnh dài tối đa (px)') },
                  input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                }}
              />
            )}
          </Stack>
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <ImageRow key={it.id} item={it} disabled={running} onRemove={() => remove(it)} />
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
                <Button
                  variant="contained"
                  size="large"
                  disabled={!format || maxSideInvalid}
                  onClick={start}
                >
                  {queued > 1
                    ? t('Đổi {count} ảnh sang {format}', { count: queued, format: format?.label ?? '' })
                    : t('Đổi sang {format}', { format: format?.label ?? '' })}
                </Button>
              )}
              {done > 1 && (
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={downloadAll}>
                  {t('Tải tất cả')}
                </Button>
              )}
              {finished > 0 && (
                <Button variant="outlined" disabled={!format || maxSideInvalid} onClick={requeue}>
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
    </Stack>
  )
}

function ImageRow({ item, disabled, onRemove }: { item: Item; disabled: boolean; onRemove: () => void }) {
  const { file, preview, status, result, error } = item
  const delta = result ? Math.round((result.size / file.size - 1) * 100) : 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          component="img"
          src={preview}
          alt=""
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            objectFit: 'cover',
            borderRadius: 1,
            bgcolor: 'action.hover',
          }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && (
              <>
                {' → '}
                <b>{formatBytes(result.size)}</b> · {result.width}×{result.height}
              </>
            )}
          </Typography>
        </Box>
        {status === 'working' && <CircularProgress size={22} />}
        {result && delta !== 0 && (
          <Chip
            label={`${delta > 0 ? '+' : '−'}${Math.abs(delta)}%`}
            color={delta < 0 ? 'success' : 'default'}
            size="small"
          />
        )}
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
