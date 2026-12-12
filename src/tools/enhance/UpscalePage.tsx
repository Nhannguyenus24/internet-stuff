import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { loadImage, toBlob } from '../image-convert/convert.ts'
import { baseName, checkerboard, isImageFile } from '../image/util.ts'
import { CancelledError, MODEL_SIZE_MB, Upscaler, UpscaleError, type UpscaleProgress } from './upscaler.ts'

type Scale = 2 | 4
type Format = 'image/png' | 'image/jpeg' | 'image/webp'

/** Giới hạn ảnh kết quả ~16,7 triệu điểm ảnh (4096×4096) — mức canvas an toàn trên mọi trình duyệt, kể cả Safari */
const MAX_OUT_PIXELS = 4096 * 4096
const FORMATS: { mime: Format; label: string; ext: string }[] = [
  { mime: 'image/png', label: 'PNG', ext: 'png' },
  { mime: 'image/jpeg', label: 'JPG', ext: 'jpg' },
  { mime: 'image/webp', label: 'WebP', ext: 'webp' },
]

interface Source {
  file: File
  url: string
  width: number
  height: number
}

interface Result {
  url: string
  blob: Blob
  canvas: HTMLCanvasElement
  scale: Scale
}

const fits = (s: Source, scale: Scale) => s.width * s.height * scale * scale <= MAX_OUT_PIXELS

