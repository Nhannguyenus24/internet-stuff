import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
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
import { baseName, checkerboard, isImageFile } from './util.ts'

type Model = 'isnet_quint8' | 'isnet_fp16'

interface Progress {
  label: string
  /** 0–100; undefined = chưa biết */
  value?: number
}

export default function RemoveBgPage() {
  const [file, setFile] = useState<File | null>(null)
  const [srcUrl, setSrcUrl] = useState('')
  const [cutout, setCutout] = useState<{ blob: Blob; url: string } | null>(null)
  const [model, setModel] = useState<Model>('isnet_fp16')
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState('')
  const [useBg, setUseBg] = useState(false)
  const [bg, setBg] = useState('#ffffff')
  const urlsRef = useRef(new Set<string>())
  const jobRef = useRef(0)

  useEffect(() => {
    const urls = urlsRef.current
    const job = jobRef
    return () => {
      job.current++ // bỏ qua kết quả của lần chạy còn dang dở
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

  const open = (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    jobRef.current++
    release(srcUrl)
    release(cutout?.url)
    setCutout(null)
    setError('')
    setProgress(null)
    setFile(f)
    setSrcUrl(track(f))
  }

  const run = async () => {
    if (!file) return
    const job = ++jobRef.current
    setError('')
    release(cutout?.url)
    setCutout(null)
    setProgress({ label: t('Đang chuẩn bị…') })
    try {
      const { removeBackground } = await import('@imgly/background-removal')
      const blob = await removeBackground(file, {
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
      setCutout({ blob, url: track(blob) })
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

  const download = async () => {
    if (!cutout || !file) return
    const name = `${baseName(file.name)}-xoa-nen.png`
    if (!useBg) return downloadBlob(cutout.blob, name)
    try {
      const img = await loadImage(cutout.blob)
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0)
      const blob = await toBlob(canvas, 'image/png')
      if (!blob) throw new Error(t('Không xuất được ảnh.'))
      downloadBlob(blob, name)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const busy = progress !== null
  const frame = {
    display: 'grid',
    placeItems: 'center',
    minHeight: 200,
    borderRadius: 1,
    overflow: 'hidden',
  } as const
  const imgSx = { display: 'block', maxWidth: '100%', maxHeight: 420 } as const

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Xoá nền ảnh')}
        description={t('Tách người, đồ vật, con vật khỏi nền bằng mô hình AI chạy ngay trong trình duyệt.')}
        privacy="online"
        note={t(
          'Ảnh của bạn được xử lý trên máy và không được gửi đi đâu. Lần đầu dùng, trình duyệt tải mô hình AI (khoảng 40–80 MB) từ máy chủ của IMG.LY (staticimgly.com).',
        )}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={file ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP')}
        onFiles={open}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Mô hình')}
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
            </Box>

            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
                  {t('Ảnh gốc · {size}', { size: formatBytes(file.size) })}
                </Typography>
                <Box sx={{ ...frame, bgcolor: 'action.hover' }}>
                  <Box component="img" src={srcUrl} alt={t('Ảnh gốc')} sx={imgSx} />
                </Box>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
                  {cutout ? t('Đã xoá nền · {size}', { size: formatBytes(cutout.blob.size) }) : t('Đã xoá nền')}
                </Typography>
                <Box sx={{ ...frame, ...(useBg && cutout ? { bgcolor: bg } : checkerboard) }}>
                  {cutout ? (
                    <Box component="img" src={cutout.url} alt={t('Ảnh đã xoá nền')} sx={imgSx} />
                  ) : (
                    <Typography variant="body2" sx={{ color: '#555', p: 2, textAlign: 'center' }}>
                      {busy ? t('Đang xử lý…') : t('Bấm “Xoá nền” để bắt đầu')}
                    </Typography>
                  )}
                </Box>
              </Box>
            </Box>

            {progress && (
              <Box>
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
            {error && <Alert severity="error">{error}</Alert>}

            {cutout && (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <FormControlLabel
                  control={<Switch checked={useBg} onChange={(e) => setUseBg(e.target.checked)} />}
                  label={t('Thay bằng nền màu')}
                />
                {useBg && (
                  <Box
                    component="input"
                    type="color"
                    value={bg}
                    onChange={(e) => setBg(e.target.value)}
                    aria-label={t('Màu nền mới')}
                    sx={{ width: 40, height: 32, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer' }}
                  />
                )}
              </Stack>
            )}

            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button variant={cutout ? 'outlined' : 'contained'} size="large" disabled={busy} onClick={run}>
                {cutout ? t('Xoá nền lại') : t('Xoá nền')}
              </Button>
              {cutout && (
                <Button variant="contained" size="large" startIcon={<DownloadIcon />} onClick={download}>
                  {t('Tải PNG')}
                </Button>
              )}
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
