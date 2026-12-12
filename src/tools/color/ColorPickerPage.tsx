import { useEffect, useRef, useState, type MouseEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ColorizeIcon from '@mui/icons-material/Colorize'
import ImageIcon from '@mui/icons-material/Image'
import SaveIcon from '@mui/icons-material/BookmarkAddOutlined'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import ColorInput from './ColorInput.tsx'
import {
  formatCmyk,
  formatHsl,
  formatHsv,
  formatRgb,
  hsvToRgb,
  mix,
  parseHex,
  rgbToHsv,
  toHex,
  type RGBA,
} from './colorMath.ts'
import SvPicker, { type HSVA } from './SvPicker.tsx'
import Swatch, { CHECKER } from './Swatch.tsx'
import { MONO } from '../../theme.ts'

const RECENT_KEY = 'color-picker-recent'
const WHITE: RGBA = { r: 255, g: 255, b: 255, a: 1 }
const BLACK: RGBA = { r: 0, g: 0, b: 0, a: 1 }

interface EyeDropperLike {
  open: () => Promise<{ sRGBHex: string }>
}

function loadRecent(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!parseHex(x)).slice(0, 16) : []
  } catch {
    return []
  }
}

export default function ColorPickerPage() {
  // HSV là gốc để không mất sắc độ khi kéo về xám/đen
  const [hsva, setHsva] = useState<HSVA>({ h: 174, s: 87, v: 46, a: 1 })
  const [recent, setRecent] = useState<string[]>(loadRecent)
  const [image, setImage] = useState<string | null>(null)
  const [imageError, setImageError] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const rgba: RGBA = { ...hsvToRgb(hsva), a: hsva.a }
  const hex = toHex(rgba)
  const opaque: RGBA = { ...rgba, a: 1 }
  const hasEyeDropper = 'EyeDropper' in window

  const remember = (h: string) =>
    setRecent((list) => {
      const next = [h, ...list.filter((x) => x !== h)].slice(0, 16)
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // localStorage bị chặn — chỉ giữ trong phiên này
      }
      return next
    })

  const setFromHex = (h: string, save = false) => {
    const c = parseHex(h)
    if (!c) return
    const hsv = rgbToHsv(c)
    // Màu xám không có sắc độ → giữ sắc độ đang chọn
    setHsva((prev) => ({ ...hsv, h: hsv.s === 0 ? prev.h : hsv.h, a: c.a }))
    if (save) remember(toHex(c))
  }

  const eyeDrop = async () => {
    try {
      const Ctor = (window as unknown as { EyeDropper: new () => EyeDropperLike }).EyeDropper
      const { sRGBHex } = await new Ctor().open()
      setFromHex(sRGBHex, true)
    } catch {
      // người dùng bấm Esc
    }
  }

  // Vẽ ảnh đã tải lên canvas (thu nhỏ nếu quá lớn)
  useEffect(() => {
    if (!image) return
    let alive = true
    const img = new Image()
    img.onload = () => {
      const canvas = canvasRef.current
      if (!alive || !canvas) return
      const scale = Math.min(1, 1600 / Math.max(img.naturalWidth || 300, img.naturalHeight || 300))
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 300) * scale))
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 300) * scale))
      canvas.getContext('2d', { willReadFrequently: true })?.drawImage(img, 0, 0, canvas.width, canvas.height)
    }
    img.onerror = () => {
      if (!alive) return
      setImageError(t('Trình duyệt không đọc được ảnh này.'))
      setImage(null)
    }
    img.src = image
    return () => {
      alive = false
      URL.revokeObjectURL(image)
    }
  }, [image])

  const pickFromImage = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget
    const r = canvas.getBoundingClientRect()
    const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * canvas.width)))
    const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * canvas.height)))
    const d = canvas.getContext('2d', { willReadFrequently: true })?.getImageData(x, y, 1, 1).data
    if (d) setFromHex(toHex({ r: d[0], g: d[1], b: d[2], a: d[3] / 255 }), true)
  }

  const rows = [
    { label: 'HEX', value: hex },
    { label: 'RGB', value: formatRgb(rgba) },
    { label: 'HSL', value: formatHsl(rgba) },
    { label: 'HSV', value: formatHsv(rgba) },
    { label: 'CMYK', value: formatCmyk(rgba) },
  ]
  const steps = [0.8, 0.6, 0.4, 0.2]
  const tints = steps.map((k) => toHex(mix(opaque, WHITE, 1 - k))).reverse()
  const shades = steps.map((k) => toHex(mix(opaque, BLACK, 1 - k)))
  const scale = [...tints, toHex(opaque), ...shades]

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chọn màu')}
        description={t('Chọn màu bằng bảng màu, ống hút hoặc bấm vào một điểm trên ảnh — lấy mã HEX, RGB, HSL, HSV.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <SvPicker value={hsva} onChange={setHsva} />
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Box
              data-testid="picked-swatch"
              sx={{
                height: 88,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                background: `linear-gradient(${hex}, ${hex}), ${CHECKER}`,
              }}
            />
            <ColorInput label={t('Mã màu (hex, rgb, hsl)')} value={hex} alpha onChange={(h) => setFromHex(h)} />
            <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
              {rows.map((r) => (
                <Stack key={r.label} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.5 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ width: '3.75rem', flexShrink: 0, fontWeight: 600 }}>
                    {r.label}
                  </Typography>
                  <Typography
                    data-testid={`out-${r.label}`}
                    sx={{
                      flexGrow: 1,
                      minWidth: 0,
                      fontFamily: MONO,
                      fontSize: '0.9375rem',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {r.value}
                  </Typography>
                  <CopyButton text={r.value} />
                </Stack>
              ))}
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {hasEyeDropper && (
                <Button variant="outlined" startIcon={<ColorizeIcon />} onClick={eyeDrop}>
                  {t('Hút màu trên màn hình')}
                </Button>
              )}
              <Button variant="outlined" startIcon={<ImageIcon />} onClick={() => fileRef.current?.click()}>
                {t('Lấy màu từ ảnh')}
              </Button>
              <Button startIcon={<SaveIcon />} onClick={() => remember(hex)}>
                {t('Lưu màu này')}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  setImageError('')
                  setImage(URL.createObjectURL(f))
                }}
              />
            </Stack>
            {!hasEyeDropper && (
              <Typography variant="caption" color="text.secondary">
                {t('Trình duyệt này chưa có ống hút màu toàn màn hình (có trên Chrome/Edge máy tính) — hãy dùng “Lấy màu từ ảnh”.')}
              </Typography>
            )}
          </Stack>
        </Paper>
      </Box>

      {imageError && <Alert severity="error">{imageError}</Alert>}
      {image && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {t('Bấm vào một điểm trên ảnh để lấy màu.')}
            </Typography>
            <Button size="small" color="inherit" onClick={() => setImage(null)}>
              {t('Bỏ ảnh')}
            </Button>
          </Stack>
          <Box
            component="canvas"
            ref={canvasRef}
            onClick={pickFromImage}
            aria-label={t('Ảnh để lấy màu')}
            sx={{ display: 'block', maxWidth: '100%', maxHeight: 480, mx: 'auto', cursor: 'crosshair', borderRadius: 1 }}
          />
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          {t('Sáng dần → tối dần')}
        </Typography>
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {scale.map((c, i) => (
            <Swatch key={i} color={c} size={44} selected={i === 4} onClick={() => setFromHex(c)} />
          ))}
        </Stack>
        {recent.length > 0 && (
          <>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 2.5, mb: 1 }}>
              <Typography variant="subtitle2">{t('Màu đã lưu gần đây')}</Typography>
              <Button
                size="small"
                color="inherit"
                onClick={() => {
                  setRecent([])
                  try {
                    localStorage.removeItem(RECENT_KEY)
                  } catch {
                    // bỏ qua
                  }
                }}
              >
                {t('Xoá')}
              </Button>
            </Stack>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {recent.map((c) => (
                <Swatch key={c} color={c} onClick={() => setFromHex(c)} />
              ))}
            </Stack>
          </>
        )}
      </Paper>
    </Stack>
  )
}
