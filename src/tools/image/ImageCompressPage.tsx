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
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { convertImage, detectFormats, type OutputFormat } from '../image-convert/convert.ts'
import { baseName, isImageFile } from './util.ts'

type Target = 'auto' | 'jpg' | 'webp'

interface Result {
  url: string
  name: string
  size: number
  width: number
  height: number
  /** Nén xong không nhỏ hơn → trả lại file gốc */
  keptOriginal: boolean
}

interface Item {
  id: number
  file: File
  preview: string
  status: 'queued' | 'working' | 'done' | 'error'
  result?: Result
  error?: string
}

let nextId = 1

/** "Tự động": JPG giữ JPG, WebP giữ WebP, còn lại (PNG, GIF, BMP…) → WebP để giữ nền trong suốt. */
function pickFormat(file: File, target: Target, formats: OutputFormat[]): OutputFormat | undefined {
  const byId = (id: string) => formats.find((f) => f.id === id)
  if (target !== 'auto') return byId(target)
  if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) return byId('jpg')
  return byId('webp') ?? byId('jpg')
}

export default function ImageCompressPage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [target, setTarget] = useState<Target>('auto')
  const [quality, setQuality] = useState(75)
  const [resize, setResize] = useState(false)
  const [maxSide, setMaxSide] = useState('1920')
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

  const hasWebp = formats.some((f) => f.id === 'webp')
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
    const images = files.filter(isImageFile)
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
    if (queue.length === 0) return
    cancelRef.current = false
    setRunning(true)
    try {
      for (const it of queue) {
        if (cancelRef.current) return
        patch(it.id, { status: 'working' })
        try {
          const format = pickFormat(it.file, target, formats)
          if (!format) throw new Error(t('Trình duyệt này không xuất được định dạng đã chọn.'))
          const r = await convertImage(it.file, {
            format,
            quality,
            maxSide: resize ? maxSideValue : 0,
            background: '#ffffff',
          })
          if (cancelRef.current) {
            patch(it.id, { status: 'queued' })
            return
          }
          const keptOriginal = r.blob.size >= it.file.size
          patch(it.id, {
            status: 'done',
            result: {
              url: track(keptOriginal ? it.file : r.blob),
              name: keptOriginal ? it.file.name : `${baseName(it.file.name)}-nen.${format.ext}`,
              size: keptOriginal ? it.file.size : r.blob.size,
              width: r.width,
              height: r.height,
              keptOriginal,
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
  const done = items.filter((it) => it.status === 'done')
  const finished = items.filter((it) => it.status === 'done' || it.status === 'error').length
  const before = done.reduce((n, it) => n + it.file.size, 0)
  const after = done.reduce((n, it) => n + (it.result?.size ?? 0), 0)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Nén ảnh')}
        description={t('Giảm dung lượng ảnh bằng cách nén lại với chất lượng bạn chọn — nhiều ảnh một lượt.')}
      />

      <FileDropzone
        accept="image/*"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP, GIF, BMP…')}
        onFiles={addFiles}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Định dạng sau khi nén')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={target}
              disabled={running}
              onChange={(_, next: Target | null) => next && setTarget(next)}
              aria-label={t('Định dạng sau khi nén')}
            >
              <ToggleButton value="auto">{t('Tự động')}</ToggleButton>
              <ToggleButton value="jpg">JPG</ToggleButton>
              {hasWebp && <ToggleButton value="webp">WebP</ToggleButton>}
            </ToggleButtonGroup>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {target === 'auto' &&
                t(
                  'Tự động: JPG vẫn là JPG, WebP vẫn là WebP; PNG và các loại khác chuyển sang WebP để giữ được nền trong suốt.',
                )}
              {target === 'jpg' && t('Mọi ảnh thành JPG — vùng trong suốt sẽ thành nền trắng.')}
              {target === 'webp' && t('Mọi ảnh thành WebP — nhỏ nhất, giữ được nền trong suốt.')}
            </Typography>
          </Box>

          <Box>
            <Typography variant="body2" id="compress-quality-label">
              {tRich('Chất lượng: <b>{quality}%</b>', { b: (c) => <b>{c}</b>, quality })}
            </Typography>
            <Slider
              aria-labelledby="compress-quality-label"
              value={quality}
              min={10}
              max={95}
              disabled={running}
              onChange={(_, v) => setQuality(v as number)}
              marks={[{ value: 40, label: t('Nhỏ') }, { value: 75, label: t('Cân bằng') }, { value: 90, label: t('Đẹp') }]}
            />
          </Box>

          <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Switch checked={resize} disabled={running} onChange={(e) => setResize(e.target.checked)} />}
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

          <Alert severity="info" variant="outlined">
            {t(
              'Không có chế độ nén PNG giữ nguyên là PNG: trình duyệt chỉ ghi PNG không mất dữ liệu nên file gần như không nhỏ đi. Muốn nhỏ hơn mà vẫn trong suốt, hãy dùng WebP. Ảnh GIF động chỉ giữ khung hình đầu.',
            )}
          </Alert>
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <Row key={it.id} item={it} disabled={running} onRemove={() => remove(it)} />
          ))}
        </Stack>
      )}

      {done.length > 1 && after < before && (
        <Alert severity="success" variant="outlined">
          {t('Tổng cộng {before} → {after}, tiết kiệm {percent}%.', {
            before: formatBytes(before),
            after: formatBytes(after),
            percent: Math.round((1 - after / before) * 100),
          })}
        </Alert>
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
                <Button variant="contained" size="large" disabled={formats.length === 0 || maxSideInvalid} onClick={start}>
                  {queued > 1 ? t('Nén {count} ảnh', { count: queued }) : t('Nén ngay')}
                </Button>
              )}
              {done.length > 1 && (
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={downloadAll}>
                  {t('Tải tất cả')}
                </Button>
              )}
              {finished > 0 && (
                <Button variant="outlined" disabled={maxSideInvalid} onClick={requeue}>
                  {t('Nén lại với thiết lập hiện tại')}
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
  const { file, preview, status, result, error } = item
  const percent = result ? Math.round((1 - result.size / file.size) * 100) : 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          component="img"
          src={preview}
          alt=""
          sx={{ width: 48, height: 48, flexShrink: 0, objectFit: 'cover', borderRadius: 1, bgcolor: 'action.hover' }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && !result.keptOriginal && (
              <>
                {' → '}
                <b>{formatBytes(result.size)}</b> · {result.width}×{result.height}
              </>
            )}
          </Typography>
        </Box>
        {status === 'working' && <CircularProgress size={22} />}
        {result && !result.keptOriginal && <Chip label={`−${percent}%`} color="success" size="small" />}
        {result && (
          <Button
            component="a"
            href={result.url}
            download={result.name}
            variant={result.keptOriginal ? 'text' : 'contained'}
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
      {result?.keptOriginal && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          {t('Ảnh đã được tối ưu sẵn, nén lại không nhỏ hơn — giữ nguyên bản gốc.')}
        </Alert>
      )}
    </Paper>
  )
}
