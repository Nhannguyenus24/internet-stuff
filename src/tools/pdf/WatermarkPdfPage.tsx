import { useEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Select from '@mui/material/Select'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import {
  baseName,
  errorMessage,
  openPdf,
  parseRanges,
  pdfBlob,
  pickPages,
  type LoadedPdf,
} from './lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from './parts.tsx'
import { renderPdfPage } from './thumbs.ts'
import {
  applyWatermark,
  normalizeImage,
  type ImageMark,
  type Position,
  type WatermarkOptions,
} from './watermark.ts'
import { t } from '../../i18n/index.ts'

const POSITIONS: { id: Position; label: string }[] = [
  { id: 'center', label: t('Giữa trang') },
  { id: 'tile', label: t('Lặp kín trang') },
  { id: 'tl', label: t('Góc trên trái') },
  { id: 'tr', label: t('Góc trên phải') },
  { id: 'bl', label: t('Góc dưới trái') },
  { id: 'br', label: t('Góc dưới phải') },
]

function LabeledSlider({
  id,
  label,
  value,
  onChange,
  ...rest
}: {
  id: string
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
}) {
  return (
    <Box>
      <Typography variant="body2" id={id}>
        {label}
      </Typography>
      <Slider aria-labelledby={id} value={value} onChange={(_, v) => onChange(v as number)} {...rest} />
    </Box>
  )
}

export default function WatermarkPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [kind, setKind] = useState<'text' | 'image'>('text')
  const [text, setText] = useState(() => t('BẢN NHÁP'))
  const [fontSize, setFontSize] = useState(64)
  const [color, setColor] = useState('#d32f2f')
  const [bold, setBold] = useState(true)
  const [image, setImage] = useState<(Pick<ImageMark, 'bytes' | 'mime'> & { name: string }) | null>(null)
  const [imageError, setImageError] = useState('')
  const [scale, setScale] = useState(30)
  const [opacity, setOpacity] = useState(30)
  const [rotation, setRotation] = useState(45)
  const [position, setPosition] = useState<Position>('center')
  const [rangeText, setRangeText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const [preview, setPreview] = useState<{ url: string; page: number } | null>(null)
  const [previewError, setPreviewError] = useState('')
  const imageInput = useRef<HTMLInputElement>(null)

  const range = pdf && rangeText.trim() !== '' ? parseRanges(rangeText, pdf.pageCount) : null
  const pageIndices = pdf
    ? range
      ? [...new Set(range.groups.flat())].sort((a, b) => a - b)
      : Array.from({ length: pdf.pageCount }, (_, i) => i)
    : []
  const rangeError = range?.error

  const options = useMemo((): WatermarkOptions | null => {
    const common = { opacity: opacity / 100, rotation, position }
    if (kind === 'text') {
      return text.trim() ? { mark: { kind, text, fontSize, color, bold }, ...common } : null
    }
    return image ? { mark: { kind, bytes: image.bytes, mime: image.mime, scale }, ...common } : null
  }, [kind, text, fontSize, color, bold, image, scale, opacity, rotation, position])
  const missing = kind === 'text' ? t('Nhập nội dung watermark.') : t('Chọn ảnh làm watermark.')

  // Trang dùng để xem trước: trang đầu tiên trong phạm vi áp dụng
  const previewPage = rangeError ? 0 : (pageIndices[0] ?? 0)
  // Tách sẵn riêng trang xem trước để mỗi lần chỉnh không phải đọc lại cả file lớn
  const [sample, setSample] = useState<{ pdf: LoadedPdf; page: number; bytes: Uint8Array } | null>(null)
  useEffect(() => {
    if (!pdf) return
    let alive = true
    pickPages(pdf.bytes, [previewPage]).then(
      (bytes) => alive && setSample({ pdf, page: previewPage, bytes }),
      () => {},
    )
    return () => {
      alive = false
    }
  }, [pdf, previewPage])

  /** URL ảnh xem trước đang hiển thị — để thu hồi khi thay ảnh mới hoặc rời trang */
  const previewUrl = useRef<string | null>(null)
  const showPreview = (next: { url: string; page: number } | null) => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
    previewUrl.current = next?.url ?? null
    setPreview(next)
  }
  const showPreviewRef = useRef(showPreview)
  useEffect(() => {
    showPreviewRef.current = showPreview
  })
  useEffect(() => {
    if (!pdf || !sample || sample.pdf !== pdf) return
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const doc = await openPdf(sample.bytes)
        if (options) await applyWatermark(doc, [0], options)
        const blob = await renderPdfPage(await doc.save(), 1, 900)
        if (!alive) return
        showPreviewRef.current({ url: URL.createObjectURL(blob), page: sample.page })
        setPreviewError('')
      } catch (e) {
        if (alive) setPreviewError(errorMessage(e))
      }
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [pdf, sample, options])

  useEffect(() => () => void (previewUrl.current && URL.revokeObjectURL(previewUrl.current)), [])

  const reset = () => {
    setOutput(null)
    setError('')
  }
  /** Bọc setter: đổi thiết lập nào cũng xoá kết quả cũ */
  const tweak =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v)
      reset()
    }

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    setImageError('')
    try {
      setImage({ ...(await normalizeImage(file)), name: file.name })
      reset()
    } catch (e) {
      setImageError(errorMessage(e))
    }
  }

  const apply = async () => {
    if (!pdf || !options) return
    setBusy(true)
    reset()
    try {
      const doc = await openPdf(pdf.bytes)
      await applyWatermark(doc, pageIndices, options)
      setOutput({
        name: `${baseName(pdf.file.name)}-watermark.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: t('đã chèn vào {count} trang', { count: pageIndices.length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chèn watermark vào PDF')}
        description={t('Đóng dấu chữ hoặc logo lên các trang PDF — chữ tiếng Việt có dấu hiển thị đầy đủ.')}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          setPdf(p)
          showPreview(null)
          setPreviewError('')
          reset()
        }}
      />

      {pdf && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 5fr) minmax(0, 6fr)' } }}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                value={kind}
                disabled={busy}
                onChange={(_, k: 'text' | 'image' | null) => {
                  if (!k || k === kind) return
                  tweak(setKind)(k)
                  // Chữ thường đặt chéo, logo thường để thẳng
                  setRotation(k === 'text' ? 45 : 0)
                }}
              >
                <ToggleButton value="text">{t('Chữ')}</ToggleButton>
                <ToggleButton value="image">{t('Ảnh / logo')}</ToggleButton>
              </ToggleButtonGroup>

              {kind === 'text' ? (
                <>
                  <TextField
                    label={t('Nội dung@@text')}
                    multiline
                    maxRows={4}
                    value={text}
                    disabled={busy}
                    onChange={(e) => tweak(setText)(e.target.value)}
                    slotProps={{ htmlInput: { 'aria-label': t('Nội dung watermark') } }}
                  />
                  <LabeledSlider
                    id="wm-size"
                    label={t('Cỡ chữ: {size} pt', { size: fontSize })}
                    value={fontSize}
                    min={8}
                    max={200}
                    disabled={busy}
                    onChange={tweak(setFontSize)}
                  />
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                    <Box
                      component="input"
                      type="color"
                      value={color}
                      disabled={busy}
                      onChange={(e) => tweak(setColor)(e.target.value)}
                      aria-label={t('Màu chữ')}
                      sx={{ width: 40, height: 32, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer' }}
                    />
                    <Typography variant="body2">{t('Màu chữ')}</Typography>
                    <FormControlLabel
                      control={
                        <Switch checked={bold} disabled={busy} onChange={(e) => tweak(setBold)(e.target.checked)} />
                      }
                      label={t('Chữ đậm')}
                    />
                  </Stack>
                </>
              ) : (
                <>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Button variant="outlined" disabled={busy} onClick={() => imageInput.current?.click()}>
                      {image ? t('Đổi ảnh') : t('Chọn ảnh')}
                    </Button>
                    <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
                      {image?.name ?? t('PNG nền trong suốt cho kết quả đẹp nhất')}
                    </Typography>
                    <input
                      ref={imageInput}
                      type="file"
                      accept="image/*"
                      hidden
                      data-testid="wm-image"
                      onChange={(e) => {
                        void pickImage(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </Stack>
                  {imageError && <Alert severity="error">{imageError}</Alert>}
                  <LabeledSlider
                    id="wm-scale"
                    label={t('Chiều rộng: {scale}% trang', { scale })}
                    value={scale}
                    min={5}
                    max={100}
                    disabled={busy}
                    onChange={tweak(setScale)}
                  />
                </>
              )}

              <LabeledSlider
                id="wm-opacity"
                label={t('Độ đậm: {opacity}%', { opacity })}
                value={opacity}
                min={5}
                max={100}
                disabled={busy}
                onChange={tweak(setOpacity)}
              />
              <LabeledSlider
                id="wm-rotation"
                label={t('Góc xoay: {rotation}°', { rotation })}
                value={rotation}
                min={-90}
                max={90}
                step={5}
                disabled={busy}
                onChange={tweak(setRotation)}
              />
              <FormControl size="small">
                <InputLabel id="wm-position-label">{t('Vị trí@@position')}</InputLabel>
                <Select
                  labelId="wm-position-label"
                  label={t('Vị trí@@position')}
                  value={position}
                  disabled={busy}
                  onChange={(e) => tweak(setPosition)(e.target.value as Position)}
                >
                  {POSITIONS.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                label={t('Áp dụng cho trang')}
                placeholder={t('Để trống = tất cả trang')}
                value={rangeText}
                disabled={busy}
                error={Boolean(rangeError)}
                helperText={rangeError ?? t('vd: 1-3, 5 — tài liệu có {count} trang', { count: pdf.pageCount })}
                onChange={(e) => tweak(setRangeText)(e.target.value)}
                slotProps={{ htmlInput: { 'aria-label': t('Áp dụng cho trang') } }}
              />
            </Stack>
          </Paper>

          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mb: 1 }}>
              {preview ? t('Xem trước — trang {n}', { n: preview.page + 1 }) : t('Xem trước')}
            </Typography>
            {previewError ? (
              <Alert severity="warning">{t('Không dựng được bản xem trước. {error}', { error: previewError })}</Alert>
            ) : preview ? (
              <Box
                component="img"
                src={preview.url}
                alt={t('Xem trước trang {n} có watermark', { n: preview.page + 1 })}
                data-testid="wm-preview"
                sx={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: 640,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 1,
                }}
              />
            ) : (
              <LinearProgress />
            )}
          </Box>
        </Box>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không chèn được watermark. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Button
            variant="contained"
            size="large"
            disabled={busy || !options || Boolean(rangeError) || pageIndices.length === 0}
            onClick={apply}
          >
            {t('Chèn watermark')}
          </Button>
          {!options && (
            <Typography variant="body2" color="text.secondary">
              {missing}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
