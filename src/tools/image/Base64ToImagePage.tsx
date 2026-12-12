import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { convertImage, detectFormats, loadImage, type OutputFormat } from '../image-convert/convert.ts'
import { buildIco, renderIcon } from './ico.ts'
import { checkerboard } from './util.ts'
import { decodeBase64Input, sniffImage, type ImageType } from './sniff.ts'

const SAMPLE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAhklEQVR42u3XuxHAIAwDUDbIEpkvZdbLYCmUBbjDXyxyFKr9GozcjvtqlWkrAjBIGgDKhAHgjAuAoJgACI4KgKSIAEiOH/A+ZzcRAPNwK0IFGA1XILqAkOFahAigHS5EbMAGLASY9QzLFxHFKi7/jCi+4/JCQlHJKEopRS2nOExoTrN/Xscfg7vBJ5V7oEUAAAAASUVORK5CYII='

/** Kích thước đóng gói khi xuất ICO */
const ICO_EXPORT_SIZES = [16, 32, 48, 256]

type Decoded =
  | { state: 'empty' }
  | { state: 'error'; message: string }
  | { state: 'ok'; blob: Blob; type: ImageType }

function decode(input: string): Decoded {
  if (input.trim() === '') return { state: 'empty' }
  try {
    const bytes = decodeBase64Input(input)
    const type = sniffImage(bytes)
    if (!type) {
      return {
        state: 'error',
        message: t(
          'Giải mã được {size} dữ liệu nhưng đó không phải ảnh (không khớp PNG, JPG, GIF, WebP, AVIF, BMP, ICO, TIFF hay SVG).',
          { size: formatBytes(bytes.length) },
        ),
      }
    }
    return { state: 'ok', blob: new Blob([bytes], { type: type.mime }), type }
  } catch (e) {
    return { state: 'error', message: e instanceof Error ? e.message : String(e) }
  }
}

