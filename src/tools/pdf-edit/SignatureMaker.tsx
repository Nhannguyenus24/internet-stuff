import { useEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import UploadIcon from '@mui/icons-material/Upload'
import { errorMessage } from '../pdf/lib.ts'
import { t } from '../../i18n/index.ts'
import { ColorPicker } from './Inspector.tsx'

export interface Signature {
  png: Uint8Array
  width: number
  height: number
  url: string
}

const CHECKER =
  'repeating-conic-gradient(#e8e8e8 0% 25%, #ffffff 0% 50%) 50% / 16px 16px'

/** Cắt sát phần có nét (điểm ảnh không trong suốt), chừa lề nhỏ. */
function trim(canvas: HTMLCanvasElement, pad = 8): HTMLCanvasElement | null {
  const c = canvas.getContext('2d')!
  const { width, height } = canvas
  const data = c.getImageData(0, 0, width, height).data
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return null
  x0 = Math.max(0, x0 - pad)
  y0 = Math.max(0, y0 - pad)
  x1 = Math.min(width - 1, x1 + pad)
  y1 = Math.min(height - 1, y1 + pad)
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return out
}

async function toSignature(canvas: HTMLCanvasElement | null): Promise<Signature> {
  const trimmed = canvas && trim(canvas)
  if (!trimmed) throw new Error(t('Chữ ký đang trống.'))
  const blob = await new Promise<Blob | null>((r) => trimmed.toBlob(r, 'image/png'))
  if (!blob) throw new Error(t('Không tạo được ảnh.'))
  return {
    png: new Uint8Array(await blob.arrayBuffer()),
    width: trimmed.width,
    height: trimmed.height,
    url: URL.createObjectURL(blob),
  }
}

/** Font viết tay có sẵn trên máy (kiểm bằng cách so độ rộng với font dự phòng). */
const HANDWRITING = [
  'Segoe Script',
  'Lucida Handwriting',
  'Brush Script MT',
  'Snell Roundhand',
  'Apple Chancery',
  'Bradley Hand',
  'Savoye LET',
  'Noteworthy',
  'Comic Sans MS',
]
function availableFonts(): string[] {
  const c = document.createElement('canvas').getContext('2d')!
  const sample = 'Nguyen Van An signature 123'
  const widthWith = (font: string) => {
    c.font = `40px ${font}`
    return c.measureText(sample).width
  }
  const mono = widthWith('monospace')
  const serif = widthWith('serif')
  const found = HANDWRITING.filter((f) => widthWith(`"${f}", monospace`) !== mono && widthWith(`"${f}", serif`) !== serif)
  return [...found.map((f) => `"${f}"`), 'cursive']
}

function DrawPad({ color, canvasRef }: { color: string; canvasRef: React.RefObject<HTMLCanvasElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)
  useEffect(() => {
    const c = ref.current!
    const ratio = Math.min(3, window.devicePixelRatio || 1) * 1.5
    c.width = c.clientWidth * ratio
    c.height = c.clientHeight * ratio
    canvasRef.current = c
  }, [canvasRef])
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      y: ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    }
  }
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const c = ref.current!
    const g = c.getContext('2d')!
    g.strokeStyle = color
    g.lineWidth = c.width / 160
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(a.x, a.y)
    g.lineTo(b.x, b.y)
    g.stroke()
  }
  return (
    <Stack spacing={1}>
      <Box sx={{ position: 'relative' }}>
        <Box
          component="canvas"
          ref={ref}
          aria-label={t('Vùng ký tên')}
          onPointerDown={(e: React.PointerEvent<HTMLCanvasElement>) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            last.current = point(e)
            line(last.current, { x: last.current.x + 0.1, y: last.current.y })
            setEmpty(false)
          }}
          onPointerMove={(e: React.PointerEvent<HTMLCanvasElement>) => {
            if (!last.current) return
            const p = point(e)
            line(last.current, p)
            last.current = p
          }}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
          sx={{
            display: 'block',
            width: '100%',
            height: 200,
            border: '2px dashed',
            borderColor: 'divider',
            borderRadius: 2,
            bgcolor: '#fff',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
        />
        {empty && (
          <Typography
            color="text.secondary"
            sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}
          >
            {t('Ký tên vào đây bằng chuột hoặc ngón tay')}
          </Typography>
        )}
      </Box>
      <Box>
        <Button
          color="inherit"
          onClick={() => {
            const c = ref.current!
            c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
            setEmpty(true)
          }}
        >
          {t('Xoá để ký lại')}
        </Button>
      </Box>
    </Stack>
  )
}

