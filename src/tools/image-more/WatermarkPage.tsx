import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import GridOnIcon from '@mui/icons-material/GridOn'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { detectFormats, loadImage, toBlob, type OutputFormat } from '../image-convert/convert.ts'
import { FormatQuality } from '../image/FormatQuality.tsx'
import { baseName, checkerboard, isImageFile } from '../image/util.ts'
import { downloadZip } from '../image/zip.ts'
import { sameFormat, usePasteImages } from './hooks.ts'
import { ColorSwatch, LabeledSlider } from './ui.tsx'
import { drawWatermark, type Anchor, type WatermarkSettings } from './watermark.ts'

const FONTS = [
  { id: 'sans', label: t('Không chân'), css: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif' },
  { id: 'serif', label: t('Có chân'), css: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: t('Đơn cách'), css: 'ui-monospace, Menlo, Consolas, "Courier New", monospace' },
  { id: 'impact', label: 'Impact', css: 'Impact, "Arial Black", "Helvetica Neue", sans-serif' },
  { id: 'script', label: t('Viết tay'), css: '"Brush Script MT", "Segoe Script", "Comic Sans MS", cursive' },
] as const

const ANCHORS: { id: Anchor; label: string }[] = [
  { id: 'tl', label: t('Góc trên trái') },
  { id: 'tc', label: t('Giữa trên') },
  { id: 'tr', label: t('Góc trên phải') },
  { id: 'ml', label: t('Giữa trái') },
  { id: 'mc', label: t('Chính giữa') },
  { id: 'mr', label: t('Giữa phải') },
  { id: 'bl', label: t('Góc dưới trái') },
  { id: 'bc', label: t('Giữa dưới') },
  { id: 'br', label: t('Góc dưới phải') },
]

const PREVIEW_MAX = 1200

interface Result {
  url: string
  name: string
  blob: Blob
}

interface Item {
  id: number
  file: File
  preview: string
  status: 'idle' | 'working' | 'done' | 'error'
  result?: Result
  error?: string
}

interface Logo {
  file: File
  img: HTMLImageElement
}

let nextId = 1

export default function WatermarkPage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [logo, setLogo] = useState<Logo | null>(null)
  const [fontId, setFontId] = useState<string>('sans')
  const [s, setS] = useState<WatermarkSettings>(() => ({
    mode: 'text',
    text: t('© Tên của bạn'),
    font: FONTS[0].css,
    bold: true,
    color: '#ffffff',
    shadow: true,
    opacity: 70,
    size: 6,
    rotation: 0,
    placement: 'br',
    margin: 3,
    gap: 12,
  }))
  const [formatId, setFormatId] = useState('auto')
  const [quality, setQuality] = useState(90)
  const [running, setRunning] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const urlsRef = useRef(new Set<string>())
  const cancelRef = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const logoInput = useRef<HTMLInputElement>(null)
  /** Ảnh đã giải mã cho khung xem trước, theo id */
  const [decoded, setDecoded] = useState(() => new Map<number, HTMLImageElement>())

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

  /** Thiết lập đổi → kết quả cũ không còn đúng */
  const invalidate = () => {
    items.forEach((it) => release(it.result?.url))
    setItems((list) => list.map(({ id, file, preview }) => ({ id, file, preview, status: 'idle' })))
  }
  const set = <K extends keyof WatermarkSettings>(key: K, value: WatermarkSettings[K]) => {
    setS((prev) => ({ ...prev, [key]: value }))
    invalidate()
  }

  const addFiles = (files: File[]) => {
    const images = files.filter(isImageFile)
    if (images.length === 0) return
    const added = images.map((file): Item => ({ id: nextId++, file, preview: track(file), status: 'idle' }))
    setItems((list) => [...list, ...added])
    setSelected((cur) => cur ?? added[0].id)
  }
  usePasteImages(addFiles)

  const remove = (it: Item) => {
    release(it.preview)
    release(it.result?.url)
    setDecoded((m) => {
      const next = new Map(m)
      next.delete(it.id)
      return next
    })
    const rest = items.filter((x) => x.id !== it.id)
    setItems(rest)
    if (selected === it.id) setSelected(rest[0]?.id ?? null)
  }
  const clearAll = () => {
    items.forEach((it) => {
      release(it.preview)
      release(it.result?.url)
    })
    setDecoded(new Map())
    setItems([])
    setSelected(null)
  }

  const pickLogo = async (file?: File) => {
    if (!file) return
    try {
      const img = await loadImage(file)
      setLogo({ file, img })
      setS((prev) => ({ ...prev, mode: 'logo' }))
      invalidate()
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : String(e))
    }
  }

  // Giải mã ảnh đang xem trước (một lần cho mỗi ảnh)
  const selectedFile = items.find((it) => it.id === selected)?.file
  const previewImg = selected !== null ? (decoded.get(selected) ?? null) : null
  useEffect(() => {
    if (selected === null || !selectedFile || decoded.has(selected)) return
    let alive = true
    loadImage(selectedFile)
      .then((img) => {
        if (!alive) return
        setPreviewError('')
        setDecoded((m) => new Map(m).set(selected, img))
      })
      .catch((e) => alive && setPreviewError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [selected, selectedFile, decoded])

  // Vẽ khung xem trước
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !previewImg) return
    const w0 = previewImg.naturalWidth || 1024
    const h0 = previewImg.naturalHeight || 1024
    const k = Math.min(1, PREVIEW_MAX / Math.max(w0, h0))
    const w = Math.max(1, Math.round(w0 * k))
    const h = Math.max(1, Math.round(h0 * k))
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(previewImg, 0, 0, w, h)
    drawWatermark(ctx, w, h, s, logo?.img)
  }, [previewImg, s, logo])

  const pickFormat = (file: File) => {
    const f = formats.find((x) => x.id === formatId)
    return f ? { mime: f.mime, ext: f.ext, lossy: f.lossy, alpha: f.alpha } : { ...sameFormat(file), lossy: true, alpha: sameFormat(file).mime !== 'image/jpeg' }
  }

  const render = async (it: Item): Promise<Result> => {
    const img = await loadImage(it.file)
    const w = img.naturalWidth || 1024
    const h = img.naturalHeight || 1024
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
    const fmt = pickFormat(it.file)
    if (!fmt.alpha) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.drawImage(img, 0, 0, w, h)
    drawWatermark(ctx, w, h, s, logo?.img)
    const blob = await toBlob(canvas, fmt.mime, fmt.mime === 'image/png' ? undefined : quality / 100)
    canvas.width = canvas.height = 0
    if (!blob) throw new Error(t('Không xuất được ảnh — ảnh có thể quá lớn.'))
    return { blob, url: track(blob), name: `${baseName(it.file.name)}-watermark.${fmt.ext}` }
  }

  const start = async () => {
    const queue = items.filter((it) => it.status !== 'done')
    cancelRef.current = false
    setRunning(true)
    try {
      for (const it of queue) {
        if (cancelRef.current) return
        patch(it.id, { status: 'working' })
        try {
          patch(it.id, { status: 'done', result: await render(it) })
        } catch (e) {
          patch(it.id, { status: 'error', error: e instanceof Error ? e.message : String(e) })
        }
      }
    } finally {
      setRunning(false)
    }
  }

  const outputFormats: OutputFormat[] = [
    { id: 'auto', label: t('Như ảnh gốc'), mime: '', ext: '', lossy: true, alpha: true },
    ...formats.filter((f) => f.id !== 'avif'),
  ]
  const ready = s.mode === 'text' ? s.text.trim().length > 0 : !!logo
  const pending = items.filter((it) => it.status !== 'done').length
  const done = items.filter((it): it is Item & { result: Result } => !!it.result)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chèn watermark vào ảnh')}
        description={t('Đóng dấu chữ hoặc logo lên ảnh — chọn vị trí, độ mờ, cỡ, góc xoay hoặc lặp chéo kín ảnh; xem trước ngay và xử lý nhiều ảnh một lượt.')}
      />

      <FileDropzone
        accept="image/*"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn, hoặc dán (Ctrl+V) — JPG, PNG, WebP…')}
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 5fr) minmax(0, 7fr)' }, alignItems: 'start' }}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                value={s.mode}
                disabled={running}
                onChange={(_, m: 'text' | 'logo' | null) => {
                  if (!m) return
                  setS((prev) => ({ ...prev, mode: m, size: m === 'logo' ? 25 : 6 }))
                  invalidate()
                }}
              >
                <ToggleButton value="text">{t('Chữ')}</ToggleButton>
                <ToggleButton value="logo">{t('Ảnh / logo')}</ToggleButton>
              </ToggleButtonGroup>

              {s.mode === 'text' ? (
                <>
                  <TextField
                    label={t('Nội dung watermark')}
                    multiline
                    maxRows={4}
                    value={s.text}
                    disabled={running}
                    onChange={(e) => set('text', e.target.value)}
                  />
                  <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <TextField
                      select
                      size="small"
                      label={t('Phông chữ')}
                      value={fontId}
                      disabled={running}
                      onChange={(e) => {
                        const f = FONTS.find((x) => x.id === e.target.value) ?? FONTS[0]
                        setFontId(f.id)
                        set('font', f.css)
                      }}
                      sx={{ minWidth: 150 }}
                    >
                      {FONTS.map((f) => (
                        <MenuItem key={f.id} value={f.id} sx={{ fontFamily: f.css }}>
                          {f.label}
                        </MenuItem>
                      ))}
                    </TextField>
                    <ColorSwatch label={t('Màu chữ')} value={s.color} disabled={running} onChange={(c) => set('color', c)} />
                  </Stack>
                  <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <FormControlLabel
                      control={<Switch checked={s.bold} disabled={running} onChange={(e) => set('bold', e.target.checked)} />}
                      label={t('Chữ đậm')}
                    />
                    <FormControlLabel
                      control={<Switch checked={s.shadow} disabled={running} onChange={(e) => set('shadow', e.target.checked)} />}
                      label={t('Đổ bóng cho dễ đọc')}
                    />
                  </Stack>
                </>
              ) : (
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Button variant="outlined" disabled={running} onClick={() => logoInput.current?.click()}>
                    {logo ? t('Đổi ảnh') : t('Chọn ảnh')}
                  </Button>
                  <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
                    {logo?.file.name ?? t('PNG nền trong suốt cho kết quả đẹp nhất')}
                  </Typography>
                  <input
                    ref={logoInput}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      void pickLogo(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                </Stack>
              )}

              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Vị trí')}
                </Typography>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box
                    role="radiogroup"
                    aria-label={t('Vị trí')}
                    sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 32px)', gap: 0.5, flexShrink: 0 }}
                  >
                    {ANCHORS.map((a) => {
                      const on = s.placement === a.id
                      return (
                        <Tooltip key={a.id} title={a.label}>
                          <ButtonBase
                            role="radio"
                            aria-checked={on}
                            aria-label={a.label}
                            disabled={running}
                            onClick={() => set('placement', a.id)}
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1,
                              border: 1,
                              borderColor: on ? 'primary.main' : 'divider',
                              bgcolor: on ? 'primary.main' : 'transparent',
                              '&::after': {
                                content: '""',
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: on ? 'primary.contrastText' : 'text.disabled',
                              },
                            }}
                          />
                        </Tooltip>
                      )
                    })}
                  </Box>
                  <ToggleButton
                    value="tile"
                    size="small"
                    color="primary"
                    selected={s.placement === 'tile'}
                    disabled={running}
                    onChange={() => {
                      setS((prev) => ({ ...prev, placement: 'tile', rotation: prev.rotation === 0 ? -30 : prev.rotation }))
                      invalidate()
                    }}
                    sx={{ gap: 1 }}
                  >
                    <GridOnIcon fontSize="small" />
                    {t('Lặp chéo kín ảnh')}
                  </ToggleButton>
                </Stack>
              </Box>

              <LabeledSlider
                id="wm-size"
                label={t('Kích thước: {value}% cạnh ngắn của ảnh', { value: s.size })}
                value={s.size}
                min={2}
                max={s.mode === 'logo' ? 80 : 30}
                step={0.5}
                disabled={running}
                onChange={(v) => set('size', v)}
              />
              <LabeledSlider
                id="wm-opacity"
                label={t('Độ đậm: {value}%', { value: s.opacity })}
                value={s.opacity}
                min={5}
                max={100}
                disabled={running}
                onChange={(v) => set('opacity', v)}
              />
              <LabeledSlider
                id="wm-rotation"
                label={t('Góc xoay: {value}°', { value: s.rotation })}
                value={s.rotation}
                min={-90}
                max={90}
                disabled={running}
                onChange={(v) => set('rotation', v)}
              />
              {s.placement === 'tile' ? (
                <LabeledSlider
                  id="wm-gap"
                  label={t('Khoảng cách giữa các dấu: {value}%', { value: s.gap })}
                  value={s.gap}
                  min={2}
                  max={60}
                  disabled={running}
                  onChange={(v) => set('gap', v)}
                />
              ) : (
                <LabeledSlider
                  id="wm-margin"
                  label={t('Cách mép: {value}%', { value: s.margin })}
                  value={s.margin}
                  min={0}
                  max={20}
                  step={0.5}
                  disabled={running}
                  onChange={(v) => set('margin', v)}
                />
              )}

              <FormatQuality
                formats={outputFormats}
                formatId={formatId}
                onFormat={(id) => {
                  setFormatId(id)
                  invalidate()
                }}
                quality={quality}
                onQuality={(q) => {
                  setQuality(q)
                  invalidate()
                }}
                disabled={running}
              />
            </Stack>
          </Paper>

          <Stack spacing={1.5} sx={{ minWidth: 0, position: { md: 'sticky' }, top: { md: 80 } }}>
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Box sx={{ ...checkerboard, borderRadius: 1, overflow: 'hidden', display: 'grid', placeItems: 'center', minHeight: 120 }}>
                <Box
                  component="canvas"
                  ref={canvasRef}
                  aria-label={t('Xem trước')}
                  sx={{ display: previewImg ? 'block' : 'none', maxWidth: '100%', maxHeight: '65vh', height: 'auto' }}
                />
                {!previewImg && !previewError && <CircularProgress size={28} />}
              </Box>
              {previewError && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {previewError}
                </Alert>
              )}
            </Paper>
            {items.length > 1 && (
              <Typography variant="body2" color="text.secondary">
                {t('Bấm vào một ảnh bên dưới để xem trước ảnh đó.')}
              </Typography>
            )}
          </Stack>
        </Box>
      )}

      {items.length > 0 && (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(180px, 100%), 1fr))' }}>
          {items.map((it) => (
            <Card
              key={it.id}
              item={it}
              active={it.id === selected}
              disabled={running}
              onSelect={() => setSelected(it.id)}
              onRemove={() => remove(it)}
            />
          ))}
        </Box>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {running ? (
            <Button variant="outlined" color="inherit" onClick={() => (cancelRef.current = true)}>
              {t('Huỷ')}
            </Button>
          ) : (
            <>
              {pending > 0 && (
                <Button variant="contained" size="large" disabled={!ready || formats.length === 0} onClick={start}>
                  {pending > 1 ? t('Đóng dấu {count} ảnh', { count: pending }) : t('Đóng dấu ảnh')}
                </Button>
              )}
              {done.length > 1 && (
                <Button
                  variant="contained"
                  startIcon={<FolderZipIcon />}
                  onClick={() => downloadZip(done.map((it) => it.result), 'anh-watermark.zip')}
                >
                  {t('Tải tất cả (.zip)')}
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

function Card({
  item,
  active,
  disabled,
  onSelect,
  onRemove,
}: {
  item: Item
  active: boolean
  disabled: boolean
  onSelect: () => void
  onRemove: () => void
}) {
  const { file, preview, status, result, error } = item
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0, borderColor: active ? 'primary.main' : 'divider', borderWidth: active ? 2 : 1 }}>
      <ButtonBase
        onClick={onSelect}
        aria-label={t('Xem trước {name}', { name: file.name })}
        sx={{ ...checkerboard, width: '100%', aspectRatio: '4 / 3', borderRadius: 1, overflow: 'hidden' }}
      >
        <Box component="img" src={result?.url ?? preview} alt="" sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </ButtonBase>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(result?.blob.size ?? file.size)}
          </Typography>
        </Box>
        {status === 'working' && <CircularProgress size={20} />}
        {result && (
          <Tooltip title={t('Tải về')}>
            <IconButton component="a" href={result.url} download={result.name} color="primary" size="small" aria-label={t('Tải về')}>
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Tooltip>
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
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
    </Paper>
  )
}
