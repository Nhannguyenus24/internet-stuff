import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong'
import DownloadIcon from '@mui/icons-material/Download'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import ColorInput from '../color/ColorInput.tsx'
import { loadImage, toBlob } from '../image-convert/convert.ts'
import { baseName, isImageFile } from '../image/util.ts'
import { canvasToPrintBlob } from './dpi.ts'
import {
  DEFAULT_VIEW,
  drawGuide,
  drawPhoto,
  drawSheet,
  findHead,
  layoutSheet,
  mmToPx,
  PAPERS,
  PHOTO_PRESETS,
  sheetCapacity,
  viewForHead,
  type HeadBox,
  type View,
} from './idPhoto.ts'

type Model = 'isnet_quint8' | 'isnet_fp16'
type BgId = 'white' | 'blue' | 'gray' | 'custom'

const BACKGROUNDS: { id: Exclude<BgId, 'custom'>; color: string; label: string }[] = [
  { id: 'white', color: '#ffffff', label: t('Trắng') },
  { id: 'blue', color: '#3c8ce7', label: t('Xanh dương') },
  { id: 'gray', color: '#e4e6e9', label: t('Xám nhạt') },
]

/** Cạnh dài tối đa của ảnh làm việc — đủ cho ảnh 6 cm ở 600 DPI, nhẹ cho mô hình tách nền */
const WORK_SIDE = 2400
/** Chiều cao nội bộ của khung xem trước (px) */
const PREVIEW_H = 720

interface Progress {
  label: string
  value?: number
}

function toCanvas(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, w, h)
  return c
}

/** Tìm đầu trên bản thu nhỏ của ảnh đã tách nền rồi quy về toạ độ ảnh gốc. */
function detectHead(cutout: HTMLCanvasElement): HeadBox | null {
  const s = Math.min(1, 400 / Math.max(cutout.width, cutout.height))
  const w = Math.max(1, Math.round(cutout.width * s))
  const h = Math.max(1, Math.round(cutout.height * s))
  const small = toCanvas(cutout, w, h)
  const data = small.getContext('2d')?.getImageData(0, 0, w, h).data
  if (!data) return null
  const head = findHead(data, w, h)
  return head && { crown: head.crown / s, centerX: head.centerX / s, height: head.height / s }
}