export default function Base64ToImagePage() {
  const [input, setInput] = useState('')
  const [decoded, setDecoded] = useState<Decoded>({ state: 'empty' })
  const [formats, setFormats] = useState<OutputFormat[]>([])
  const [target, setTarget] = useState('original')
  const [quality, setQuality] = useState(90)
  const [name, setName] = useState('anh')
  const [preview, setPreview] = useState<{ url: string; width?: number; height?: number; failed?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const urlRef = useRef('')

  useEffect(() => {
    let alive = true
    detectFormats().then((f) => alive && setFormats(f))
    const url = urlRef
    return () => {
      alive = false
      URL.revokeObjectURL(url.current)
    }
  }, [])

  const changeInput = (value: string) => {
    const next = decode(value)
    URL.revokeObjectURL(urlRef.current)
    urlRef.current = next.state === 'ok' ? URL.createObjectURL(next.blob) : ''
    setInput(value)
    setDecoded(next)
    setPreview(next.state === 'ok' ? { url: urlRef.current } : null)
    setError('')
  }

  const canConvert = Boolean(preview && preview.width && !preview.failed)
  const effectiveTarget = canConvert ? target : 'original'
  const format = formats.find((f) => f.id === effectiveTarget)
  const safeName = name.trim().replace(/[\\/:*?"<>|]+/g, '-') || 'anh'

  const download = async () => {
    if (decoded.state !== 'ok') return
    setError('')
    setBusy(true)
    try {
      if (effectiveTarget === 'original') {
        downloadBlob(decoded.blob, `${safeName}.${decoded.type.ext}`)
      } else if (effectiveTarget === 'ico') {
        const img = await loadImage(decoded.blob)
        const entries = []
        for (const size of ICO_EXPORT_SIZES) entries.push(await renderIcon(img, size))
        downloadBlob(buildIco(entries), `${safeName}.ico`)
      } else if (format) {
        const r = await convertImage(decoded.blob, { format, quality, maxSide: 0, background: '#ffffff' })
        downloadBlob(r.blob, `${safeName}.${format.ext}`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Base64 sang ảnh')}
        description={t('Dán chuỗi Base64 hoặc data URI để xem ảnh và tải về ở định dạng bạn muốn.')}
      />

      <CodeField
        label={t('Base64 hoặc data URI')}
        value={input}
        onChange={changeInput}
        placeholder={t('iVBORw0KGgo… hoặc data:image/png;base64,iVBORw0KGgo…')}
        minRows={6}
        maxRows={12}
        error={decoded.state === 'error'}
        helperText={decoded.state === 'error' ? decoded.message : undefined}
        actions={
          <>
            <Button size="small" onClick={() => changeInput(SAMPLE)}>
              {t('Dán mẫu')}
            </Button>
            <Button size="small" disabled={!input} onClick={() => changeInput('')}>
              {t('Xoá')}
            </Button>
          </>
        }
      />

      {decoded.state === 'ok' && preview && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
              <Box
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  width: { xs: '100%', sm: 240 },
                  minHeight: 160,
                  borderRadius: 1,
                  overflow: 'hidden',
                  ...checkerboard,
                }}
              >
                {preview.failed ? (
                  <Typography variant="body2" sx={{ color: '#555', p: 2, textAlign: 'center' }}>
                    {t('Không xem trước được')}
                  </Typography>
                ) : (
                  <img
                    key={preview.url}
                    src={preview.url}
                    alt={t('Ảnh giải mã từ Base64')}
                    style={{ display: 'block', maxWidth: '100%', maxHeight: 280 }}
                    onLoad={(e) => {
                      const { naturalWidth, naturalHeight } = e.currentTarget
                      setPreview((p) => (p ? { ...p, width: naturalWidth || 1, height: naturalHeight || 1 } : p))
                    }}
                    onError={() => setPreview((p) => (p ? { ...p, failed: true } : p))}
                  />
                )}
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 600 }}>{t('Ảnh {format}', { format: decoded.type.label })}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {preview.width ? `${preview.width}×${preview.height} px · ` : ''}
                  {formatBytes(decoded.blob.size)}
                </Typography>
              </Box>
            </Stack>

            {preview.failed && (
              <Alert severity="warning">
                {t(
                  'Trình duyệt này không hiển thị được ảnh {format} (hoặc dữ liệu bị hỏng), nên chỉ tải được file gốc, không đổi sang định dạng khác được.',
                  { format: decoded.type.label },
                )}
              </Alert>
            )}

            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Tải về dưới dạng')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={effectiveTarget}
                disabled={busy}
                onChange={(_, next: string | null) => next && setTarget(next)}
                aria-label={t('Định dạng tải về')}
                sx={{ flexWrap: 'wrap' }}
              >
                <ToggleButton value="original">{t('Gốc ({format})', { format: decoded.type.label })}</ToggleButton>
                {canConvert &&
                  formats.map((f) => (
                    <ToggleButton key={f.id} value={f.id}>
                      {f.label}
                    </ToggleButton>
                  ))}
                {canConvert && <ToggleButton value="ico">ICO</ToggleButton>}
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {effectiveTarget === 'original' && t('Giữ nguyên từng byte đã giải mã, không nén lại.')}
                {effectiveTarget === 'ico' && t('File .ico gồm các cỡ {sizes} px.', { sizes: ICO_EXPORT_SIZES.join(', ') })}
                {format && !format.alpha && t('JPG không có nền trong suốt — vùng trong suốt sẽ thành nền trắng.')}
              </Typography>
            </Box>

            {format?.lossy && (
              <Box>
                <Typography variant="body2" id="b64-quality-label">
                  {tRich('Chất lượng: <b>{quality}%</b>', { b: (c) => <b>{c}</b>, quality })}
                </Typography>
                <Slider
                  aria-labelledby="b64-quality-label"
                  value={quality}
                  min={10}
                  max={100}
                  disabled={busy}
                  onChange={(_, v) => setQuality(v as number)}
                />
              </Box>
            )}

            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <TextField
                label={t('Tên file')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                sx={{ width: 200 }}
              />
              <Button variant="contained" size="large" startIcon={<DownloadIcon />} disabled={busy} onClick={download}>
                {t('Tải về')}
              </Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
