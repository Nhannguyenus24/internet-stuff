import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import LocationOnIcon from '@mui/icons-material/LocationOn'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { toBlob } from '../image-convert/convert.ts'
import { baseName, isImageFile } from '../image/util.ts'
import { downloadZip } from '../image/zip.ts'
import { analyze, strip, type FieldGroup, type MetaField, type MetaReport } from './metadata.ts'

type OrientMode = 'keep' | 'bake' | 'drop'

interface Result {
  blob: Blob
  url: string
  name: string
  /** Kiểm tra lại file đã làm sạch: còn khối siêu dữ liệu nào không */
  leftover: number
  reencoded: boolean
}

interface Item {
  id: number
  file: File
  preview: string
  report?: MetaReport
  thumbUrl?: string
  error?: string
  result?: Result
  working?: boolean
}

let nextId = 1

const LABELS: Record<string, string> = {
  Make: t('Hãng máy'),
  Model: t('Dòng máy'),
  LensMake: t('Hãng ống kính'),
  LensModel: t('Ống kính'),
  BodySerialNumber: t('Số sê-ri thân máy'),
  LensSerialNumber: t('Số sê-ri ống kính'),
  ExposureTime: t('Tốc độ màn trập'),
  FNumber: t('Khẩu độ'),
  ISO: 'ISO',
  FocalLength: t('Tiêu cự'),
  FocalLengthIn35mmFilm: t('Tiêu cự quy đổi 35mm'),
  Flash: t('Đèn flash'),
  MakerNote: t('Dữ liệu riêng của hãng'),
  DateTime: t('Ngày sửa'),
  ModifyDate: t('Ngày sửa'),
  DateTimeOriginal: t('Ngày chụp'),
  DateTimeDigitized: t('Ngày số hoá'),
  CreateDate: t('Ngày tạo'),
  OffsetTimeOriginal: t('Múi giờ'),
  GPSPosition: t('Toạ độ'),
  GPSAltitude: t('Độ cao'),
  GPSImgDirection: t('Hướng chụp'),
  GPSDateTime: t('Giờ GPS'),
  GPSSpeed: t('Tốc độ di chuyển'),
  City: t('Thành phố'),
  Country: t('Quốc gia'),
  Location: t('Địa điểm'),
  Software: t('Phần mềm'),
  HostComputer: t('Thiết bị'),
  Artist: t('Tác giả'),
  Copyright: t('Bản quyền'),
  CameraOwnerName: t('Chủ máy'),
  ImageDescription: t('Mô tả'),
  UserComment: t('Ghi chú'),
  Comment: t('Ghi chú'),
  Title: t('Tiêu đề'),
  ImageUniqueID: t('Mã ảnh'),
  Orientation: t('Hướng xoay'),
  PixelXDimension: t('Chiều rộng'),
  PixelYDimension: t('Chiều cao'),
}

const GROUPS: { id: FieldGroup; label: string }[] = [
  { id: 'gps', label: t('Vị trí') },
  { id: 'camera', label: t('Máy ảnh') },
  { id: 'time', label: t('Thời gian') },
  { id: 'software', label: t('Phần mềm') },
  { id: 'author', label: t('Tác giả') },
  { id: 'other', label: t('Khác') },
]

const ORIENTATION: Record<number, string> = {
  1: t('Bình thường'),
  2: t('Lật ngang'),
  3: t('Xoay 180°'),
  4: t('Lật dọc'),
  5: t('Xoay 90° và lật'),
  6: t('Xoay 90° theo chiều kim đồng hồ'),
  7: t('Xoay 90° và lật'),
  8: t('Xoay 90° ngược chiều kim đồng hồ'),
}

function displayValue(f: MetaField): string {
  if (f.key === 'Flash') return f.value === 'fired' ? t('Có bật') : t('Không bật')
  if (f.key === 'Orientation') return `${f.value} — ${ORIENTATION[Number(f.value)] ?? ''}`
  return f.value
}

const labelOf = (f: MetaField) => LABELS[f.key] ?? f.key.replace(/^PNG:/, '')

const outName = (file: File, mime: string) => {
  const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'bin'
  return `${baseName(file.name)}-sach.${ext}`
}