export default function IdPhotoPage() {
  const [file, setFile] = useState<File | null>(null)
  const [orig, setOrig] = useState<HTMLCanvasElement | null>(null)
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null)
  const [useCutout, setUseCutout] = useState(true)
  const [model, setModel] = useState<Model>('isnet_fp16')
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState('')
  const [bgId, setBgId] = useState<BgId>('white')
  const [customBg, setCustomBg] = useState('#dbe9f7')
  const [presetId, setPresetId] = useState('3x4')
  const [view, setView] = useState<View>(DEFAULT_VIEW)
  const [head, setHead] = useState<HeadBox | null>(null)
  const [showGuide, setShowGuide] = useState(true)
  const [dpi, setDpi] = useState(300)
  const [format, setFormat] = useState<'jpg' | 'png'>('jpg')
  const [paperId, setPaperId] = useState('4r')
  const [copiesWanted, setCopiesWanted] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const sheetRef = useRef<HTMLCanvasElement>(null)
  const jobRef = useRef(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ view: View; x: number; y: number; dist: number } | null>(null)

  useEffect(() => {
    const job = jobRef
    return () => {
      job.current++ // bỏ qua kết quả tách nền còn dang dở khi rời trang
    }
  }, [])

  const preset = PHOTO_PRESETS.find((p) => p.id === presetId) ?? PHOTO_PRESETS[1]
  const paper = PAPERS.find((p) => p.id === paperId) ?? PAPERS[0]
  const capacity = sheetCapacity(paper, preset.w, preset.h)
  const copies = Math.max(1, Math.min(copiesWanted ?? capacity, capacity))
  const layout = useMemo(() => {
    const pr = PHOTO_PRESETS.find((p) => p.id === presetId) ?? PHOTO_PRESETS[1]
    return layoutSheet(PAPERS.find((p) => p.id === paperId) ?? PAPERS[0], pr.w, pr.h, copies)
  }, [paperId, presetId, copies])
  const active = cutout && useCutout ? cutout : orig
  const bgColor = bgId === 'custom' ? customBg : (BACKGROUNDS.find((b) => b.id === bgId)?.color ?? '#ffffff')
  const background = cutout && useCutout ? bgColor : '#ffffff'
  const busy = progress !== null
  // Giấy A4 ở 600 DPI vượt giới hạn canvas của Safari → tờ in A4 tối đa 300 DPI
  const sheetDpi = paper.id === 'a4' ? Math.min(dpi, 300) : dpi

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    jobRef.current++
    setError('')
    setProgress(null)
    try {
      const img = await loadImage(f)
      const w0 = img.naturalWidth || 1200
      const h0 = img.naturalHeight || 1600
      const s = Math.min(1, WORK_SIDE / Math.max(w0, h0))
      setOrig(toCanvas(img, Math.max(1, Math.round(w0 * s)), Math.max(1, Math.round(h0 * s))))
      setFile(f)
      setCutout(null)
      setHead(null)
      setView(DEFAULT_VIEW)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const removeBg = async () => {
    if (!orig) return
    const job = ++jobRef.current
    setError('')
    setProgress({ label: t('Đang chuẩn bị…') })
    try {
      const input = await toBlob(orig, 'image/png')
      if (!input) throw new Error(t('Không xuất được ảnh.'))
      const { removeBackground } = await import('@imgly/background-removal')
      const blob = await removeBackground(input, {
        model,
        output: { format: 'image/png' },
        progress: (key: string, current: number, total: number) => {
          if (job !== jobRef.current) return
          const value = total > 0 ? Math.round((current / total) * 100) : undefined
          setProgress(
            key.startsWith('fetch')
              ? { label: t('Đang tải mô hình AI (chỉ lần đầu)…'), value }
              : { label: t('Đang tách nền…'), value },
          )
        },
      })
      if (job !== jobRef.current) return
      const img = await loadImage(blob)
      const cut = toCanvas(img, orig.width, orig.height)
      if (job !== jobRef.current) return
      setCutout(cut)
      setUseCutout(true)
      const found = detectHead(cut)
      setHead(found)
      if (found) setView(viewForHead(found, cut.width, cut.height, preset))
    } catch (e) {
      if (job !== jobRef.current) return
      const message = e instanceof Error ? e.message : String(e)
      setError(
        /fetch|network|load/i.test(message)
          ? t('Không tải được mô hình AI — kiểm tra kết nối mạng rồi thử lại. ({message})', { message })
          : t('Không tách được nền ảnh này. ({message})', { message }),
      )
    } finally {
      if (job === jobRef.current) setProgress(null)
    }
  }

  const changePreset = (id: string) => {
    const next = PHOTO_PRESETS.find((p) => p.id === id)
    if (!next) return
    setPresetId(id)
    if (head && orig) setView(viewForHead(head, orig.width, orig.height, next))
  }

  // Vẽ khung xem trước
  useEffect(() => {
    const c = previewRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx || !active) return
    const w = Math.round((PREVIEW_H * preset.w) / preset.h)
    c.width = w
    c.height = PREVIEW_H
    drawPhoto(ctx, active, w, PREVIEW_H, view, background)
    if (showGuide) drawGuide(ctx, w, PREVIEW_H, preset)
  }, [active, preset, view, background, showGuide])

  // Vẽ tờ in thu nhỏ
  useEffect(() => {
    const c = sheetRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx || !active) return
    const previewDpi = 420 / (Math.max(layout.pageW, layout.pageH) / 25.4)
    c.width = Math.round((layout.pageW / 25.4) * previewDpi)
    c.height = Math.round((layout.pageH / 25.4) * previewDpi)
    const pw = mmToPx(preset.w, previewDpi * 2)
    const ph = mmToPx(preset.h, previewDpi * 2)
    const photo = document.createElement('canvas')
    photo.width = pw
    photo.height = ph
    const pctx = photo.getContext('2d')
    if (!pctx) return
    drawPhoto(pctx, active, pw, ph, view, background)
    drawSheet(ctx, layout, photo, preset.w, preset.h, previewDpi)
  }, [active, layout, preset, view, background])

  // Lăn chuột để phóng to / thu nhỏ (cần listener không thụ động để chặn cuộn trang)
  useEffect(() => {
    const c = previewRef.current
    if (!c) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setView((v) => ({ ...v, zoom: Math.min(6, Math.max(0.3, v.zoom * Math.exp(-e.deltaY * 0.0015))) }))
    }
    c.addEventListener('wheel', onWheel, { passive: false })
    return () => c.removeEventListener('wheel', onWheel)
  }, [orig])

  const startGesture = (v: View) => {
    const pts = [...pointers.current.values()]
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length
    const y = pts.reduce((s, p) => s + p.y, 0) / pts.length
    const dist = pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0
    gesture.current = { view: v, x, y, dist }
  }

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    startGesture(view)
  }
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const rect = e.currentTarget.getBoundingClientRect()
    const pts = [...pointers.current.values()]
    const g = gesture.current
    const x = pts.reduce((s, p) => s + p.x, 0) / pts.length
    const y = pts.reduce((s, p) => s + p.y, 0) / pts.length
    const zoom =
      pts.length >= 2 && g.dist > 0
        ? Math.min(6, Math.max(0.3, (g.view.zoom * Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)) / g.dist))
        : g.view.zoom
    setView({
      ...g.view,
      zoom,
      panX: g.view.panX + (x - g.x) / rect.width,
      panY: g.view.panY + (y - g.y) / rect.height,
    })
  }
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size > 0) startGesture(view)
    else gesture.current = null
  }

  const renderPhoto = (atDpi: number) => {
    if (!active) throw new Error(t('Chưa có ảnh.'))
    const c = document.createElement('canvas')
    c.width = mmToPx(preset.w, atDpi)
    c.height = mmToPx(preset.h, atDpi)
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
    drawPhoto(ctx, active, c.width, c.height, view, background)
    return c
  }

  const renderSheet = () => {
    const photo = renderPhoto(sheetDpi)
    const c = document.createElement('canvas')
    c.width = Math.round((layout.pageW / 25.4) * sheetDpi)
    c.height = Math.round((layout.pageH / 25.4) * sheetDpi)
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
    drawSheet(ctx, layout, photo, preset.w, preset.h, sheetDpi)
    return c
  }

  const stem = `${file ? baseName(file.name) : 'anh'}-anh-the-${preset.id}`

  const exportJob = async (fn: () => Promise<void>) => {
    setExporting(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setExporting(false)
    }
  }

  const downloadSingle = () =>
    exportJob(async () => {
      const mime = format === 'jpg' ? 'image/jpeg' : 'image/png'
      const blob = await canvasToPrintBlob(renderPhoto(dpi), mime, dpi)
      if (!blob) throw new Error(t('Không xuất được ảnh.'))
      downloadBlob(blob, `${stem}-${dpi}dpi.${format}`)
    })

  const downloadSheet = () =>
    exportJob(async () => {
      const blob = await canvasToPrintBlob(renderSheet(), 'image/jpeg', sheetDpi)
      if (!blob) throw new Error(t('Không xuất được ảnh.'))
      downloadBlob(blob, `${stem}-${paper.id}-${copies}-anh.jpg`)
    })

  const downloadPdf = () =>
    exportJob(async () => {
      const jpg = await toBlob(renderSheet(), 'image/jpeg', 0.95)
      if (!jpg) throw new Error(t('Không xuất được ảnh.'))
      const { PDFDocument } = await import('pdf-lib')
      const doc = await PDFDocument.create()
      const w = (layout.pageW / 25.4) * 72
      const h = (layout.pageH / 25.4) * 72
      const page = doc.addPage([w, h])
      const image = await doc.embedJpg(new Uint8Array(await jpg.arrayBuffer()))
      page.drawImage(image, { x: 0, y: 0, width: w, height: h })
      const bytes = await doc.save()
      downloadBlob(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${stem}-${paper.id}-${copies}-anh.pdf`)
    })

  const pxW = mmToPx(preset.w, dpi)
  const pxH = mmToPx(preset.h, dpi)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Làm ảnh thẻ')}
        description={t(
          'Chụp ảnh chân dung bằng điện thoại rồi làm thành ảnh thẻ 3×4, 4×6, hộ chiếu, visa: xoá nền bằng AI, đổi nền trắng / xanh, căn khuôn mặt, xuất ảnh in 300–600 DPI và tờ in 10×15 cm hoặc A4 có đường cắt.',
        )}
        privacy="online"
        note={t(
          'Ảnh của bạn được xử lý trên máy và không được gửi đi đâu. Lần đầu xoá nền, trình duyệt tải mô hình AI (khoảng 40–80 MB) từ máy chủ của IMG.LY (staticimgly.com).',
        )}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={file ? t('Chọn ảnh khác') : t('Kéo thả ảnh chân dung vào đây')}
        subtitle={t('hoặc bấm để chọn — chụp thẳng mặt, đủ sáng, thấy rõ vai')}
        onFiles={open}
      />
      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {orig && active && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.1fr)' }, alignItems: 'start' }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box
                component="canvas"
                ref={previewRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                aria-label={t('Khung ảnh thẻ — kéo để dịch, lăn chuột hoặc chụm hai ngón để phóng to')}
                sx={{
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: 460,
                  height: 'auto',
                  cursor: 'grab',
                  touchAction: 'none',
                  boxShadow: '0 1px 6px rgba(0,0,0,.25)',
                  '&:active': { cursor: 'grabbing' },
                }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                {t('Kéo ảnh để dịch, lăn chuột hoặc chụm hai ngón để phóng to. Đỉnh đầu chạm vạch trên, mắt nằm trên vạch xanh, cằm nằm trong dải vàng.')}
              </Typography>
              <Box sx={{ width: '100%' }}>
                <Typography variant="body2" id="id-zoom">
                  {tRich('Phóng to: <b>{value}%</b>', { b: (c) => <b>{c}</b>, value: Math.round(view.zoom * 100) })}
                </Typography>
                <Slider
                  aria-labelledby="id-zoom"
                  min={0.3}
                  max={6}
                  step={0.01}
                  value={view.zoom}
                  onChange={(_, v) => setView((cur) => ({ ...cur, zoom: v as number }))}
                />
                <Typography variant="body2" id="id-rotate">
                  {tRich('Xoay: <b>{value}°</b>', { b: (c) => <b>{c}</b>, value: view.rotate.toFixed(1) })}
                </Typography>
                <Slider
                  aria-labelledby="id-rotate"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={view.rotate}
                  onChange={(_, v) => setView((cur) => ({ ...cur, rotate: v as number }))}
                />
              </Box>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                <FormControlLabel
                  control={<Switch checked={showGuide} onChange={(e) => setShowGuide(e.target.checked)} />}
                  label={t('Khung căn mặt')}
                />
                <Tooltip title={head ? '' : t('Cần xoá nền trước để nhận ra vị trí đầu')}>
                  <span>
                    <Button
                      startIcon={<CenterFocusStrongIcon />}
                      disabled={!head}
                      onClick={() => head && setView(viewForHead(head, orig.width, orig.height, preset))}
                    >
                      {t('Tự căn khuôn mặt')}
                    </Button>
                  </span>
                </Tooltip>
                <Button startIcon={<RestartAltIcon />} color="inherit" onClick={() => setView(DEFAULT_VIEW)}>
                  {t('Đặt lại')}
                </Button>
              </Stack>
            </Stack>
          </Paper>

          <Stack spacing={3} sx={{ minWidth: 0 }}>
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    {t('Cỡ ảnh')}
                  </Typography>
                  <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(min(170px, 100%), 1fr))' }}>
                    {PHOTO_PRESETS.map((p) => (
                      <ButtonBase
                        key={p.id}
                        onClick={() => changePreset(p.id)}
                        aria-pressed={p.id === presetId}
                        sx={{
                          display: 'block',
                          textAlign: 'start',
                          p: 1.25,
                          borderRadius: 1.5,
                          border: 2,
                          borderColor: p.id === presetId ? 'primary.main' : 'divider',
                          bgcolor: p.id === presetId ? 'action.selected' : 'transparent',
                        }}
                      >
                        <Typography sx={{ fontWeight: 700 }}>{p.label}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {p.hint}
                        </Typography>
                      </ButtonBase>
                    ))}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    {t('Nền ảnh')}
                  </Typography>
                  {!cutout ? (
                    <Stack spacing={1.5}>
                      <Typography variant="body2" color="text.secondary">
                        {t('Xoá nền bằng AI để thay nền trắng hoặc xanh theo quy định.')}
                      </Typography>
                      <ToggleButtonGroup
                        exclusive
                        fullWidth
                        size="small"
                        color="primary"
                        value={model}
                        disabled={busy}
                        onChange={(_, m: Model | null) => m && setModel(m)}
                        aria-label={t('Mô hình')}
                      >
                        <ToggleButton value="isnet_fp16">{t('Chuẩn (đẹp hơn, ~80 MB)')}</ToggleButton>
                        <ToggleButton value="isnet_quint8">{t('Nhẹ (tải nhanh, ~40 MB)')}</ToggleButton>
                      </ToggleButtonGroup>
                      <Button variant="contained" startIcon={<AutoFixHighIcon />} disabled={busy} onClick={removeBg}>
                        {t('Xoá nền')}
                      </Button>
                    </Stack>
                  ) : (
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                        {BACKGROUNDS.map((b) => (
                          <Button
                            key={b.id}
                            variant={bgId === b.id ? 'contained' : 'outlined'}
                            disabled={!useCutout}
                            onClick={() => setBgId(b.id)}
                            startIcon={<Box sx={{ width: 18, height: 18, borderRadius: 0.5, bgcolor: b.color, border: '1px solid rgba(0,0,0,.3)' }} />}
                          >
                            {b.label}
                          </Button>
                        ))}
                        <Button variant={bgId === 'custom' ? 'contained' : 'outlined'} disabled={!useCutout} onClick={() => setBgId('custom')}>
                          {t('Màu khác')}
                        </Button>
                      </Stack>
                      {bgId === 'custom' && useCutout && <ColorInput label={t('Màu nền')} value={customBg} onChange={setCustomBg} />}
                      <FormControlLabel
                        control={<Switch checked={useCutout} onChange={(e) => setUseCutout(e.target.checked)} />}
                        label={t('Dùng ảnh đã xoá nền')}
                      />
                    </Stack>
                  )}
                  {progress && (
                    <Box sx={{ mt: 1.5 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                        {progress.label}
                        {progress.value !== undefined ? ` ${progress.value}%` : ''}
                      </Typography>
                      <LinearProgress
                        sx={{ borderRadius: 1 }}
                        variant={progress.value !== undefined ? 'determinate' : 'indeterminate'}
                        value={progress.value}
                      />
                    </Box>
                  )}
                </Box>
              </Stack>
            </Paper>

            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack spacing={2}>
                <Typography variant="subtitle2">{t('Tải một ảnh')}</Typography>
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    color="primary"
                    value={dpi}
                    onChange={(_, v: number | null) => v && setDpi(v)}
                    aria-label={t('Độ phân giải')}
                  >
                    <ToggleButton value={300}>300 DPI</ToggleButton>
                    <ToggleButton value={600}>600 DPI</ToggleButton>
                  </ToggleButtonGroup>
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    color="primary"
                    value={format}
                    onChange={(_, v: 'jpg' | 'png' | null) => v && setFormat(v)}
                    aria-label={t('Định dạng')}
                  >
                    <ToggleButton value="jpg">JPG</ToggleButton>
                    <ToggleButton value="png">PNG</ToggleButton>
                  </ToggleButtonGroup>
                </Stack>
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Button variant="contained" startIcon={<DownloadIcon />} disabled={exporting} onClick={downloadSingle}>
                    {t('Tải ảnh thẻ')}
                  </Button>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {pxW} × {pxH} px · {preset.label}
                  </Typography>
                </Stack>
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}

      {orig && active && (
        <Section title={t('Tờ in nhiều ảnh')}>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'auto minmax(0, 1fr)' }, alignItems: 'start' }}>
            <Box
              component="canvas"
              ref={sheetRef}
              aria-label={t('Xem trước tờ in')}
              sx={{ display: 'block', maxWidth: '100%', maxHeight: 420, height: 'auto', mx: 'auto', boxShadow: '0 1px 6px rgba(0,0,0,.25)' }}
            />
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Khổ giấy')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  value={paperId}
                  onChange={(_, v: string | null) => v && setPaperId(v)}
                  aria-label={t('Khổ giấy')}
                >
                  {PAPERS.map((p) => (
                    <ToggleButton key={p.id} value={p.id}>
                      {p.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
              {capacity === 0 ? (
                <Alert severity="warning">{t('Ảnh cỡ này không vừa khổ giấy đã chọn.')}</Alert>
              ) : (
                <Box>
                  <Typography variant="body2" id="id-copies">
                    {tRich('Số ảnh trên tờ: <b>{count}</b> (tối đa {max})', { b: (c) => <b>{c}</b>, count: copies, max: capacity })}
                  </Typography>
                  <Slider
                    aria-labelledby="id-copies"
                    min={1}
                    max={Math.max(1, capacity)}
                    step={1}
                    marks
                    value={copies}
                    onChange={(_, v) => setCopiesWanted(v as number)}
                  />
                </Box>
              )}
              <Typography variant="body2" color="text.secondary">
                {t('Tờ in có đường cắt mảnh quanh từng ảnh. Khi in, chọn đúng khổ giấy và tỉ lệ 100% (không “vừa trang”). Bản PDF giữ đúng kích thước thật nên in tại nhà dễ hơn.')}
              </Typography>
              {paper.id === 'a4' && dpi > 300 && (
                <Typography variant="body2" color="text.secondary">
                  {t('Tờ A4 được xuất ở 300 DPI để trình duyệt không bị quá tải bộ nhớ.')}
                </Typography>
              )}
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button variant="contained" startIcon={<DownloadIcon />} disabled={exporting || capacity === 0} onClick={downloadSheet}>
                  {t('Tải tờ in JPG')}
                </Button>
                <Button variant="outlined" startIcon={<PictureAsPdfIcon />} disabled={exporting || capacity === 0} onClick={downloadPdf}>
                  {t('Tải tờ in PDF')}
                </Button>
              </Stack>
              {exporting && <LinearProgress sx={{ borderRadius: 1 }} />}
              <Typography variant="caption" color="text.secondary">
                {t('Ảnh gốc làm việc: {width}×{height} px', { width: orig.width, height: orig.height })}
                {file ? ` · ${formatBytes(file.size)}` : ''}
              </Typography>
            </Stack>
          </Box>
        </Section>
      )}
    </Stack>
  )
}
