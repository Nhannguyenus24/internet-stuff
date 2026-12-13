import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import ImageIcon from '@mui/icons-material/Image'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { formatHsl, formatRgb, luminance, rgbToHsl, toHex } from '../color/colorMath.ts'
import { loadImage } from '../image-convert/convert.ts'
import { isImageFile } from '../image/util.ts'
import {
  exportPalette,
  extractPalette,
  paletteHex,
  paletteHsl,
  paletteRgb,
  type ExportFormat,
  type PaletteColor,
  type PaletteMethod,
} from './palette.ts'

type SortKey = 'share' | 'light' | 'hue'

/** Cạnh dài tối đa của ảnh dùng để phân tích (đủ chính xác, chạy tức thì) */
const ANALYZE_SIDE = 256
/** Cạnh dài tối đa của ảnh hiển thị để bấm lấy màu */
const VIEW_SIDE = 1600

const FORMATS: { id: ExportFormat; label: string; ext: string; mime: string }[] = [
  { id: 'css', label: 'CSS', ext: 'css', mime: 'text/css' },
  { id: 'scss', label: 'SCSS', ext: 'scss', mime: 'text/x-scss' },
  { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { id: 'tailwind', label: 'Tailwind v3', ext: 'js', mime: 'text/javascript' },
  { id: 'tailwind4', label: 'Tailwind v4', ext: 'css', mime: 'text/css' },
]

/** Ảnh mẫu vẽ sẵn: hoàng hôn trên biển. */
function sampleCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 900
  c.height = 600
  const ctx = c.getContext('2d')
  if (!ctx) return c
  const sky = ctx.createLinearGradient(0, 0, 0, 380)
  sky.addColorStop(0, '#2b1055')
  sky.addColorStop(0.55, '#d4418e')
  sky.addColorStop(1, '#ffb88c')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 900, 380)
  ctx.fillStyle = '#ffe29a'
  ctx.beginPath()
  ctx.arc(450, 360, 90, Math.PI, 0)
  ctx.fill()
  const sea = ctx.createLinearGradient(0, 380, 0, 600)
  sea.addColorStop(0, '#1f4e79')
  sea.addColorStop(1, '#0b1d3a')
  ctx.fillStyle = sea
  ctx.fillRect(0, 380, 900, 220)
  ctx.fillStyle = 'rgba(255, 226, 154, 0.55)'
  for (let i = 0; i < 9; i++) ctx.fillRect(450 - 80 + i * 6, 395 + i * 22, 160 - i * 12, 6)
  ctx.fillStyle = '#14213d'
  ctx.beginPath()
  ctx.moveTo(0, 380)
  ctx.lineTo(140, 250)
  ctx.lineTo(260, 330)
  ctx.lineTo(330, 290)
  ctx.lineTo(420, 380)
  ctx.closePath()
  ctx.fill()
  return c
}

function sorted(colors: PaletteColor[], key: SortKey): PaletteColor[] {
  if (key === 'share') return colors
  if (key === 'light') return [...colors].sort((a, b) => luminance(b) - luminance(a))
  // Theo sắc độ; màu gần xám xếp cuối theo độ sáng
  return [...colors].sort((a, b) => {
    const ha = rgbToHsl(a)
    const hb = rgbToHsl(b)
    const ga = ha.s < 12 ? 1 : 0
    const gb = hb.s < 12 ? 1 : 0
    return ga - gb || (ga ? hb.l - ha.l : ha.h - hb.h)
  })
}

