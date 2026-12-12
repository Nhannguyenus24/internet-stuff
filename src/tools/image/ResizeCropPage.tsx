import { useEffect, useRef, useState } from 'react'
import ReactCrop, { centerCrop, makeAspectCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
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
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { detectFormats, loadImage, toBlob, type OutputFormat } from '../image-convert/convert.ts'
import { FormatQuality } from './FormatQuality.tsx'
import { baseName, checkerboard, isImageFile } from './util.ts'

const ASPECTS = [
  { id: 'free', label: t('Tự do'), value: undefined },
  { id: '1:1', label: '1:1', value: 1 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '3:2', label: '3:2', value: 3 / 2 },
  { id: '16:9', label: '16:9', value: 16 / 9 },
  { id: '9:16', label: '9:16', value: 9 / 16 },
] as const

const MAX_SIDE = 16384

interface Source {
  file: File
  url: string
  width: number
  height: number
}

interface Result {
  url: string
  name: string
  size: number
  width: number
  height: number
}

const validSide = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_SIDE

export default function ResizeCropPage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [source, setSource] = useState<Source | null>(null)
  const [loadError, setLoadError] = useState('')
  const [crop, setCrop] = useState<PercentCrop>()
  const [aspectId, setAspectId] = useState<string>('free')
  const [sizeMode, setSizeMode] = useState<'percent' | 'px'>('percent')
  const [percent, setPercent] = useState('100')
  /** Kích thước px người dùng tự gõ; null = bằng đúng vùng cắt */
  const [px, setPx] = useState<{ w: string; h: string } | null>(null)
  const [lock, setLock] = useState(true)
  const [formatId, setFormatId] = useState('jpg')
  const [quality, setQuality] = useState(90)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const urlsRef = useRef(new Set<string>())

  useEffect(() => {
    let alive = true
    detectFormats().then((f) => alive && setFormats(f))
    const urls = urlsRef.current
    return () => {
      alive = false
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

  const open = async (files: File[]) => {
    const file = files.find(isImageFile)
    if (!file) return
    setLoadError('')
    try {
      const img = await loadImage(file)
      release(source?.url)
      release(result?.url)
      setResult(null)
      setError('')
      setCrop(undefined)
      setAspectId('free')
      setPx(null)
      setSource({ file, url: track(file), width: img.naturalWidth || 1024, height: img.naturalHeight || 1024 })
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      setFormatId(ext)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e))
    }
  }

  const aspect = ASPECTS.find((a) => a.id === aspectId)?.value

  const changeAspect = (id: string) => {
    setAspectId(id)
    setPx(null)
    const value = ASPECTS.find((a) => a.id === id)?.value
    if (value && source) {
      setCrop(centerCrop(makeAspectCrop({ unit: '%', width: 90 }, value, source.width, source.height), source.width, source.height))
    }
  }

  // Vùng cắt tính theo pixel của ảnh gốc
  const region = (() => {
    if (!source) return { x: 0, y: 0, w: 1, h: 1 }
    if (!crop || crop.width <= 0 || crop.height <= 0) return { x: 0, y: 0, w: source.width, h: source.height }
    const x = Math.min(source.width - 1, Math.max(0, Math.round((crop.x / 100) * source.width)))
    const y = Math.min(source.height - 1, Math.max(0, Math.round((crop.y / 100) * source.height)))
    const w = Math.min(source.width - x, Math.max(1, Math.round((crop.width / 100) * source.width)))
    const h = Math.min(source.height - y, Math.max(1, Math.round((crop.height / 100) * source.height)))
    return { x, y, w, h }
  })()
  const hasCrop = Boolean(source && (region.w !== source.width || region.h !== source.height))

  const percentValue = Number(percent.replace(',', '.'))
  const percentValid = Number.isFinite(percentValue) && percentValue > 0 && percentValue <= 1000
  const pxW = px?.w ?? String(region.w)
  const pxH = px?.h ?? String(region.h)
  const out =
    sizeMode === 'percent'
      ? {
          w: Math.max(1, Math.round((region.w * percentValue) / 100)),
          h: Math.max(1, Math.round((region.h * percentValue) / 100)),
        }
      : { w: Number(pxW), h: Number(pxH) }
  const sizeValid = (sizeMode === 'px' || percentValid) && validSide(out.w) && validSide(out.h)

  const editPx = (side: 'w' | 'h', value: string) => {
    const next = { w: pxW, h: pxH, [side]: value }
    const n = Number(value)
    if (lock && Number.isFinite(n) && n > 0) {
      if (side === 'w') next.h = String(Math.max(1, Math.round((n * region.h) / region.w)))
      else next.w = String(Math.max(1, Math.round((n * region.w) / region.h)))
    }
    setPx(next)
  }

  const format = formats.find((f) => f.id === formatId) ?? formats[0]

  const exportImage = async () => {
    if (!source || !format || !sizeValid) return
    setBusy(true)
    setError('')
    try {
      const img = await loadImage(source.file)
      const canvas = document.createElement('canvas')
      canvas.width = out.w
      canvas.height = out.h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      if (!format.alpha) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, out.w, out.h)
      }
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, region.x, region.y, region.w, region.h, 0, 0, out.w, out.h)
      const blob = await toBlob(canvas, format.mime, format.lossy ? quality / 100 : undefined)
      canvas.width = canvas.height = 0
      if (!blob || blob.type !== format.mime) throw new Error(t('Không xuất được {format} — ảnh có thể quá lớn.', { format: format.label }))
      release(result?.url)
      setResult({
        url: track(blob),
        name: `${baseName(source.file.name)}-${out.w}x${out.h}.${format.ext}`,
        size: blob.size,
        width: out.w,
        height: out.h,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi kích thước / Cắt ảnh')}
        description={t('Kéo trên ảnh để chọn vùng cắt, rồi đặt kích thước xuất theo pixel hoặc phần trăm.')}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={source ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP, AVIF, GIF, BMP, SVG…')}
        onFiles={open}
      />
      {loadError && <Alert severity="error">{loadError}</Alert>}

      {source && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Stack spacing={1.5}>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
              >
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  value={aspectId}
                  onChange={(_, id: string | null) => id && changeAspect(id)}
                  aria-label={t('Tỉ lệ vùng cắt')}
                  sx={{ flexWrap: 'wrap' }}
                >
                  {ASPECTS.map((a) => (
                    <ToggleButton key={a.id} value={a.id}>
                      {a.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Button
                  size="small"
                  disabled={!hasCrop}
                  onClick={() => {
                    setCrop(undefined)
                    setAspectId('free')
                    setPx(null)
                  }}
                >
                  {t('Bỏ vùng cắt')}
                </Button>
              </Stack>
              <Box sx={{ display: 'flex', justifyContent: 'center', borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover' }}>
                <ReactCrop
                  style={checkerboard}
                  crop={crop}
                  aspect={aspect}
                  keepSelection
                  ruleOfThirds
                  onChange={(_, pc) => {
                    setCrop(pc)
                    setPx(null)
                  }}
                >
                  <img
                    src={source.url}
                    alt={t('Ảnh gốc')}
                    style={{ display: 'block', maxWidth: '100%', maxHeight: '60vh' }}
                  />
                </ReactCrop>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {hasCrop
                  ? tRich('Ảnh gốc {width}×{height} · {size} · vùng cắt <b>{crop}</b>', {
                      b: (c) => <b>{c}</b>,
                      width: source.width,
                      height: source.height,
                      size: formatBytes(source.file.size),
                      crop: `${region.w}×${region.h}`,
                    })
                  : t('Ảnh gốc {width}×{height} · {size}', {
                      width: source.width,
                      height: source.height,
                      size: formatBytes(source.file.size),
                    })}
              </Typography>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Kích thước xuất')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={sizeMode}
                  onChange={(_, m: 'percent' | 'px' | null) => m && setSizeMode(m)}
                  aria-label={t('Cách đặt kích thước')}
                >
                  <ToggleButton value="percent">{t('Theo phần trăm')}</ToggleButton>
                  <ToggleButton value="px">{t('Theo pixel')}</ToggleButton>
                </ToggleButtonGroup>
              </Box>

              {sizeMode === 'percent' ? (
                <TextField
                  size="small"
                  label={t('Tỉ lệ')}
                  value={percent}
                  error={!percentValid}
                  helperText={!percentValid ? t('Nhập số từ 1 đến 1000') : undefined}
                  onChange={(e) => setPercent(e.target.value)}
                  sx={{ maxWidth: 160 }}
                  slotProps={{
                    htmlInput: { inputMode: 'decimal' },
                    input: { endAdornment: <InputAdornment position="end">%</InputAdornment> },
                  }}
                />
              ) : (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <TextField
                    size="small"
                    label={t('Rộng')}
                    value={pxW}
                    error={!validSide(Number(pxW))}
                    onChange={(e) => editPx('w', e.target.value)}
                    sx={{ width: 130 }}
                    slotProps={{
                      htmlInput: { inputMode: 'numeric' },
                      input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                    }}
                  />
                  <TextField
                    size="small"
                    label={t('Cao')}
                    value={pxH}
                    error={!validSide(Number(pxH))}
                    onChange={(e) => editPx('h', e.target.value)}
                    sx={{ width: 130 }}
                    slotProps={{
                      htmlInput: { inputMode: 'numeric' },
                      input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                    }}
                  />
                  <FormControlLabel
                    control={<Switch checked={lock} onChange={(e) => setLock(e.target.checked)} />}
                    label={t('Giữ tỉ lệ')}
                  />
                </Stack>
              )}

              <Typography
                variant="body2"
                color={sizeValid ? 'text.secondary' : 'error'}
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {sizeValid
                  ? tRich('Ảnh xuất ra: <b>{size}</b> px', { b: (c) => <b>{c}</b>, size: `${out.w}×${out.h}` })
                  : t('Kích thước phải là số nguyên từ 1 đến {max} px mỗi cạnh.', { max: MAX_SIDE })}
              </Typography>

              <FormatQuality
                formats={formats}
                formatId={formatId}
                onFormat={setFormatId}
                quality={quality}
                onQuality={setQuality}
                disabled={busy}
              />

              <Box>
                <Button
                  variant="contained"
                  size="large"
                  disabled={busy || !format || !sizeValid}
                  onClick={exportImage}
                >
                  {busy ? t('Đang xuất…') : t('Xuất ảnh')}
                </Button>
              </Box>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </Paper>

          {result && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Box
                  component="img"
                  src={result.url}
                  alt={t('Kết quả')}
                  sx={{ width: 72, height: 72, flexShrink: 0, objectFit: 'contain', borderRadius: 1, ...checkerboard }}
                />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={result.name} sx={{ fontWeight: 500 }}>
                    {result.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {result.width}×{result.height} · {formatBytes(result.size)}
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
            </Paper>
          )}
        </>
      )}
    </Stack>
  )
}