/** Vẽ lại ảnh lên canvas: điểm ảnh được xoay đúng chiều, mọi siêu dữ liệu biến mất (mã hoá lại). */
async function reencode(file: File, mime: string): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error(t('Trình duyệt không đọc được ảnh này (định dạng không hỗ trợ hoặc file hỏng).'))
  })
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width
  canvas.height = bmp.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  const blob = await toBlob(canvas, mime, mime === 'image/png' ? undefined : 0.95)
  canvas.width = canvas.height = 0
  if (!blob) throw new Error(t('Không xuất được ảnh — ảnh có thể quá lớn.'))
  return blob
}

export default function ExifPage() {
  const [items, setItems] = useState<Item[]>([])
  const [keepIcc, setKeepIcc] = useState(true)
  const [orient, setOrient] = useState<OrientMode>('keep')
  const [running, setRunning] = useState(false)
  const urlsRef = useRef(new Set<string>())

  useEffect(() => {
    const urls = urlsRef.current
    return () => {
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

  const addFiles = async (files: File[]) => {
    const images = files.filter(isImageFile)
    if (images.length === 0) return
    const added = images.map((file): Item => ({ id: nextId++, file, preview: track(file) }))
    setItems((list) => [...list, ...added])
    for (const it of added) {
      try {
        const report = analyze(new Uint8Array(await it.file.arrayBuffer()))
        const thumbUrl = report.thumbnail
          ? track(new Blob([report.thumbnail as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }))
          : undefined
        patch(it.id, { report, thumbUrl })
      } catch {
        patch(it.id, { error: t('File ảnh bị hỏng hoặc không đúng định dạng — không đọc được siêu dữ liệu.') })
      }
    }
  }

  const releaseItem = (it: Item) => {
    release(it.preview)
    release(it.thumbUrl)
    release(it.result?.url)
  }
  const remove = (it: Item) => {
    releaseItem(it)
    setItems((list) => list.filter((x) => x.id !== it.id))
  }
  const clearAll = () => {
    items.forEach(releaseItem)
    setItems([])
  }
  /** Thiết lập đổi → kết quả cũ không còn đúng */
  const invalidate = () => {
    items.forEach((it) => release(it.result?.url))
    setItems((list) => list.map((it) => ({ ...it, result: undefined })))
  }

  const cleanOne = async (it: Item): Promise<Result> => {
    const report = it.report
    const bytes = new Uint8Array(await it.file.arrayBuffer())
    let blob: Blob
    let reencoded = false
    const rotated = report?.kind === 'jpeg' && (report.orientation ?? 1) > 1
    if (!report || report.kind === 'other') {
      // GIF, BMP, AVIF, HEIC…: không sửa trực tiếp được → vẽ lại thành PNG
      blob = await reencode(it.file, 'image/png')
      reencoded = true
    } else if (rotated && orient === 'bake') {
      blob = await reencode(it.file, 'image/jpeg')
      reencoded = true
    } else {
      const out = strip(bytes, { keepIcc, orientation: rotated && orient === 'keep' ? report.orientation : undefined })
      blob = new Blob([out as Uint8Array<ArrayBuffer>], { type: it.file.type || `image/${report.kind}` })
    }
    const check = analyze(new Uint8Array(await blob.arrayBuffer()))
    const leftover = check.blocks.filter((b) => !(b.name === 'EXIF' && rotated && orient === 'keep')).length
    return { blob, url: track(blob), name: outName(it.file, blob.type || it.file.type), leftover, reencoded }
  }

  const start = async () => {
    setRunning(true)
    try {
      for (const it of items) {
        if (it.result || it.error) continue
        patch(it.id, { working: true })
        try {
          patch(it.id, { result: await cleanOne(it), working: false })
        } catch (e) {
          patch(it.id, { working: false, error: e instanceof Error ? e.message : String(e) })
        }
      }
    } finally {
      setRunning(false)
    }
  }

  const done = items.filter((it): it is Item & { result: Result } => !!it.result)
  const pending = items.filter((it) => !it.result && !it.error).length
  const withGps = items.filter((it) => it.report?.gps).length
  const anyRotated = items.some((it) => it.report?.kind === 'jpeg' && (it.report.orientation ?? 1) > 1)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Xoá EXIF & vị trí ảnh')}
        description={t(
          'Xem ảnh của bạn đang mang theo những gì — máy chụp, ngày giờ, toạ độ GPS, phần mềm — rồi xoá sạch trước khi đăng hay gửi đi. JPG, PNG, WebP được làm sạch mà không nén lại, chất lượng giữ nguyên.',
        )}
      />

      <FileDropzone
        accept="image/*"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — JPG, PNG, WebP, GIF, BMP…')}
        onFiles={addFiles}
      />

      {withGps > 0 && (
        <Alert severity="warning" icon={<LocationOnIcon />}>
          {t('{count} ảnh có toạ độ GPS — ai có file đều biết nơi chụp (thường là nhà bạn).', { count: withGps })}
        </Alert>
      )}

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <MetaCard key={it.id} item={it} disabled={running} onRemove={() => remove(it)} />
          ))}
        </Stack>
      )}

      {items.length > 0 && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  checked={keepIcc}
                  disabled={running}
                  onChange={(e) => {
                    setKeepIcc(e.target.checked)
                    invalidate()
                  }}
                />
              }
              label={t('Giữ hồ sơ màu (ICC) — không chứa thông tin cá nhân, bỏ đi ảnh có thể lệch màu')}
            />
            {anyRotated && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Ảnh chụp xoay (điện thoại cầm dọc) chỉ hiện đúng chiều nhờ thẻ hướng xoay trong EXIF')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={orient}
                  disabled={running}
                  onChange={(_, v: OrientMode | null) => {
                    if (!v) return
                    setOrient(v)
                    invalidate()
                  }}
                  aria-label={t('Hướng xoay')}
                  sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' } }}
                >
                  <ToggleButton value="keep">{t('Giữ thẻ hướng xoay')}</ToggleButton>
                  <ToggleButton value="bake">{t('Xoay hẳn điểm ảnh')}</ToggleButton>
                  <ToggleButton value="drop">{t('Bỏ luôn')}</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {orient === 'keep' &&
                    t('Giữ lại đúng một thẻ Orientation (không lộ gì) — ảnh không bị nén lại.')}
                  {orient === 'bake' && t('Vẽ lại ảnh đã xoay đúng chiều — không còn EXIF nào, nhưng JPG bị nén lại (chất lượng 95%).')}
                  {orient === 'drop' && t('Xoá cả thẻ hướng xoay — ảnh có thể hiện bị nằm ngang.')}
                </Typography>
              </Box>
            )}
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {pending > 0 && (
                <Button variant="contained" size="large" disabled={running} onClick={start}>
                  {pending > 1 ? t('Xoá siêu dữ liệu {count} ảnh', { count: pending }) : t('Xoá siêu dữ liệu')}
                </Button>
              )}
              {done.length > 1 && (
                <Button
                  variant="contained"
                  startIcon={<FolderZipIcon />}
                  disabled={running}
                  onClick={() => downloadZip(done.map((it) => it.result), 'anh-khong-exif.zip')}
                >
                  {t('Tải tất cả (.zip)')}
                </Button>
              )}
              <Button color="inherit" disabled={running} onClick={clearAll}>
                {t('Xoá hết')}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}

