import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import VideocamIcon from '@mui/icons-material/Videocam'
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import CodeField from '../../components/CodeField.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { decode, decodeFile, type Decoded } from './decode.ts'

type Camera = 'off' | 'starting' | 'on'

const FORMAT_NAMES: Record<string, string> = {
  qr_code: t('Mã QR'),
  ean_13: 'EAN-13',
  ean_8: 'EAN-8',
  upc_a: 'UPC-A',
  upc_e: 'UPC-E',
  code_128: 'Code 128',
  code_39: 'Code 39',
  code_93: 'Code 93',
  itf: 'ITF',
  codabar: 'Codabar',
  data_matrix: 'Data Matrix',
  aztec: 'Aztec',
  pdf417: 'PDF417',
}

function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return t('Bạn chưa cho phép dùng camera. Hãy bấm biểu tượng ổ khoá/camera trên thanh địa chỉ để cấp quyền rồi thử lại.')
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return t('Không tìm thấy camera nào trên thiết bị này.')
  if (name === 'NotReadableError' || name === 'AbortError') return t('Camera đang được ứng dụng khác sử dụng hoặc không mở được.')
  return e instanceof Error && e.message ? t('Không mở được camera: {message}', { message: e.message }) : t('Không mở được camera.')
}

/** Chỉ coi là liên kết mở được khi là http(s) hợp lệ — không bao giờ mở javascript:, data:… từ mã QR */
function safeUrl(text: string): string | null {
  try {
    const u = new URL(text.trim())
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

export default function QrReaderPage() {
  const [result, setResult] = useState<Decoded | null>(null)
  const [source, setSource] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [camera, setCamera] = useState<Camera>('off')
  const [preview, setPreview] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  // Tăng mỗi lần bật/tắt để bỏ qua kết quả của lần bật cũ còn đang chờ
  const sessionRef = useRef(0)

  const stopCamera = () => {
    sessionRef.current++
    window.clearInterval(timerRef.current)
    timerRef.current = undefined
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setCamera('off')
  }

  const readFile = async (file: Blob, label: string) => {
    stopCamera()
    setBusy(true)
    setError('')
    setResult(null)
    setSource(label)
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old)
      return URL.createObjectURL(file)
    })
    try {
      const r = await decodeFile(file)
      if (r) setResult(r)
      else setError(t('Không tìm thấy mã nào trong ảnh. Hãy thử ảnh rõ hơn, cắt sát vào mã, hoặc tránh loá sáng.'))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const readFileRef = useRef(readFile)
  useEffect(() => {
    readFileRef.current = readFile
  })

  // Dán ảnh (Ctrl/⌘+V) ở bất cứ đâu trên trang
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (!file) return
      e.preventDefault()
      void readFileRef.current(file, t('ảnh dán từ bộ nhớ tạm'))
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  // Rời trang → tắt camera, giải phóng ảnh xem trước
  useEffect(
    () => () => {
      sessionRef.current++
      window.clearInterval(timerRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    },
    [],
  )
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const startCamera = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('Trình duyệt không cho dùng camera ở đây (cần HTTPS hoặc localhost).'))
      return
    }
    const session = ++sessionRef.current
    setCamera('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    } catch (e) {
      if (session === sessionRef.current) {
        setCamera('off')
        setError(cameraError(e))
      }
      return
    }
    const video = videoRef.current
    if (session !== sessionRef.current || !video) {
      // Người dùng đã bấm tắt / rời trang trong lúc chờ cấp quyền
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    streamRef.current = stream
    video.srcObject = stream
    try {
      await video.play()
    } catch {
      // autoplay bị chặn — video vẫn hiện khung đầu, vòng quét bên dưới vẫn chạy khi có hình
    }
    if (session !== sessionRef.current) return
    setCamera('on')
    setResult(null)
    setPreview(null)
    let scanning = false
    timerRef.current = window.setInterval(async () => {
      if (scanning || video.readyState < 2 || !video.videoWidth) return
      scanning = true
      try {
        const r = await decode(video, video.videoWidth, video.videoHeight)
        if (r && session === sessionRef.current) {
          setResult(r)
          setSource(t('camera'))
          stopCamera()
        }
      } finally {
        scanning = false
      }
    }, 200)
  }

  const link = result && safeUrl(result.text)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đọc mã QR')}
        description={t('Đọc mã QR từ ảnh (tải lên, kéo thả, dán) hoặc quét trực tiếp bằng camera.')}
        note={t('Xử lý ngay trên máy bạn — ảnh và hình từ camera không được tải lên đâu cả.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <FileDropzone
          accept="image/*"
          multiple={false}
          title={t('Kéo thả ảnh có mã QR')}
          subtitle={t('hoặc bấm để chọn — cũng có thể dán ảnh bằng Ctrl/⌘ + V')}
          onFiles={(files) => files[0] && void readFile(files[0], files[0].name)}
        />

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Box
              sx={{
                position: 'relative',
                aspectRatio: '4 / 3',
                borderRadius: 2,
                overflow: 'hidden',
                bgcolor: 'action.hover',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Box
                component="video"
                ref={videoRef}
                muted
                playsInline
                aria-label={t('Hình từ camera')}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: camera === 'on' ? 'block' : 'none' }}
              />
              {camera === 'starting' && <CircularProgress />}
              {camera === 'off' && <VideocamOffIcon sx={{ fontSize: 48, color: 'text.disabled' }} />}
            </Box>
            {camera === 'off' ? (
              <Button variant="contained" startIcon={<VideocamIcon />} onClick={startCamera}>
                {t('Quét bằng camera')}
              </Button>
            ) : (
              <Button variant="outlined" color="inherit" startIcon={<VideocamOffIcon />} onClick={stopCamera}>
                {t('Tắt camera')}
              </Button>
            )}
            {camera === 'on' && (
              <Typography variant="body2" color="text.secondary">
                {t('Đưa mã vào giữa khung hình — tự dừng khi đọc được.')}
              </Typography>
            )}
          </Stack>
        </Paper>
      </Box>

      {busy && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <CircularProgress size={20} />
          <Typography variant="body2">{t('Đang đọc ảnh…')}</Typography>
        </Stack>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      {result && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip color="success" size="small" label={t('Đã đọc: {format}', { format: FORMAT_NAMES[result.format] ?? result.format })} />
              {source && (
                <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
                  {t('từ {source}', { source })}
                </Typography>
              )}
            </Stack>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: preview ? { xs: 'minmax(0, 1fr)', sm: '120px minmax(0, 1fr)' } : 'minmax(0, 1fr)', alignItems: 'start' }}>
              {preview && (
                <Box component="img" src={preview} alt={t('Ảnh đã đọc')} sx={{ width: 120, height: 120, objectFit: 'contain', borderRadius: 1, bgcolor: 'action.hover' }} />
              )}
              <CodeField label={t('Nội dung')} value={result.text} minRows={2} maxRows={12} />
            </Box>
            {link ? (
              <Box>
                <Button variant="outlined" component="a" href={link} target="_blank" rel="noopener noreferrer" endIcon={<OpenInNewIcon />}>
                  {t('Mở liên kết')}
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, overflowWrap: 'anywhere' }}>
                  {t('Sẽ mở {host} trong thẻ mới — hãy kiểm tra địa chỉ trước khi bấm.', { host: new URL(link).host })}
                </Typography>
              </Box>
            ) : (
              /^[a-z][a-z0-9+.-]*:/i.test(result.text.trim()) &&
              !/^(wifi|mailto|tel|smsto|sms|begin|geo):/i.test(result.text.trim()) && (
                <Alert severity="warning">{t('Nội dung trông như một liên kết không phải http/https — không có nút mở để đảm bảo an toàn.')}</Alert>
              )
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
