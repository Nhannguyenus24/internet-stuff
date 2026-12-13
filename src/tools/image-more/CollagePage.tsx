import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { detectFormats, loadImage, toBlob, type OutputFormat } from '../image-convert/convert.ts'
import { FormatQuality } from '../image/FormatQuality.tsx'
import { checkerboard, isImageFile } from '../image/util.ts'
import { computeGeometry, coverPlacement, drawCollage, LAYOUTS, suggestLayout, type LayoutDef } from './collage.ts'
import { usePasteImages } from './hooks.ts'
import { ColorSwatch, LabeledSlider } from './ui.tsx'

interface Pic {
  id: number
  file: File
  url: string
  img: HTMLImageElement
  width: number
  height: number
  zoom: number
  panX: number
  panY: number
}

interface Result {
  url: string
  name: string
  size: number
  width: number
  height: number
}

const RATIOS = [
  { id: 'auto', label: t('Theo ảnh'), value: null },
  { id: '1:1', label: '1:1', value: 1 },
  { id: '4:5', label: '4:5', value: 4 / 5 },
  { id: '3:4', label: '3:4', value: 3 / 4 },
  { id: '2:3', label: '2:3', value: 2 / 3 },
  { id: '9:16', label: '9:16', value: 9 / 16 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '3:2', label: '3:2', value: 3 / 2 },
  { id: '16:9', label: '16:9', value: 16 / 9 },
] as const

const MAX_IMAGES = 20
const PREVIEW_MAX = 1000

type Drag = { cell: number; x0: number; y0: number; panX: number; panY: number; target: number | null }

let nextId = 1

function cellCount(layout: LayoutDef, pics: number) {
  return layout.cells ? layout.cells.length : Math.max(1, pics)
}

function LayoutIcon({ layout }: { layout: LayoutDef }) {
  const cells: [number, number, number, number][] =
    layout.cells ??
    (layout.strip === 'h'
      ? [[0, 0, 0.4, 1], [0.4, 0, 0.25, 1], [0.65, 0, 0.35, 1]]
      : [[0, 0, 1, 0.3], [0, 0.3, 1, 0.4], [0, 0.7, 1, 0.3]])
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden>
      {cells.map(([x, y, w, h], i) => (
        <rect key={i} x={2 + x * 40 + 1} y={2 + y * 40 + 1} width={w * 40 - 2} height={h * 40 - 2} rx="2" fill="currentColor" opacity="0.55" />
      ))}
    </svg>
  )
}