export default function UpscalePage() {
  const [src, setSrc] = useState<Source | null>(null)
  const [scale, setScale] = useState<Scale>(4)
  const [progress, setProgress] = useState<UpscaleProgress | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [split, setSplit] = useState(50)
  const [actualSize, setActualSize] = useState(false)
  const [format, setFormat] = useState<Format>('image/png')
  const engine = useRef<Upscaler | null>(null)
  const urls = useRef(new Set<string>())
  const job = useRef(0)

  useEffect(() => {
    const tracked = urls.current
    const jobRef = job
    return () => {
      jobRef.current++
      engine.current?.dispose()
      tracked.forEach((u) => URL.revokeObjectURL(u))
      tracked.clear()
    }
  }, [])

  const track = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    urls.current.add(url)
    return url
  }
  const release = (url?: string) => {
    if (!url) return
    URL.revokeObjectURL(url)
    urls.current.delete(url)
  }

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    job.current++
    engine.current?.cancel()
    release(src?.url)
    release(result?.url)
    setResult(null)
    setProgress(null)
    setError('')
    try {
      const img = await loadImage(f)
      const next = { file: f, url: track(f), width: img.naturalWidth, height: img.naturalHeight }
      setSrc(next)
      setScale(fits(next, 4) ? 4 : 2)
    } catch {
      setSrc(null)
      setError(t('Không mở được ảnh này — định dạng không hỗ trợ hoặc file hỏng.'))
    }
  }

  const run = async () => {
    if (!src || !fits(src, scale)) return
    const id = ++job.current
    release(result?.url)
    setResult(null)
    setError('')
    setProgress({ stage: 'model' })
    try {
      const img = await loadImage(src.file)
      const c = document.createElement('canvas')
      c.width = src.width
      c.height = src.height
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, c.width, c.height)
      engine.current ??= new Upscaler()
      const out = await engine.current.run(data, scale, (p) => {
        if (id === job.current) setProgress(p)
      })
      if (id !== job.current) return
      const canvas = document.createElement('canvas')
      canvas.width = out.width
      canvas.height = out.height
      const octx = canvas.getContext('2d')
      if (!octx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      octx.putImageData(out, 0, 0)
      const blob = await toBlob(canvas, 'image/png')
      if (!blob) throw new Error(t('Không xuất được ảnh.'))
      if (id !== job.current) return
      setResult({ url: track(blob), blob, canvas, scale })
      setSplit(50)
    } catch (e) {
      if (id !== job.current || e instanceof CancelledError) return
      const message = e instanceof Error ? e.message : String(e)
      setError(
        e instanceof UpscaleError && e.code === 'model'
          ? t('Không tải được mô hình AI — kiểm tra kết nối mạng rồi thử lại. ({message})', { message })
          : t('Không phóng to được ảnh này. ({message})', { message }),
      )
    } finally {
      if (id === job.current) setProgress(null)
    }
  }

  const cancel = () => {
    job.current++
    engine.current?.cancel()
    setProgress(null)
  }

  const download = async () => {
    if (!result || !src) return
    const fmt = FORMATS.find((f) => f.mime === format) ?? FORMATS[0]
    const name = `${baseName(src.file.name)}-x${result.scale}.${fmt.ext}`
    if (fmt.mime === 'image/png') return downloadBlob(result.blob, name)
    let canvas = result.canvas
    if (fmt.mime === 'image/jpeg') {
      // JPG không có nền trong suốt → lót nền trắng
      canvas = document.createElement('canvas')
      canvas.width = result.canvas.width
      canvas.height = result.canvas.height
      const ctx = canvas.getContext('2d')
      if (!ctx) return setError(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(result.canvas, 0, 0)
    }
    const blob = await toBlob(canvas, fmt.mime, 0.92)
    if (!blob || blob.type !== fmt.mime) return setError(t('Trình duyệt này không xuất được định dạng {format}.', { format: fmt.label }))
    downloadBlob(blob, name)
  }

  const busy = progress !== null
  const tooBigFor2 = !!src && !fits(src, 2)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Phóng to ảnh bằng AI')}
        description={t('Tăng độ phân giải ảnh lên 2 hoặc 4 lần, AI vẽ lại chi tiết cho nét hơn thay vì chỉ kéo giãn — hợp với ảnh cũ, ảnh nhỏ, ảnh chụp màn hình.')}
        note={t(
          'Ảnh được xử lý ngay trên máy bạn và không được tải lên đâu cả. Lần đầu dùng, trình duyệt tải mô hình AI Real-ESRGAN (khoảng {size} MB) từ chính trang này.',
          { size: MODEL_SIZE_MB },
        )}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={src ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP')}
        onFiles={(files) => void open(files)}
      />

      {error && <Alert severity="error">{error}</Alert>}

      {src && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Typography variant="body2" color="text.secondary">
              {t('Ảnh gốc {width}×{height} · {size}', { width: src.width, height: src.height, size: formatBytes(src.file.size) })}
            </Typography>

            {tooBigFor2 ? (
              <Alert severity="warning">
                {t('Ảnh này đã khá lớn — phóng to thêm sẽ vượt quá giới hạn bộ nhớ của trình duyệt (tối đa khoảng 4096×4096). Hãy cắt bớt hoặc thu nhỏ ảnh trước.')}
              </Alert>
            ) : (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Phóng to')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  value={scale}
                  disabled={busy}
                  onChange={(_, v: Scale | null) => v && setScale(v)}
                  aria-label={t('Phóng to')}
                >
                  {([2, 4] as const).map((s) => (
                    <ToggleButton key={s} value={s} disabled={!fits(src, s)} sx={{ px: 2.5 }}>
                      {t('{scale}× → {width}×{height}', { scale: s, width: src.width * s, height: src.height * s })}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {!fits(src, 4) && (
                  <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                    {t('4× không dùng được vì ảnh kết quả sẽ quá lớn cho trình duyệt.')}
                  </Typography>
                )}
              </Box>
            )}

            {busy ? (
              <Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  {progress.stage === 'model'
                    ? t('Đang tải mô hình AI (chỉ lần đầu)…')
                    : t('Đang phóng to… {percent}%', { percent: Math.round(progress.fraction * 100) })}
                </Typography>
                <LinearProgress
                  variant={progress.stage === 'work' || progress.fraction !== undefined ? 'determinate' : 'indeterminate'}
                  value={(progress.fraction ?? 0) * 100}
                />
                {progress.stage === 'work' && (
                  <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                    {progress.backend === 'webgpu'
                      ? t('Đang dùng card đồ hoạ (WebGPU) để tăng tốc.')
                      : t('Máy không hỗ trợ WebGPU nên chạy bằng CPU — ảnh lớn có thể mất vài phút.')}
                  </Typography>
                )}
                <Button color="inherit" onClick={cancel} sx={{ mt: 1 }}>
                  {t('Huỷ')}
                </Button>
              </Box>
            ) : (
              !tooBigFor2 && (
                <Box>
                  <Button variant="contained" size="large" onClick={() => void run()}>
                    {t('Phóng to ảnh')}
                  </Button>
                </Box>
              )
            )}
          </Stack>
        </Paper>
      )}

      {src && result && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }} data-testid="upscale-result">
          <Stack spacing={2}>
            <Typography sx={{ fontWeight: 600 }}>
              {t('Kết quả {width}×{height} · {size}', {
                width: result.canvas.width,
                height: result.canvas.height,
                size: formatBytes(result.blob.size),
              })}
            </Typography>

            <Box
              sx={{
                position: 'relative',
                overflow: 'auto',
                maxHeight: actualSize ? 520 : 'none',
                width: actualSize ? 'fit-content' : undefined,
                maxWidth: '100%',
                borderRadius: 1,
                ...checkerboard,
              }}
            >
              <Box sx={{ position: 'relative', width: actualSize ? result.canvas.width : '100%', lineHeight: 0 }}>
                <Box component="img" src={result.url} alt={t('Ảnh sau khi phóng to')} sx={{ display: 'block', width: '100%' }} />
                {/* Ảnh gốc kéo giãn cùng cỡ, che phần bên trái thanh trượt để so sánh */}
                <Box
                  component="img"
                  src={src.url}
                  alt={t('Ảnh gốc')}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    clipPath: `inset(0 ${100 - split}% 0 0)`,
                  }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${split}%`,
                    width: 3,
                    ml: '-1.5px',
                    bgcolor: 'common.white',
                    boxShadow: '0 0 4px rgba(0,0,0,.6)',
                    pointerEvents: 'none',
                  }}
                />
              </Box>
            </Box>

            <Box sx={{ px: 1 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="caption" color="text.secondary">
                  {t('← Ảnh gốc (kéo giãn)')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('Ảnh AI →')}
                </Typography>
              </Stack>
              <Slider value={split} onChange={(_, v) => setSplit(v as number)} aria-label={t('Thanh so sánh trước / sau')} />
            </Box>

            <FormControlLabel
              control={<Switch checked={actualSize} onChange={(e) => setActualSize(e.target.checked)} />}
              label={t('Xem cỡ thật (cuộn để xem chi tiết)')}
            />

            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={format}
                onChange={(_, v: Format | null) => v && setFormat(v)}
                aria-label={t('Định dạng tải về')}
              >
                {FORMATS.map((f) => (
                  <ToggleButton key={f.mime} value={f.mime} sx={{ px: 2 }}>
                    {f.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => void download()}>
                {t('Tải ảnh về')}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      <Typography variant="caption" color="text.secondary" component="p">
        {t('Dùng mô hình Real-ESRGAN General x4v3 (giấy phép BSD-3-Clause). AI đoán thêm chi tiết nên đôi khi chữ nhỏ hoặc khuôn mặt có thể hơi khác ảnh gốc — hãy xem kỹ trước khi dùng cho việc quan trọng.')}
      </Typography>
    </Stack>
  )
}