export default function PalettePage() {
  const [source, setSource] = useState<{ canvas: HTMLCanvasElement; name: string } | null>(null)
  const [pixels, setPixels] = useState<Uint8ClampedArray | null>(null)
  const [count, setCount] = useState(6)
  const [method, setMethod] = useState<PaletteMethod>('kmeans')
  const [sortKey, setSortKey] = useState<SortKey>('share')
  const [format, setFormat] = useState<ExportFormat>('css')
  const [prefix, setPrefix] = useState('palette')
  const [picked, setPicked] = useState<{ hex: string; rgb: string; hsl: string; x: number; y: number } | null>(null)
  const [error, setError] = useState('')
  const viewRef = useRef<HTMLCanvasElement>(null)

  const analyze = (canvas: HTMLCanvasElement, name: string) => {
    // Bản nhỏ để phân tích
    const s = Math.min(1, ANALYZE_SIDE / Math.max(canvas.width, canvas.height))
    const small = document.createElement('canvas')
    small.width = Math.max(1, Math.round(canvas.width * s))
    small.height = Math.max(1, Math.round(canvas.height * s))
    const ctx = small.getContext('2d', { willReadFrequently: true })
    if (!ctx) {
      setError(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      return
    }
    ctx.imageSmoothingQuality = 'medium'
    ctx.drawImage(canvas, 0, 0, small.width, small.height)
    const data = ctx.getImageData(0, 0, small.width, small.height).data
    setPixels(data)
    setSource({ canvas, name })
    setPicked(null)
    setError('')
  }

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    try {
      const img = await loadImage(f)
      const w = img.naturalWidth || 600
      const h = img.naturalHeight || 400
      const s = Math.min(1, VIEW_SIDE / Math.max(w, h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * s))
      canvas.height = Math.max(1, Math.round(h * s))
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      analyze(canvas, f.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  // Dán ảnh bằng Ctrl+V
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find(isImageFile)
      if (file) {
        e.preventDefault()
        void open([file])
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  // Chép ảnh nguồn sang canvas hiển thị
  useEffect(() => {
    const view = viewRef.current
    if (!view || !source) return
    view.width = source.canvas.width
    view.height = source.canvas.height
    view.getContext('2d', { willReadFrequently: true })?.drawImage(source.canvas, 0, 0)
  }, [source])

  const palette = useMemo(() => (pixels ? extractPalette(pixels, count, method) : []), [pixels, count, method])
  const shown = useMemo(() => sorted(palette, sortKey), [palette, sortKey])
  const output = useMemo(() => (shown.length ? exportPalette(shown, format, prefix) : ''), [shown, format, prefix])
  const fmt = FORMATS.find((f) => f.id === format) ?? FORMATS[0]

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget
    const r = canvas.getBoundingClientRect()
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * canvas.width)))
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * canvas.height)))
    const d = canvas.getContext('2d', { willReadFrequently: true })?.getImageData(x, y, 1, 1).data
    if (!d) return
    const c = { r: d[0], g: d[1], b: d[2], a: 1 }
    setPicked({ hex: toHex(c), rgb: formatRgb(c), hsl: formatHsl(c), x: x / canvas.width, y: y / canvas.height })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Lấy bảng màu từ ảnh')}
        description={t(
          'Tìm các màu chủ đạo trong ảnh kèm tỉ lệ phần trăm, bấm vào ảnh để lấy màu từng điểm, rồi chép mã HEX / RGB / HSL hoặc xuất ra CSS, JSON, Tailwind.',
        )}
      />

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' }, alignItems: 'stretch' }}>
        <FileDropzone
          accept="image/*"
          multiple={false}
          title={source ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
          subtitle={t('hoặc bấm để chọn, hoặc dán bằng Ctrl+V — JPG, PNG, WebP…')}
          onFiles={open}
        />
        <Button variant="outlined" startIcon={<ImageIcon />} onClick={() => analyze(sampleCanvas(), 'sample')}>
          {t('Dùng ảnh mẫu')}
        </Button>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}

      {source && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.2fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Bấm vào một điểm trên ảnh để lấy màu.')}
            </Typography>
            <Box sx={{ position: 'relative', width: 'fit-content', maxWidth: '100%', mx: 'auto' }}>
              <Box
                component="canvas"
                ref={viewRef}
                onClick={pick}
                aria-label={t('Ảnh để lấy màu')}
                sx={{ display: 'block', maxWidth: '100%', maxHeight: 520, cursor: 'crosshair', borderRadius: 1 }}
              />
              {picked && (
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    left: `${picked.x * 100}%`,
                    top: `${picked.y * 100}%`,
                    width: 18,
                    height: 18,
                    transform: 'translate(-50%, -50%)',
                    borderRadius: '50%',
                    border: '2px solid #fff',
                    boxShadow: '0 0 0 1px rgba(0,0,0,.6), 0 1px 4px rgba(0,0,0,.5)',
                    bgcolor: picked.hex,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </Box>
            {picked && (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Box sx={{ width: 44, height: 44, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: picked.hex, flexShrink: 0 }} />
                {[picked.hex, picked.rgb, picked.hsl].map((v) => (
                  <Stack key={v} direction="row" sx={{ alignItems: 'center' }}>
                    <Typography sx={{ fontFamily: MONO, fontSize: '0.9375rem' }}>{v}</Typography>
                    <CopyButton text={v} />
                  </Stack>
                ))}
              </Stack>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="body2" id="palette-count">
                  {tRich('Số màu: <b>{count}</b>', { b: (c) => <b>{c}</b>, count })}
                </Typography>
                <Slider
                  aria-labelledby="palette-count"
                  min={3}
                  max={12}
                  step={1}
                  marks
                  value={count}
                  onChange={(_, v) => setCount(v as number)}
                />
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Thuật toán')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={method}
                  onChange={(_, m: PaletteMethod | null) => m && setMethod(m)}
                  aria-label={t('Thuật toán')}
                >
                  <ToggleButton value="kmeans">{t('K-means (sát màu nhất)')}</ToggleButton>
                  <ToggleButton value="median">{t('Median cut (nhanh, đều)')}</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Sắp xếp')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={sortKey}
                  onChange={(_, k: SortKey | null) => k && setSortKey(k)}
                  aria-label={t('Sắp xếp')}
                >
                  <ToggleButton value="share">{t('Nhiều → ít')}</ToggleButton>
                  <ToggleButton value="light">{t('Sáng → tối')}</ToggleButton>
                  <ToggleButton value="hue">{t('Theo sắc độ')}</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              {palette.length < count && palette.length > 0 && (
                <Alert severity="info">{t('Ảnh chỉ có {count} màu khác biệt rõ.', { count: palette.length })}</Alert>
              )}
              {palette.length === 0 && <Alert severity="warning">{t('Ảnh trong suốt hoàn toàn — không có màu để lấy.')}</Alert>}
            </Stack>
          </Paper>
        </Box>
      )}

      {shown.length > 0 && (
        <Section title={t('Bảng màu')}>
          <Box
            role="img"
            aria-label={t('Tỉ lệ các màu trong ảnh')}
            sx={{ display: 'flex', height: 56, borderRadius: 1.5, overflow: 'hidden', border: 1, borderColor: 'divider', mb: 2.5 }}
          >
            {shown.map((c, i) => (
              <Tooltip key={i} title={`${paletteHex(c)} · ${(c.share * 100).toFixed(1)}%`}>
                <Box sx={{ flexGrow: c.share, flexBasis: 0, minWidth: 6, bgcolor: paletteHex(c) }} />
              </Tooltip>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(230px, 100%), 1fr))' }}>
            {shown.map((c, i) => {
              const hex = paletteHex(c)
              const light = luminance(c) > 0.4
              return (
                <Paper key={i} variant="outlined" sx={{ overflow: 'hidden' }}>
                  <Box
                    sx={{
                      height: 72,
                      bgcolor: hex,
                      color: light ? '#111' : '#fff',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'space-between',
                      p: 1,
                    }}
                  >
                    <Typography sx={{ fontWeight: 700, fontFamily: MONO }}>{hex}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {(c.share * 100).toFixed(1)}%
                    </Typography>
                  </Box>
                  <Stack sx={{ px: 1, py: 0.5 }}>
                    {[hex, paletteRgb(c), paletteHsl(c)].map((v) => (
                      <Stack key={v} direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}>
                        <Typography sx={{ fontFamily: MONO, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>{v}</Typography>
                        <CopyButton text={v} />
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              )
            })}
          </Box>
        </Section>
      )}

      {shown.length > 0 && (
        <Section
          title={t('Xuất bảng màu')}
          action={
            <Button
              size="small"
              startIcon={<DownloadIcon />}
              onClick={() => downloadText(output, `palette.${fmt.ext}`, `${fmt.mime};charset=utf-8`)}
            >
              {t('Tải file')}
            </Button>
          }
        >
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ alignItems: { sm: 'center' } }}>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={format}
                onChange={(_, f: ExportFormat | null) => f && setFormat(f)}
                aria-label={t('Định dạng xuất')}
                sx={{ flexWrap: 'wrap' }}
              >
                {FORMATS.map((f) => (
                  <ToggleButton key={f.id} value={f.id}>
                    {f.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <TextField
                size="small"
                label={t('Tên biến')}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                sx={{ width: { sm: 200 } }}
                slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
              />
            </Stack>
            <CodeField label={fmt.label} value={output} minRows={6} maxRows={18} noWrap />
          </Stack>
        </Section>
      )}
    </Stack>
  )
}