function MetaCard({ item, disabled, onRemove }: { item: Item; disabled: boolean; onRemove: () => void }) {
  const { file, preview, report, thumbUrl, error, result, working } = item
  const [open, setOpen] = useState(false)
  const gps = report?.gps
  const camera = [report?.fields.find((f) => f.key === 'Make')?.value, report?.fields.find((f) => f.key === 'Model')?.value]
    .filter(Boolean)
    .join(' ')
  const taken = report?.fields.find((f) => f.key === 'DateTimeOriginal' || f.key === 'CreateDate')?.value
  const metaBytes = report?.blocks.reduce((n, b) => n + b.size, 0) ?? 0
  const clean = report && report.blocks.length === 0 && report.kind !== 'other'

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          component="img"
          src={result?.url ?? preview}
          alt=""
          sx={{ width: 56, height: 56, flexShrink: 0, objectFit: 'cover', borderRadius: 1, bgcolor: 'action.hover' }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={result?.name ?? file.name} sx={{ fontWeight: 500 }}>
            {result?.name ?? file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && (
              <>
                {' → '}
                <b>{formatBytes(result.blob.size)}</b>
              </>
            )}
            {!result && metaBytes > 0 && ` · ${t('siêu dữ liệu {size}', { size: formatBytes(metaBytes) })}`}
          </Typography>
        </Box>
        {result && (
          <Button
            component="a"
            href={result.url}
            download={result.name}
            variant="contained"
            size="small"
            startIcon={<DownloadIcon />}
            sx={{ flexShrink: 0 }}
          >
            {t('Tải về')}
          </Button>
        )}
        <Tooltip title={t('Bỏ ảnh này')}>
          <span>
            <IconButton size="small" disabled={disabled || working} onClick={onRemove} aria-label={t('Bỏ {name}', { name: file.name })}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      {report && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          {gps && <Chip size="small" color="error" icon={<LocationOnIcon />} label={t('Có vị trí GPS')} />}
          {camera && <Chip size="small" variant="outlined" label={camera} />}
          {taken && <Chip size="small" variant="outlined" label={taken} />}
          {report.thumbnail && <Chip size="small" color="warning" variant="outlined" label={t('Có ảnh thu nhỏ nhúng')} />}
          {report.blocks.map((b) => (
            <Chip key={b.name} size="small" variant="outlined" label={`${b.name} · ${formatBytes(b.size)}`} />
          ))}
          {clean && !result && <Chip size="small" color="success" label={t('Không có siêu dữ liệu')} />}
          {report.kind === 'other' && !result && (
            <Chip size="small" variant="outlined" label={t('Định dạng này sẽ được lưu lại thành PNG')} />
          )}
          {report.fields.length > 0 && (
            <Button
              size="small"
              onClick={() => setOpen((o) => !o)}
              endIcon={<ExpandMoreIcon sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />}
            >
              {open ? t('Ẩn chi tiết') : t('Xem {count} thông tin', { count: report.fields.length })}
            </Button>
          )}
        </Stack>
      )}

      {report && (
        <Collapse in={open} unmountOnExit>
          <Stack spacing={2} sx={{ mt: 2 }}>
            {gps && (
              <Alert severity="error" icon={<LocationOnIcon />}>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {gps.lat.toFixed(6)}, {gps.lon.toFixed(6)}
                </Typography>
                <Stack direction="row" spacing={2} sx={{ mt: 0.5 }}>
                  <Link
                    href={`https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lon}#map=17/${gps.lat}/${gps.lon}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    OpenStreetMap
                  </Link>
                  <Link href={`https://www.google.com/maps?q=${gps.lat},${gps.lon}`} target="_blank" rel="noopener noreferrer">
                    Google Maps
                  </Link>
                </Stack>
              </Alert>
            )}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: thumbUrl ? '1fr 180px' : '1fr' } }}>
              <Box sx={{ minWidth: 0 }}>
                {GROUPS.map((g) => {
                  const fields = report.fields.filter((f) => f.group === g.id)
                  if (fields.length === 0) return null
                  return (
                    <Box key={g.id} sx={{ mb: 1.5 }}>
                      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                        {g.label}
                      </Typography>
                      <Box
                        component="dl"
                        sx={{
                          m: 0,
                          display: 'grid',
                          gridTemplateColumns: 'minmax(120px, max-content) 1fr',
                          columnGap: 2,
                          rowGap: 0.5,
                          fontSize: '0.875rem',
                        }}
                      >
                        {fields.map((f, i) => (
                          <Box key={`${f.key}-${i}`} sx={{ display: 'contents' }}>
                            <Box component="dt" sx={{ color: 'text.secondary' }}>
                              {labelOf(f)}
                            </Box>
                            <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
                              {displayValue(f)}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )
                })}
              </Box>
              {thumbUrl && (
                <Box>
                  <Box component="img" src={thumbUrl} alt="" sx={{ maxWidth: '100%', borderRadius: 1, display: 'block' }} />
                  <Typography variant="caption" color="text.secondary">
                    {t('Ảnh thu nhỏ nằm trong EXIF — có khi vẫn là ảnh gốc trước khi cắt hay che.')}
                  </Typography>
                </Box>
              )}
            </Box>
          </Stack>
        </Collapse>
      )}

      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}
      {result && (
        <Alert
          severity={result.leftover === 0 ? 'success' : 'warning'}
          icon={result.leftover === 0 ? <CheckCircleIcon /> : undefined}
          sx={{ mt: 1.5 }}
        >
          {result.leftover === 0
            ? result.reencoded
              ? t('Đã vẽ lại ảnh — không còn siêu dữ liệu.')
              : t('Đã kiểm tra lại: không còn siêu dữ liệu, điểm ảnh giữ nguyên từng byte.')
            : t('Vẫn còn {count} khối dữ liệu không xoá được.', { count: result.leftover })}
        </Alert>
      )}
    </Paper>
  )
}