/** Tạo chữ ký: vẽ tay, gõ tên hoặc tải ảnh chữ ký lên. */
export default function SignatureMaker({ onDone }: { onDone: (s: Signature) => void }) {
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw')
  const [color, setColor] = useState('#1b3a8c')
  const [name, setName] = useState('')
  const fonts = useMemo(() => availableFonts(), [])
  const [font, setFont] = useState(fonts[0])
  const [upload, setUpload] = useState<HTMLImageElement | null>(null)
  const [removeBg, setRemoveBg] = useState(true)
  const [threshold, setThreshold] = useState(200)
  const [error, setError] = useState('')
  const drawCanvas = useRef<HTMLCanvasElement | null>(null)
  const uploadPreview = useRef<HTMLCanvasElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  /** Ảnh tải lên → canvas, xoá nền sáng thành trong suốt */
  const uploadCanvas = () => {
    if (!upload) return null
    const k = Math.min(1, 1600 / Math.max(upload.naturalWidth, upload.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(upload.naturalWidth * k))
    c.height = Math.max(1, Math.round(upload.naturalHeight * k))
    const g = c.getContext('2d')!
    g.drawImage(upload, 0, 0, c.width, c.height)
    if (removeBg) {
      const img = g.getImageData(0, 0, c.width, c.height)
      const d = img.data
      const soft = 30
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        if (lum >= threshold) d[i + 3] = 0
        else if (lum > threshold - soft) d[i + 3] = Math.round((d[i + 3] * (threshold - lum)) / soft)
      }
      g.putImageData(img, 0, 0)
    }
    return c
  }

  useEffect(() => {
    if (mode !== 'upload' || !upload) return
    const src = uploadCanvas()
    const view = uploadPreview.current
    if (!src || !view) return
    view.width = src.width
    view.height = src.height
    view.getContext('2d')!.drawImage(src, 0, 0)
  })

  const typedCanvas = () => {
    if (!name.trim()) return null
    const px = 120
    const c = document.createElement('canvas')
    const g = c.getContext('2d')!
    g.font = `${px}px ${font}`
    const w = g.measureText(name).width
    c.width = Math.ceil(w + px)
    c.height = Math.ceil(px * 1.8)
    g.font = `${px}px ${font}`
    g.fillStyle = color
    g.textBaseline = 'middle'
    g.fillText(name, px / 2, c.height / 2)
    return c
  }

  const done = async () => {
    setError('')
    try {
      const c = mode === 'draw' ? drawCanvas.current : mode === 'type' ? typedCanvas() : uploadCanvas()
      onDone(await toSignature(c))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Stack spacing={2}>
      <Tabs value={mode} onChange={(_, v) => setMode(v)} variant="fullWidth">
        <Tab value="draw" label={t('Vẽ')} />
        <Tab value="type" label={t('Gõ tên')} />
        <Tab value="upload" label={t('Tải ảnh lên')} />
      </Tabs>
      {mode !== 'upload' && <ColorPicker label={t('Màu mực')} value={color} onChange={setColor} />}
      {mode === 'draw' && <DrawPad color={color} canvasRef={drawCanvas} />}
      {mode === 'type' && (
        <Stack spacing={1.5}>
          <TextField label={t('Họ tên của bạn')} value={name} onChange={(e) => setName(e.target.value)} fullWidth />
          <Typography variant="body2">{t('Chọn kiểu chữ')}</Typography>
          <Stack spacing={1}>
            {fonts.map((f) => (
              <Box
                key={f}
                component="button"
                type="button"
                aria-pressed={f === font}
                onClick={() => setFont(f)}
                sx={{
                  font: `32px ${f}`,
                  color,
                  textAlign: 'left',
                  px: 2,
                  py: 1,
                  bgcolor: '#fff',
                  border: '2px solid',
                  borderColor: f === font ? 'primary.main' : 'divider',
                  borderRadius: 2,
                  cursor: 'pointer',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                }}
              >
                {name.trim() || t('Chữ ký của bạn')}
              </Box>
            ))}
          </Stack>
        </Stack>
      )}
      {mode === 'upload' && (
        <Stack spacing={1.5}>
          <Box>
            <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => fileInput.current?.click()}>
              {upload ? t('Chọn ảnh khác') : t('Chọn ảnh chữ ký')}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                const url = URL.createObjectURL(file)
                const img = new Image()
                img.src = url
                try {
                  await img.decode()
                  setUpload(img)
                  setError('')
                } catch {
                  setError(t('Trình duyệt không đọc được ảnh này.'))
                } finally {
                  URL.revokeObjectURL(url)
                }
              }}
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {t('Mẹo: ký lên giấy trắng, chụp ảnh rõ nét rồi tải lên. Nền trắng sẽ được xoá cho trong suốt.')}
          </Typography>
          {upload && (
            <>
              <Box sx={{ background: CHECKER, borderRadius: 2, p: 1, textAlign: 'center' }}>
                <Box component="canvas" ref={uploadPreview} sx={{ maxWidth: '100%', maxHeight: 200 }} />
              </Box>
              <FormControlLabel
                control={<Switch checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />}
                label={t('Xoá nền trắng')}
              />
              {removeBg && (
                <Box>
                  <Typography variant="body2" id="sig-threshold">
                    {t('Mức xoá nền')}
                  </Typography>
                  <Slider
                    aria-labelledby="sig-threshold"
                    min={120}
                    max={250}
                    value={threshold}
                    onChange={(_, v) => setThreshold(v as number)}
                  />
                </Box>
              )}
            </>
          )}
        </Stack>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <Button variant="contained" size="large" onClick={done}>
        {t('Dùng chữ ký này')}
      </Button>
    </Stack>
  )
}
