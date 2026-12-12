import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FlipIcon from '@mui/icons-material/Flip'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import Rotate90DegreesCcwIcon from '@mui/icons-material/Rotate90DegreesCcw'
import Rotate90DegreesCwIcon from '@mui/icons-material/Rotate90DegreesCw'
import SyncIcon from '@mui/icons-material/Sync'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { loadImage, toBlob } from '../image-convert/convert.ts'
import { baseName, checkerboard, isImageFile } from './util.ts'
import { downloadZip } from './zip.ts'

/** Ảnh được lật trước (theo trục của ảnh gốc) rồi xoay theo chiều kim đồng hồ. */
interface Transform {
  angle: 0 | 90 | 180 | 270
  flipH: boolean
  flipV: boolean
}

const IDENTITY: Transform = { angle: 0, flipH: false, flipV: false }

interface Result {
  url: string
  name: string
  blob: Blob
  width: number
  height: number
}

interface Item {
  id: number
  file: File
  preview: string
  status: 'idle' | 'working' | 'done' | 'error'
  result?: Result
  error?: string
}

let nextId = 1

const cssTransform = (tf: Transform) =>
  `rotate(${tf.angle}deg) scale(${tf.flipH ? -1 : 1}, ${tf.flipV ? -1 : 1})`

/** JPG/PNG/WebP giữ nguyên định dạng; loại khác (GIF, BMP, SVG…) xuất PNG. */
function outputFormat(file: File): { mime: string; ext: string } {
  if (file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)) return { mime: 'image/jpeg', ext: 'jpg' }
  if (file.type === 'image/webp' || /\.webp$/i.test(file.name)) return { mime: 'image/webp', ext: 'webp' }
  return { mime: 'image/png', ext: 'png' }
}

