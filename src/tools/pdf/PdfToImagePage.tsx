import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import { zipSync } from 'fflate'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { baseName, errorMessage, parseRanges, type LoadedPdf } from './lib.ts'
import { SinglePdfInput } from './parts.tsx'
import { renderPdfPages } from './thumbs.ts'
import { t } from '../../i18n/index.ts'

type Format = 'jpg' | 'png'
type Scope = 'all' | 'range'

const DPI_CHOICES = [72, 150, 300]

interface PageImage {
  page: number
  name: string
  blob: Blob
  url: string
}

export default function PdfToImagePage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [format, setFormat] = useState<Format>('jpg')
  const [dpi, setDpi] = useState(150)
  const [quality, setQuality] = useState(85)
  const [scope, setScope] = useState<Scope>('all')
  const [range, setRange] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [images, setImages] = useState<PageImage[]>([])
  /** Mỗi lần bấm chuyển / đổi file tăng số này; lượt cũ thấy số khác thì tự dừng */
  const runRef = useRef(0)
  const urlsRef = useRef<string[]>([])

  const clearImages = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    urlsRef.current = []
    setImages([])
  }

  useEffect(
    () => () => {
      runRef.current++
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    },
    [],
  )

  const parsed = pdf && scope === 'range' ? parseRanges(range, pdf.pageCount) : null
  const pages = pdf
    ? scope === 'all'
      ? Array.from({ length: pdf.pageCount }, (_, i) => i + 1)
      : [...new Set((parsed?.groups ?? []).flat())].map((i) => i + 1)
    : []

  const reset = () => {
    runRef.current++
    setBusy(false)
    setError('')
    clearImages()
  }

  const convert = async () => {
    if (!pdf || pages.length === 0) return
    reset()
    const run = runRef.current
    const ext = format === 'jpg' ? 'jpg' : 'png'
    const width = String(pdf.pageCount).length
    setBusy(true)
    setDone(0)
    setTotal(pages.length)
    try {
      await renderPdfPages(
        pdf.bytes,
        pages,
        { scale: dpi / 72, type: format === 'jpg' ? 'image/jpeg' : 'image/png', quality: quality / 100 },
        (page, blob) => {
          if (runRef.current !== run) return
          const url = URL.createObjectURL(blob)
          urlsRef.current.push(url)
          const name = `${baseName(pdf.file.name)}-${String(page).padStart(width, '0')}.${ext}`
          setImages((list) => [...list, { page, name, blob, url }])
          setDone((n) => n + 1)
        },
        () => runRef.current !== run,
      )
    } catch (e) {
      if (runRef.current === run) setError(errorMessage(e))
    } finally {
      if (runRef.current === run) setBusy(false)
    }
  }

  const downloadZip = async () => {
    if (!pdf) return
    const entries: Record<string, Uint8Array> = {}
    for (const img of images) entries[img.name] = new Uint8Array(await img.blob.arrayBuffer())
    // JPG/PNG đã nén sẵn → chỉ đóng gói
    const zip = zipSync(entries, { level: 0 })
    downloadBlob(new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), `${baseName(pdf.file.name)}-anh.zip`)
  }

  const totalSize = images.reduce((n, img) => n + img.blob.size, 0)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('PDF sang JPG / PNG')}
        description={t('Chuyển từng trang PDF thành ảnh JPG hoặc PNG sắc nét, chọn độ phân giải và trang cần lấy.')}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          reset()
          setPdf(p)
          setRange('')
        }}
      />

      {pdf && (
        <Section title={t('Tuỳ chọn')}>
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>
                {t('Định dạng')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={format}
                disabled={busy}
                onChange={(_, v: Format | null) => v && setFormat(v)}
              >
                <ToggleButton value="jpg">JPG</ToggleButton>
                <ToggleButton value="png">PNG</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>
                {t('Độ phân giải')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={dpi}
                disabled={busy}
                onChange={(_, v: number | null) => v && setDpi(v)}
              >
                {DPI_CHOICES.map((d) => (
                  <ToggleButton key={d} value={d}>
                    {d} DPI
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="caption" color="text.secondary">
                {dpi <= 72
                  ? t('Nhẹ, đủ xem trên màn hình')
                  : dpi <= 150
                    ? t('Cân bằng giữa độ nét và dung lượng')
                    : t('Rất nét, hợp để in — file lớn')}
              </Typography>
            </Stack>
            {format === 'jpg' && (
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>
                  {t('Chất lượng JPG')}
                </Typography>
                <Slider
                  value={quality}
                  min={40}
                  max={100}
                  disabled={busy}
                  onChange={(_, v) => setQuality(v as number)}
                  valueLabelDisplay="auto"
                  sx={{ maxWidth: 320 }}
                  aria-label={t('Chất lượng JPG')}
                />
                <Typography variant="body2" sx={{ width: 40, fontVariantNumeric: 'tabular-nums' }}>
                  {quality}%
                </Typography>
              </Stack>
            )}
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110, pt: 0.75 }}>
                {t('Trang')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={scope}
                disabled={busy}
                onChange={(_, v: Scope | null) => v && setScope(v)}
              >
                <ToggleButton value="all">{t('Tất cả ({count})', { count: pdf.pageCount })}</ToggleButton>
                <ToggleButton value="range">{t('Chọn trang')}</ToggleButton>
              </ToggleButtonGroup>
              {scope === 'range' && (
                <TextField
                  size="small"
                  value={range}
                  disabled={busy}
                  onChange={(e) => setRange(e.target.value)}
                  placeholder={t('vd 1-3, 5, 8-10')}
                  error={Boolean(range.trim() && parsed?.error)}
                  helperText={range.trim() ? parsed?.error : undefined}
                  sx={{ minWidth: 220 }}
                />
              )}
            </Stack>
          </Stack>
        </Section>
      )}

      {busy && (
        <Box>
          <LinearProgress variant={total > 0 ? 'determinate' : 'indeterminate'} value={total ? (done / total) * 100 : 0} />
          <Typography variant="caption" color="text.secondary">
            {t('Đã chuyển {done}/{total} trang…', { done, total })}
          </Typography>
        </Box>
      )}
      {error && <Alert severity="error">{t('Không chuyển được. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="contained" size="large" disabled={busy || pages.length === 0} onClick={convert}>
            {t('Chuyển {count} trang sang {format}', { count: pages.length, format: format.toUpperCase() })}
          </Button>
          {busy && (
            <Button color="inherit" onClick={() => {
              runRef.current++
              setBusy(false)
            }}>
              {t('Dừng')}
            </Button>
          )}
        </Stack>
      )}

      {images.length > 0 && (
        <Section
          title={t('{count} ảnh · {size}', { count: images.length, size: formatBytes(totalSize) })}
          action={
            <Button variant="contained" startIcon={<FolderZipIcon />} disabled={busy} onClick={downloadZip}>
              {t('Tải tất cả (.zip)')}
            </Button>
          }
        >
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {images.map((img) => (
              <Paper key={img.page} variant="outlined" sx={{ p: 1 }}>
                <Box sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', overflow: 'hidden', bgcolor: 'action.hover', borderRadius: 1 }}>
                  <Box
                    component="img"
                    src={img.url}
                    alt={t('Trang {n}', { n: img.page })}
                    sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', boxShadow: 1 }}
                  />
                </Box>
                <Stack direction="row" sx={{ alignItems: 'center', mt: 0.5 }}>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {t('Trang {n}', { n: img.page })}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatBytes(img.blob.size)}
                    </Typography>
                  </Box>
                  <Tooltip title={t('Tải về')}>
                    <IconButton
                      size="small"
                      onClick={() => downloadBlob(img.blob, img.name)}
                      aria-label={t('Tải {name}', { name: img.name })}
                    >
                      <DownloadIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Paper>
            ))}
          </Box>
        </Section>
      )}
    </Stack>
  )
}
