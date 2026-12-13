import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import BlurOnIcon from '@mui/icons-material/BlurOn'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import GridOnIcon from '@mui/icons-material/GridOn'
import SquareIcon from '@mui/icons-material/Square'
import UndoIcon from '@mui/icons-material/Undo'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { detectFormats, loadImage, toBlob, type OutputFormat } from '../image-convert/convert.ts'
import { FormatQuality } from '../image/FormatQuality.tsx'
import { baseName, checkerboard, isImageFile } from '../image/util.ts'
import { applyRegions, clampRegion, type RedactMode, type Region } from './redact.ts'
import { usePasteImages } from './hooks.ts'
import { ColorSwatch, LabeledSlider } from './ui.tsx'

interface Source {
  file: File
  img: HTMLImageElement
  width: number
  height: number
}

interface Result {
  url: string
  name: string
  size: number
}

type Corner = 'nw' | 'ne' | 'sw' | 'se'

type Drag =
  | { kind: 'draw'; x0: number; y0: number; region: Region }
  | { kind: 'move'; px: number; py: number; orig: Region; region: Region }
  | { kind: 'resize'; ax: number; ay: number; region: Region }

const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se']
const MAX_SIDE = 12000

let nextRegionId = 1

export default function BlurRegionsPage() {
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [source, setSource] = useState<Source | null>(null)
  const [loadError, setLoadError] = useState('')
  const [regions, setRegions] = useState<Region[]>([])
  const [history, setHistory] = useState<Region[][]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [mode, setMode] = useState<RedactMode>('blur')
  const [strength, setStrength] = useState(5)
  const [color, setColor] = useState('#000000')
  const [formatId, setFormatId] = useState('png')
  const [quality, setQuality] = useState(92)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const resultUrl = useRef<string | null>(null)

  useEffect(() => {
    let alive = true
    detectFormats().then((f) => alive && setFormats(f))
    return () => {
      alive = false
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current)
    }
  }, [])

  const clearResult = () => {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current)
    resultUrl.current = null
    setResult(null)
  }

  const open = async (files: File[]) => {
    const file = files.find(isImageFile)
    if (!file) return
    setLoadError('')
    try {
      const img = await loadImage(file)
      const width = img.naturalWidth || 1024
      const height = img.naturalHeight || 1024
      if (Math.max(width, height) > MAX_SIDE) throw new Error(t('Ảnh quá lớn (tối đa {max} px mỗi cạnh).', { max: MAX_SIDE }))
      clearResult()
      setError('')
      setRegions([])
      setHistory([])
      setSelectedId(null)
      setSource({ file, img, width, height })
      setFormatId(file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png')
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e))
    }
  }
  usePasteImages(open)

  // Vẽ ảnh + hiệu ứng (khi các vùng đã chốt thay đổi; lúc đang kéo chỉ vẽ khung)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !source) return
    canvas.width = source.width
    canvas.height = source.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.clearRect(0, 0, source.width, source.height)
    ctx.drawImage(source.img, 0, 0, source.width, source.height)
    applyRegions(ctx, source.width, source.height, regions)
  }, [source, regions])

  const commit = (next: Region[]) => {
    setHistory((h) => [...h.slice(-49), regions])
    setRegions(next)
    clearResult()
  }
  const undo = () => {
    if (history.length === 0) return
    setRegions(history[history.length - 1])
    setHistory((h) => h.slice(0, -1))
    setSelectedId(null)
    clearResult()
  }
  const removeSelected = () => {
    if (selectedId === null) return
    commit(regions.filter((r) => r.id !== selectedId))
    setSelectedId(null)
  }

  // Phím tắt: Delete xoá vùng đang chọn, Ctrl/Cmd+Z hoàn tác
  const keyRef = useRef({ undo, removeSelected })
  useEffect(() => {
    keyRef.current = { undo, removeSelected }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        keyRef.current.undo()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        keyRef.current.removeSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const selected = regions.find((r) => r.id === selectedId) ?? null

  /** Đổi thiết lập: áp cho vùng đang chọn (nếu có) và cho các vùng vẽ sau. */
  const changeSetting = (p: Partial<Pick<Region, 'mode' | 'strength' | 'color'>>) => {
    if (p.mode) setMode(p.mode)
    if (p.strength !== undefined) setStrength(p.strength)
    if (p.color) setColor(p.color)
    if (selected) commit(regions.map((r) => (r.id === selected.id ? { ...r, ...p } : r)))
  }
  const applyToAll = () => commit(regions.map((r) => ({ ...r, mode, strength, color })))

  const toImage = (e: { clientX: number; clientY: number }) => {
    const rect = overlayRef.current!.getBoundingClientRect()
    return {
      x: Math.min(source!.width, Math.max(0, ((e.clientX - rect.left) / rect.width) * source!.width)),
      y: Math.min(source!.height, Math.max(0, ((e.clientY - rect.top) / rect.height) * source!.height)),
    }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!source || busy || e.button !== 0) return
    const p = toImage(e)
    const el = e.target as HTMLElement
    const handle = el.dataset.corner as Corner | undefined
    const hitId = Number(el.closest<HTMLElement>('[data-region]')?.dataset.region ?? NaN)
    const hit = regions.find((r) => r.id === hitId)
    overlayRef.current!.setPointerCapture(e.pointerId)
    e.preventDefault()
    if (hit && handle) {
      const ax = handle.includes('w') ? hit.x + hit.w : hit.x
      const ay = handle.includes('n') ? hit.y + hit.h : hit.y
      setDrag({ kind: 'resize', ax, ay, region: hit })
    } else if (hit) {
      setSelectedId(hit.id)
      setMode(hit.mode)
      setStrength(hit.strength)
      setColor(hit.color)
      setDrag({ kind: 'move', px: p.x, py: p.y, orig: hit, region: hit })
    } else {
      setSelectedId(null)
      setDrag({ kind: 'draw', x0: p.x, y0: p.y, region: { id: nextRegionId++, x: p.x, y: p.y, w: 0, h: 0, mode, strength, color } })
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || !source) return
    const p = toImage(e)
    if (drag.kind === 'draw') {
      setDrag({ ...drag, region: { ...drag.region, x: Math.min(drag.x0, p.x), y: Math.min(drag.y0, p.y), w: Math.abs(p.x - drag.x0), h: Math.abs(p.y - drag.y0) } })
    } else if (drag.kind === 'resize') {
      setDrag({ ...drag, region: { ...drag.region, x: Math.min(drag.ax, p.x), y: Math.min(drag.ay, p.y), w: Math.abs(p.x - drag.ax), h: Math.abs(p.y - drag.ay) } })
    } else {
      const o = drag.orig
      const x = Math.min(source.width - o.w, Math.max(0, o.x + p.x - drag.px))
      const y = Math.min(source.height - o.h, Math.max(0, o.y + p.y - drag.py))
      setDrag({ ...drag, region: { ...o, x, y } })
    }
  }

  const onPointerUp = () => {
    if (!drag || !source) return
    setDrag(null)
    const r = clampRegion(drag.region, source.width, source.height)
    // Bấm nhẹ (không kéo) thì không tạo vùng
    const minSide = Math.max(3, source.width / 200)
    if (drag.kind === 'draw') {
      if (!r || r.w < minSide || r.h < minSide) return
      commit([...regions, r])
      setSelectedId(r.id)
    } else {
      const o = drag.kind === 'move' ? drag.orig : regions.find((x) => x.id === drag.region.id)
      if (!r || !o || (r.x === o.x && r.y === o.y && r.w === o.w && r.h === o.h)) return
      commit(regions.map((x) => (x.id === r.id ? r : x)))
    }
  }

  const format = formats.find((f) => f.id === formatId) ?? formats[0]

  const exportImage = async () => {
    const canvas = canvasRef.current
    if (!source || !canvas || !format) return
    setBusy(true)
    setError('')
    try {
      // Vẽ sang canvas riêng; JPG không có nền trong suốt → lót trắng
      const out = document.createElement('canvas')
      out.width = canvas.width
      out.height = canvas.height
      const ctx = out.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      if (!format.alpha) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, out.width, out.height)
      }
      ctx.drawImage(canvas, 0, 0)
      const blob = await toBlob(out, format.mime, format.lossy ? quality / 100 : undefined)
      out.width = out.height = 0
      if (!blob || blob.type !== format.mime) throw new Error(t('Không xuất được {format} — ảnh có thể quá lớn.', { format: format.label }))
      clearResult()
      const url = URL.createObjectURL(blob)
      resultUrl.current = url
      setResult({ url, name: `${baseName(source.file.name)}-da-che.${format.ext}`, size: blob.size })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  // Các vùng hiển thị trên lớp phủ (vùng đang kéo thay cho bản đã chốt)
  const shown = (() => {
    if (!drag) return regions
    if (drag.kind === 'draw') return [...regions, drag.region]
    return regions.map((r) => (r.id === drag.region.id ? drag.region : r))
  })()
  const pct = (v: number, total: number) => `${(v / total) * 100}%`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Làm mờ / che vùng ảnh')}
        description={t('Kéo chuột (hoặc ngón tay) trên ảnh để khoanh vùng cần giấu — số tài khoản, khuôn mặt, biển số, tin nhắn… — rồi chọn làm mờ, pixel hoá hoặc tô kín.')}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={source ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn, hoặc dán ảnh chụp màn hình (Ctrl+V)')}
        onFiles={open}
      />
      {loadError && <Alert severity="error">{loadError}</Alert>}

      {source && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  value={mode}
                  onChange={(_, m: RedactMode | null) => m && changeSetting({ mode: m })}
                  aria-label={t('Kiểu che')}
                >
                  <ToggleButton value="blur" sx={{ gap: 0.75 }}>
                    <BlurOnIcon fontSize="small" />
                    {t('Làm mờ')}
                  </ToggleButton>
                  <ToggleButton value="pixelate" sx={{ gap: 0.75 }}>
                    <GridOnIcon fontSize="small" />
                    {t('Pixel hoá')}
                  </ToggleButton>
                  <ToggleButton value="solid" sx={{ gap: 0.75 }}>
                    <SquareIcon fontSize="small" />
                    {t('Tô kín')}
                  </ToggleButton>
                </ToggleButtonGroup>
                <Box sx={{ flexGrow: 1 }} />
                <Button size="small" startIcon={<UndoIcon />} disabled={history.length === 0} onClick={undo}>
                  {t('Hoàn tác')}
                </Button>
                <Button size="small" startIcon={<DeleteOutlineIcon />} disabled={!selected} onClick={removeSelected}>
                  {t('Xoá vùng')}
                </Button>
                <Button size="small" color="inherit" disabled={regions.length === 0} onClick={() => commit([])}>
                  {t('Xoá hết vùng')}
                </Button>
              </Stack>

              <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                {mode === 'solid' ? (
                  <ColorSwatch label={t('Màu tô')} value={color} onChange={(c) => changeSetting({ color: c })} />
                ) : (
                  <Box sx={{ flexGrow: 1, minWidth: 200, maxWidth: 360 }}>
                    <LabeledSlider
                      id="redact-strength"
                      label={t('Độ mạnh: {value}', { value: strength })}
                      value={strength}
                      min={1}
                      max={10}
                      onChange={setStrength}
                      onCommit={(v) => changeSetting({ strength: v })}
                    />
                  </Box>
                )}
                {regions.length > 1 && (
                  <Button size="small" variant="outlined" onClick={applyToAll}>
                    {t('Áp dụng cho mọi vùng')}
                  </Button>
                )}
              </Stack>

              <Box sx={{ display: 'flex', justifyContent: 'center', borderRadius: 1, overflow: 'hidden', ...checkerboard }}>
                <Box
                  sx={{
                    position: 'relative',
                    lineHeight: 0,
                    // Khung đúng bằng ảnh hiển thị để lớp phủ khớp từng pixel
                    width: `min(100%, ${source.width}px, calc(70vh * ${source.width / source.height}))`,
                  }}
                >
                  <Box
                    component="canvas"
                    ref={canvasRef}
                    sx={{ display: 'block', width: '100%', height: 'auto', aspectRatio: `${source.width} / ${source.height}` }}
                  />
                  <Box
                    ref={overlayRef}
                    role="application"
                    aria-label={t('Kéo để khoanh vùng cần che')}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    sx={{ position: 'absolute', inset: 0, cursor: 'crosshair', touchAction: 'none', userSelect: 'none' }}
                  >
                    {shown.map((r) => {
                      const active = r.id === selectedId || (drag?.region.id === r.id)
                      return (
                        <Box
                          key={r.id}
                          data-region={r.id}
                          sx={{
                            position: 'absolute',
                            left: pct(r.x, source.width),
                            top: pct(r.y, source.height),
                            width: pct(r.w, source.width),
                            height: pct(r.h, source.height),
                            cursor: 'move',
                            outline: active ? '2px solid' : '1px dashed',
                            outlineColor: active ? 'primary.main' : 'rgba(255,255,255,0.9)',
                            boxShadow: active ? 'none' : '0 0 0 1px rgba(0,0,0,0.5)',
                          }}
                        >
                          {r.id === selectedId &&
                            !drag &&
                            CORNERS.map((c) => (
                              <Box
                                key={c}
                                data-corner={c}
                                sx={{
                                  position: 'absolute',
                                  width: 14,
                                  height: 14,
                                  bgcolor: 'background.paper',
                                  border: 2,
                                  borderColor: 'primary.main',
                                  borderRadius: '50%',
                                  left: c.includes('w') ? -7 : undefined,
                                  right: c.includes('e') ? -7 : undefined,
                                  top: c.includes('n') ? -7 : undefined,
                                  bottom: c.includes('s') ? -7 : undefined,
                                  cursor: c === 'nw' || c === 'se' ? 'nwse-resize' : 'nesw-resize',
                                }}
                              />
                            ))}
                        </Box>
                      )
                    })}
                  </Box>
                </Box>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {regions.length === 0
                  ? t('Kéo trên ảnh để khoanh vùng đầu tiên. Bấm vào vùng để chọn, kéo để dời, kéo chấm tròn ở góc để đổi cỡ.')
                  : t('{count} vùng · Delete: xoá vùng đang chọn · Ctrl+Z: hoàn tác', { count: regions.length })}
              </Typography>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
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
              {format?.lossy && (
                <Typography variant="body2" color="text.secondary">
                  {t('Ảnh chụp màn hình nên xuất PNG để chữ còn lại vẫn nét.')}
                </Typography>
              )}
              <Box>
                <Button variant="contained" size="large" disabled={busy || !format || regions.length === 0} onClick={exportImage}>
                  {busy ? t('Đang xuất…') : t('Xuất ảnh')}
                </Button>
              </Box>
              {error && <Alert severity="error">{error}</Alert>}
              {result && (
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography noWrap title={result.name} sx={{ fontWeight: 500 }}>
                      {result.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {tRich('{width}×{height} · <b>{size}</b>', {
                        b: (c) => <b>{c}</b>,
                        width: source.width,
                        height: source.height,
                        size: formatBytes(result.size),
                      })}
                    </Typography>
                  </Box>
                  <Button component="a" href={result.url} download={result.name} variant="contained" startIcon={<DownloadIcon />}>
                    {t('Tải về')}
                  </Button>
                </Stack>
              )}
              <Alert severity="info" variant="outlined">
                {t('Ảnh xuất ra được vẽ lại từ đầu nên không còn EXIF, vị trí GPS hay bất kỳ lớp nào bên dưới vùng đã che.')}
              </Alert>
            </Stack>
          </Paper>
        </>
      )}
    </Stack>
  )
}