export default function CollagePage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [pics, setPics] = useState<Pic[]>([])
  const [layoutId, setLayoutId] = useState('g2h')
  const [layoutTouched, setLayoutTouched] = useState(false)
  const [ratioId, setRatioId] = useState<string>('1:1')
  const [longSide, setLongSide] = useState('2000')
  const [gap, setGap] = useState(16)
  const [outer, setOuter] = useState(true)
  const [radius, setRadius] = useState(0)
  const [background, setBackground] = useState('#ffffff')
  const [transparent, setTransparent] = useState(false)
  const [formatId, setFormatId] = useState('jpg')
  const [quality, setQuality] = useState(92)
  const [selected, setSelected] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [dragPic, setDragPic] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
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

  const release = (url?: string) => {
    if (!url) return
    URL.revokeObjectURL(url)
    urlsRef.current.delete(url)
  }
  const clearResult = () => {
    release(result?.url)
    setResult(null)
  }

  const layout = LAYOUTS.find((l) => l.id === layoutId) ?? LAYOUTS[0]
  const ratio = RATIOS.find((r) => r.id === ratioId)?.value ?? null
  const effectiveRatio = ratio === null && layout.cells ? 1 : ratio
  const L = Number(longSide)
  const sizeValid = Number.isInteger(L) && L >= 200 && L <= 8000
  const cells = cellCount(layout, pics.length)
  const used = useMemo(() => pics.slice(0, cells), [pics, cells])

  const geometry = useMemo(
    () =>
      computeGeometry({
        layout,
        aspects: used.map((p) => p.width / p.height),
        longSide: sizeValid ? L : 2000,
        ratio: effectiveRatio,
        gap,
        outer,
      }),
    [layout, used, sizeValid, L, effectiveRatio, gap, outer],
  )
  const previewScale = Math.min(1, PREVIEW_MAX / Math.max(geometry.W, geometry.H))
  const format = formats.find((f) => f.id === formatId) ?? formats[0]
  const bg = transparent && format?.alpha ? null : background

  // Khung xem trước
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const k = previewScale * Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(geometry.W * k))
    canvas.height = Math.max(1, Math.round(geometry.H * k))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawCollage(ctx, geometry, used, {
      scale: k,
      background: bg,
      radius,
      placeholder: 'rgba(127,127,127,0.25)',
      highlight: drag?.target ?? selected,
    })
  }, [geometry, used, bg, radius, previewScale, selected, drag])

  const addFiles = async (files: File[]) => {
    const images = files.filter(isImageFile).slice(0, Math.max(0, MAX_IMAGES - pics.length))
    if (images.length === 0) return
    const added: Pic[] = []
    let failed = 0
    for (const file of images) {
      try {
        const img = await loadImage(file)
        const url = URL.createObjectURL(file)
        urlsRef.current.add(url)
        added.push({
          id: nextId++,
          file,
          url,
          img,
          width: img.naturalWidth || 1024,
          height: img.naturalHeight || 1024,
          zoom: 1,
          panX: 0.5,
          panY: 0.5,
        })
      } catch {
        failed++
      }
    }
    setError(failed ? t('{count} file không đọc được, đã bỏ qua.', { count: failed }) : '')
    const next = [...pics, ...added]
    setPics(next)
    if (!layoutTouched) {
      const id = suggestLayout(next.length)
      setLayoutId(id)
      const grid = !!LAYOUTS.find((l) => l.id === id)?.cells
      if (!grid) setRatioId('auto')
      else if (ratioId === 'auto') setRatioId('1:1')
    }
    clearResult()
  }
  usePasteImages(addFiles)

  const updatePic = (index: number, p: Partial<Pic>) => {
    setPics((list) => list.map((x, i) => (i === index ? { ...x, ...p } : x)))
    clearResult()
  }
  const removePic = (id: number) => {
    const pic = pics.find((p) => p.id === id)
    release(pic?.url)
    setPics((list) => list.filter((p) => p.id !== id))
    setSelected(null)
    clearResult()
  }
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= pics.length) return
    setPics((list) => {
      const next = [...list]
      const [it] = next.splice(from, 1)
      next.splice(to, 0, it)
      return next
    })
    setSelected(null)
    clearResult()
  }
  const swap = (a: number, b: number) => {
    setPics((list) => {
      const next = [...list]
      ;[next[a], next[b]] = [next[b], next[a]]
      return next
    })
    clearResult()
  }

  const chooseLayout = (id: string) => {
    setLayoutId(id)
    setLayoutTouched(true)
    const def = LAYOUTS.find((l) => l.id === id)
    if (def?.cells && ratioId === 'auto') setRatioId('1:1')
    if (!def?.cells && layout.cells) setRatioId('auto')
    setSelected(null)
    clearResult()
  }

  // ── Tương tác trên khung xem trước: kéo trong ô = dời ảnh, kéo sang ô khác = đổi chỗ, cuộn = phóng to
  const toOutput = (e: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * geometry.W,
      y: ((e.clientY - rect.top) / rect.height) * geometry.H,
      px: geometry.W / rect.width,
    }
  }
  const cellAt = (x: number, y: number) =>
    geometry.rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (busy || e.button !== 0) return
    const p = toOutput(e)
    const cell = cellAt(p.x, p.y)
    if (cell < 0 || !used[cell]) {
      setSelected(null)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setSelected(cell)
    setDrag({ cell, x0: p.x, y0: p.y, panX: used[cell].panX, panY: used[cell].panY, target: null })
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drag) return
    const p = toOutput(e)
    const over = cellAt(p.x, p.y)
    if (over >= 0 && over !== drag.cell && used[over]) {
      // Kéo sang ô khác → chuẩn bị đổi chỗ, trả ảnh về vị trí cũ
      if (drag.target !== over) {
        setDrag({ ...drag, target: over })
        updatePic(drag.cell, { panX: drag.panX, panY: drag.panY })
      }
      return
    }
    if (drag.target !== null) setDrag({ ...drag, target: null })
    const pic = used[drag.cell]
    const r = geometry.rects[drag.cell]
    const place = coverPlacement(r, pic)
    const ex = place.dw - r.w
    const ey = place.dh - r.h
    updatePic(drag.cell, {
      panX: ex > 0.5 ? Math.min(1, Math.max(0, drag.panX - (p.x - drag.x0) / ex)) : 0.5,
      panY: ey > 0.5 ? Math.min(1, Math.max(0, drag.panY - (p.y - drag.y0) / ey)) : 0.5,
    })
  }
  const onPointerUp = () => {
    if (!drag) return
    if (drag.target !== null) {
      swap(drag.cell, drag.target)
      setSelected(drag.target)
    }
    setDrag(null)
  }

  const hasPics = pics.length > 0
  // Cuộn chuột để phóng to (cần listener không passive mới chặn được cuộn trang)
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {})
  useEffect(() => {
    wheelRef.current = (e: WheelEvent) => {
      const p = toOutput(e)
      const cell = cellAt(p.x, p.y)
      if (cell < 0 || !used[cell]) return
      e.preventDefault()
      setSelected(cell)
      updatePic(cell, { zoom: Math.min(5, Math.max(1, used[cell].zoom * Math.exp(-e.deltaY * 0.0015))) })
    }
  })
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => wheelRef.current(e)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [hasPics])

  const exportImage = async () => {
    if (!format || !sizeValid) return
    setBusy(true)
    setError('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = geometry.W
      canvas.height = geometry.H
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      drawCollage(ctx, geometry, used, { scale: 1, background: format.alpha ? bg : background, radius })
      const blob = await toBlob(canvas, format.mime, format.lossy ? quality / 100 : undefined)
      canvas.width = canvas.height = 0
      if (!blob || blob.type !== format.mime) throw new Error(t('Không xuất được {format} — ảnh có thể quá lớn.', { format: format.label }))
      clearResult()
      const url = URL.createObjectURL(blob)
      urlsRef.current.add(url)
      setResult({ url, name: `anh-ghep-${geometry.W}x${geometry.H}.${format.ext}`, size: blob.size, width: geometry.W, height: geometry.H })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const sel = selected !== null ? used[selected] : undefined
  const onListDrop = (e: DragEvent, to: number) => {
    e.preventDefault()
    if (dragPic !== null) move(dragPic, to)
    setDragPic(null)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ghép ảnh')}
        description={t('Ghép nhiều ảnh thành một: lưới, dải ngang/dọc hay bố cục ảnh lớn – ảnh nhỏ; chỉnh khoảng cách, bo góc, màu nền, kéo để đổi chỗ và căn ảnh trong từng ô.')}
      />

      <FileDropzone
        accept="image/*"
        title={pics.length ? t('Thêm ảnh') : t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn, hoặc dán (Ctrl+V) — tối đa {max} ảnh', { max: MAX_IMAGES })}
        onFiles={addFiles}
      />
      {error && <Alert severity="error">{error}</Alert>}

      {pics.length > 0 && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 7fr) minmax(0, 5fr)' }, alignItems: 'start' }}>
          <Stack spacing={1.5} sx={{ minWidth: 0 }}>
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Box sx={{ ...checkerboard, display: 'grid', placeItems: 'center', borderRadius: 1, overflow: 'hidden' }}>
                <Box
                  component="canvas"
                  ref={canvasRef}
                  aria-label={t('Xem trước')}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  sx={{
                    display: 'block',
                    maxWidth: '100%',
                    width: `min(${Math.round(geometry.W * previewScale)}px, calc(70vh * ${geometry.W / geometry.H}))`,
                    height: 'auto',
                    aspectRatio: `${geometry.W} / ${geometry.H}`,
                    touchAction: 'none',
                    cursor: drag ? 'grabbing' : 'grab',
                  }}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {t('Kéo trong ô để căn ảnh, kéo sang ô khác để đổi chỗ, cuộn chuột để phóng to.')}
              </Typography>
            </Paper>

            {sel && selected !== null && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box sx={{ flexGrow: 1 }}>
                    <LabeledSlider
                      id="collage-zoom"
                      label={t('Phóng to ô {n}: {value}%', { n: selected + 1, value: Math.round(sel.zoom * 100) })}
                      value={sel.zoom}
                      min={1}
                      max={5}
                      step={0.01}
                      onChange={(v) => updatePic(selected, { zoom: v })}
                    />
                  </Box>
                  <Button size="small" onClick={() => updatePic(selected, { zoom: 1, panX: 0.5, panY: 0.5 })}>
                    {t('Đặt lại')}
                  </Button>
                </Stack>
              </Paper>
            )}

            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))' }}>
              {pics.map((p, i) => (
                <Paper
                  key={p.id}
                  variant="outlined"
                  draggable
                  onDragStart={() => setDragPic(i)}
                  onDragEnd={() => setDragPic(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => onListDrop(e, i)}
                  sx={{
                    position: 'relative',
                    p: 0.5,
                    cursor: 'grab',
                    opacity: i >= cells ? 0.45 : dragPic === i ? 0.5 : 1,
                    borderColor: selected === i ? 'primary.main' : 'divider',
                  }}
                >
                  <Box component="img" src={p.url} alt="" sx={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 0.5, display: 'block' }} />
                  <Typography variant="caption" sx={{ position: 'absolute', left: 6, top: 4, px: 0.5, borderRadius: 0.5, bgcolor: 'rgba(0,0,0,.6)', color: '#fff' }}>
                    {i + 1}
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => removePic(p.id)}
                    aria-label={t('Bỏ {name}', { name: p.file.name })}
                    sx={{ position: 'absolute', right: 2, top: 2, bgcolor: 'rgba(0,0,0,.55)', color: '#fff', p: 0.25, '&:hover': { bgcolor: 'rgba(0,0,0,.75)' } }}
                  >
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Paper>
              ))}
            </Box>
            {pics.length > cells && (
              <Typography variant="body2" color="text.secondary">
                {t('Bố cục này có {cells} ô — {count} ảnh mờ ở cuối không được dùng. Kéo ảnh trong danh sách để đổi thứ tự.', {
                  cells,
                  count: pics.length - cells,
                })}
              </Typography>
            )}
          </Stack>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Bố cục')}
                </Typography>
                <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(52px, 1fr))' }}>
                  {LAYOUTS.map((l) => {
                    const on = l.id === layoutId
                    const label = l.strip === 'h' ? t('Dải ngang') : l.strip === 'v' ? t('Dải dọc') : t('{count} ảnh', { count: l.cells?.length ?? 0 })
                    return (
                      <Tooltip key={l.id} title={label}>
                        <ButtonBase
                          onClick={() => chooseLayout(l.id)}
                          aria-label={label}
                          aria-pressed={on}
                          sx={{
                            p: 0.5,
                            borderRadius: 1,
                            border: 2,
                            borderColor: on ? 'primary.main' : 'divider',
                            color: on ? 'primary.main' : 'text.secondary',
                          }}
                        >
                          <LayoutIcon layout={l} />
                        </ButtonBase>
                      </Tooltip>
                    )
                  })}
                </Box>
              </Box>

              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <TextField
                  select
                  size="small"
                  label={t('Tỉ lệ khung')}
                  value={ratioId}
                  onChange={(e) => {
                    setRatioId(e.target.value)
                    clearResult()
                  }}
                  sx={{ minWidth: 120 }}
                >
                  {RATIOS.filter((r) => r.value !== null || !layout.cells).map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  label={t('Cạnh dài')}
                  value={longSide}
                  error={!sizeValid}
                  helperText={!sizeValid ? t('Từ 200 đến 8000') : undefined}
                  onChange={(e) => {
                    setLongSide(e.target.value)
                    clearResult()
                  }}
                  sx={{ width: 140 }}
                  slotProps={{
                    htmlInput: { inputMode: 'numeric' },
                    input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                  }}
                />
              </Stack>

              <LabeledSlider
                id="collage-gap"
                label={t('Khoảng cách: {value} px', { value: gap })}
                value={gap}
                min={0}
                max={120}
                onChange={(v) => {
                  setGap(v)
                  clearResult()
                }}
              />
              <LabeledSlider
                id="collage-radius"
                label={t('Bo góc: {value} px', { value: radius })}
                value={radius}
                min={0}
                max={200}
                onChange={(v) => {
                  setRadius(v)
                  clearResult()
                }}
              />
              <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <ColorSwatch
                  label={t('Màu nền')}
                  value={background}
                  disabled={transparent && format?.alpha}
                  onChange={(c) => {
                    setBackground(c)
                    clearResult()
                  }}
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={outer}
                      onChange={(e) => {
                        setOuter(e.target.checked)
                        clearResult()
                      }}
                    />
                  }
                  label={t('Viền ngoài')}
                />
                {format?.alpha && (
                  <FormControlLabel
                    control={
                      <Switch
                        checked={transparent}
                        onChange={(e) => {
                          setTransparent(e.target.checked)
                          clearResult()
                        }}
                      />
                    }
                    label={t('Nền trong suốt')}
                  />
                )}
              </Stack>

              <FormatQuality
                formats={formats.filter((f) => f.id !== 'avif')}
                formatId={formatId}
                onFormat={(id) => {
                  setFormatId(id)
                  clearResult()
                }}
                quality={quality}
                onQuality={(q) => {
                  setQuality(q)
                  clearResult()
                }}
                disabled={busy}
              />

              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {tRich('Ảnh xuất ra: <b>{size}</b> px', { b: (c) => <b>{c}</b>, size: `${geometry.W}×${geometry.H}` })}
              </Typography>

              <Box>
                <Button variant="contained" size="large" disabled={busy || !format || !sizeValid || used.length === 0} onClick={exportImage}>
                  {busy ? t('Đang xuất…') : t('Xuất ảnh')}
                </Button>
              </Box>
              {result && (
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography noWrap title={result.name} sx={{ fontWeight: 500 }}>
                      {result.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.width}×{result.height} · {formatBytes(result.size)}
                    </Typography>
                  </Box>
                  <Button component="a" href={result.url} download={result.name} variant="contained" startIcon={<DownloadIcon />}>
                    {t('Tải về')}
                  </Button>
                </Stack>
              )}
            </Stack>
          </Paper>
        </Box>
      )}
    </Stack>
  )
}
