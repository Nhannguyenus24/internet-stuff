import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { loadImage } from '../image-convert/convert.ts'
import { buildIco, ICO_SIZES, renderIcon } from './ico.ts'
import { baseName, checkerboard, isImageFile } from './util.ts'

interface Preview {
  size: number
  url: string
  bytes: number
}

const HTML_SNIPPET = '<link rel="icon" href="/favicon.ico" sizes="any">'

export default function IcoPage() {
  const [file, setFile] = useState<File | null>(null)
  const [source, setSource] = useState<{ width: number; height: number } | null>(null)
  const [sizes, setSizes] = useState<number[]>([16, 32, 48])
  const [previews, setPreviews] = useState<Preview[]>([])
  const [ico, setIco] = useState<Blob | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const urlsRef = useRef<string[]>([])
  const jobRef = useRef(0)

  const releaseAll = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    urlsRef.current = []
  }

  useEffect(() => {
    const job = jobRef
    const urls = urlsRef
    return () => {
      job.current++
      urls.current.forEach((u) => URL.revokeObjectURL(u))
      urls.current = []
    }
  }, [])

  const generate = async (img: HTMLImageElement, wanted: number[]) => {
    const job = ++jobRef.current
    setError('')
    setBusy(true)
    try {
      const entries = []
      for (const size of [...wanted].sort((a, b) => a - b)) entries.push(await renderIcon(img, size))
      if (job !== jobRef.current) return
      releaseAll()
      const next = entries.map((e) => {
        const url = URL.createObjectURL(new Blob([e.png], { type: 'image/png' }))
        urlsRef.current.push(url)
        return { size: e.size, url, bytes: e.png.length }
      })
      setPreviews(next)
      setIco(entries.length > 0 ? buildIco(entries) : null)
    } catch (e) {
      if (job !== jobRef.current) return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (job === jobRef.current) setBusy(false)
    }
  }

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    setError('')
    try {
      const img = await loadImage(f)
      imgRef.current = img
      setFile(f)
      setSource({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 })
      await generate(img, sizes)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const changeSizes = (next: number[]) => {
    setSizes(next)
    if (imgRef.current) void generate(imgRef.current, next)
  }

  const largest = Math.max(0, ...sizes)
  const upscaled = source !== null && source.width > 0 && Math.max(source.width, source.height) < largest
  const notSquare = source !== null && source.width > 0 && source.width !== source.height

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tạo file ICO"
        description="Biến một ảnh thành favicon .ico chứa nhiều kích thước, dùng cho website hoặc biểu tượng Windows."
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={file ? 'Chọn ảnh khác' : 'Kéo thả một ảnh vào đây'}
        subtitle="hoặc bấm để chọn — nên dùng ảnh vuông, PNG hoặc SVG nền trong suốt"
        onFiles={open}
      />
      {error && <Alert severity="error">{error}</Alert>}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Kích thước có trong file (px)
            </Typography>
            <ToggleButtonGroup
              size="small"
              color="primary"
              value={sizes}
              onChange={(_, next: number[]) => changeSizes(next)}
              aria-label="Kích thước biểu tượng"
              sx={{ flexWrap: 'wrap' }}
            >
              {ICO_SIZES.map((s) => (
                <ToggleButton key={s} value={s} sx={{ minWidth: 56 }}>
                  {s}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Favicon website thường chỉ cần 16, 32, 48. Biểu tượng ứng dụng Windows nên thêm 256.
            </Typography>
          </Box>

          {file && sizes.length === 0 && <Alert severity="warning">Chọn ít nhất một kích thước.</Alert>}
          {file && notSquare && (
            <Alert severity="info">
              Ảnh gốc không vuông ({source?.width}×{source?.height}) — ảnh được thu vừa khung, phần thừa để trong suốt.
            </Alert>
          )}
          {file && upscaled && (
            <Alert severity="warning">
              Ảnh gốc nhỏ hơn {largest}px nên các cỡ lớn sẽ bị phóng to và mờ.
            </Alert>
          )}

          {previews.length > 0 && (
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'flex-end', p: 2, borderRadius: 1, ...checkerboard }}
            >
              {previews.map((p) => (
                <Stack key={p.size} spacing={0.5} sx={{ alignItems: 'center' }}>
                  <img
                    src={p.url}
                    alt={`Biểu tượng ${p.size}px`}
                    width={Math.min(p.size, 128)}
                    height={Math.min(p.size, 128)}
                    style={{ display: 'block' }}
                  />
                  <Typography variant="caption" sx={{ color: '#333', fontVariantNumeric: 'tabular-nums' }}>
                    {p.size}px · {formatBytes(p.bytes)}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          )}

          {file && ico && (
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<DownloadIcon />}
                disabled={busy}
                onClick={() => downloadBlob(ico, `${baseName(file.name) === 'anh' ? 'favicon' : baseName(file.name)}.ico`)}
              >
                Tải file .ico ({formatBytes(ico.size)})
              </Button>
              <CopyButton text={HTML_SNIPPET} label="Chép thẻ HTML" size="medium" />
            </Stack>
          )}
        </Stack>
      </Paper>
    </Stack>
  )
}