async function transformImage(file: File, tf: Transform): Promise<Omit<Result, 'url' | 'name'>> {
  const img = await loadImage(file)
  const w = img.naturalWidth || 1024
  const h = img.naturalHeight || 1024
  const sideways = tf.angle === 90 || tf.angle === 270
  const canvas = document.createElement('canvas')
  canvas.width = sideways ? h : w
  canvas.height = sideways ? w : h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
  const fmt = outputFormat(file)
  if (fmt.mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((tf.angle * Math.PI) / 180)
  ctx.scale(tf.flipH ? -1 : 1, tf.flipV ? -1 : 1)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  const blob = await toBlob(canvas, fmt.mime, fmt.mime === 'image/png' ? undefined : 0.92)
  const width = canvas.width
  const height = canvas.height
  canvas.width = canvas.height = 0
  if (!blob) throw new Error(t('Không xuất được ảnh — ảnh có thể quá lớn.'))
  return { blob, width, height }
}

export default function RotateFlipPage() {
  const [tf, setTf] = useState<Transform>(IDENTITY)
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const urlsRef = useRef(new Set<string>())
  const cancelRef = useRef(false)

  useEffect(() => {
    const urls = urlsRef.current
    return () => {
      cancelRef.current = true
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
  const patch = (id: number, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))

  /** Thiết lập đổi → kết quả cũ không còn đúng */
  const invalidate = () => {
    items.forEach((it) => release(it.result?.url))
    setItems((list) => list.map(({ id, file, preview }) => ({ id, file, preview, status: 'idle' })))
  }

  const rotate = (delta: number) => {
    setTf((s) => ({ ...s, angle: (((s.angle + delta) % 360) + 360) % 360 as Transform['angle'] }))
    invalidate()
  }
  /** Lật theo chiều người dùng đang nhìn thấy: khi ảnh đang nằm ngang (90°/270°) thì trục lật của ảnh gốc đổi chỗ. */
  const flip = (visual: 'h' | 'v') => {
    setTf((s) => {
      const sideways = s.angle === 90 || s.angle === 270
      const axis = (visual === 'h') !== sideways ? 'flipH' : 'flipV'
      return { ...s, [axis]: !s[axis] }
    })
    invalidate()
  }

  const addFiles = (files: File[]) => {
    const images = files.filter(isImageFile)
    if (images.length === 0) return
    setItems((list) => [
      ...list,
      ...images.map((file): Item => ({ id: nextId++, file, preview: track(file), status: 'idle' })),
    ])
  }
  const remove = (it: Item) => {
    release(it.preview)
    release(it.result?.url)
    setItems((list) => list.filter((x) => x.id !== it.id))
  }
  const clearAll = () => {
    items.forEach((it) => {
      release(it.preview)
      release(it.result?.url)
    })
    setItems([])
  }

  const start = async () => {
    const queue = items.filter((it) => it.status !== 'done')
    cancelRef.current = false
    setRunning(true)
    try {
      for (const it of queue) {
        if (cancelRef.current) return
        patch(it.id, { status: 'working' })
        try {
          const r = await transformImage(it.file, tf)
          patch(it.id, {
            status: 'done',
            result: { ...r, url: track(r.blob), name: `${baseName(it.file.name)}-xoay.${outputFormat(it.file).ext}` },
          })
        } catch (e) {
          patch(it.id, { status: 'error', error: e instanceof Error ? e.message : String(e) })
        }
      }
    } finally {
      setRunning(false)
    }
  }

  const changed = tf.angle !== 0 || tf.flipH || tf.flipV
  const pending = items.filter((it) => it.status !== 'done').length
  const done = items.filter((it): it is Item & { result: Result } => !!it.result)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Xoay / lật ảnh')}
        description={t('Xoay ảnh 90°, 180° hoặc lật ngang, lật dọc (soi gương) — áp dụng cho nhiều ảnh cùng lúc.')}
      />

      <FileDropzone
        accept="image/*"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP, GIF, BMP…')}
        onFiles={addFiles}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<Rotate90DegreesCcwIcon />} disabled={running} onClick={() => rotate(-90)}>
              {t('Trái 90°')}
            </Button>
            <Button variant="outlined" startIcon={<Rotate90DegreesCwIcon />} disabled={running} onClick={() => rotate(90)}>
              {t('Phải 90°')}
            </Button>
            <Button variant="outlined" startIcon={<SyncIcon />} disabled={running} onClick={() => rotate(180)}>
              180°
            </Button>
            <Button variant="outlined" startIcon={<FlipIcon />} disabled={running} onClick={() => flip('h')}>
              {t('Lật ngang')}
            </Button>
            <Button
              variant="outlined"
              startIcon={<FlipIcon sx={{ transform: 'rotate(90deg)' }} />}
              disabled={running}
              onClick={() => flip('v')}
            >
              {t('Lật dọc')}
            </Button>
            <Button
              color="inherit"
              disabled={running || !changed}
              onClick={() => {
                setTf(IDENTITY)
                invalidate()
              }}
            >
              {t('Đặt lại')}
            </Button>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {changed
              ? [
                  tf.angle ? t('Xoay {angle}°', { angle: tf.angle }) : '',
                  tf.flipH ? t('lật ngang') : '',
                  tf.flipV ? t('lật dọc') : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : t('Chưa xoay hay lật — bấm một nút ở trên.')}
          </Typography>
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(200px, 100%), 1fr))' }}>
          {items.map((it) => (
            <Card key={it.id} item={it} tf={tf} disabled={running} onRemove={() => remove(it)} />
          ))}
        </Box>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {running ? (
            <Button variant="outlined" color="inherit" onClick={() => (cancelRef.current = true)}>
              {t('Huỷ')}
            </Button>
          ) : (
            <>
              {pending > 0 && (
                <Button variant="contained" size="large" disabled={!changed} onClick={start}>
                  {pending > 1 ? t('Lưu {count} ảnh', { count: pending }) : t('Lưu ảnh')}
                </Button>
              )}
              {done.length > 1 && (
                <Button
                  variant="contained"
                  startIcon={<FolderZipIcon />}
                  onClick={() => downloadZip(done.map((it) => it.result), 'anh-xoay.zip')}
                >
                  {t('Tải tất cả (.zip)')}
                </Button>
              )}
              <Button color="inherit" onClick={clearAll}>
                {t('Xoá hết')}
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}

function Card({ item, tf, disabled, onRemove }: { item: Item; tf: Transform; disabled: boolean; onRemove: () => void }) {
  const { file, preview, status, result, error } = item
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Box sx={{ ...checkerboard, aspectRatio: '1', borderRadius: 1, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
        <Box
          component="img"
          src={result?.url ?? preview}
          alt=""
          sx={{
            // Khung vuông nên ảnh xoay 90° vẫn nằm gọn trong khung
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            transform: result ? 'none' : cssTransform(tf),
            transition: 'transform .2s',
          }}
        />
      </Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {result ? `${result.width}×${result.height} · ${formatBytes(result.blob.size)}` : formatBytes(file.size)}
          </Typography>
        </Box>
        {status === 'working' && <CircularProgress size={20} />}
        {result && (
          <Tooltip title={t('Tải về')}>
            <IconButton component="a" href={result.url} download={result.name} color="primary" size="small" aria-label={t('Tải về')}>
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={t('Bỏ ảnh này')}>
          <span>
            <IconButton size="small" disabled={disabled} onClick={onRemove} aria-label={t('Bỏ {name}', { name: file.name })}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {status === 'error' && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
    </Paper>
  )
}
