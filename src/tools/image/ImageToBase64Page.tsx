import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { locale, t } from '../../i18n/index.ts'
import { baseName, checkerboard, isImageFile } from './util.ts'
import { MONO } from '../../theme.ts'

type Kind = 'datauri' | 'raw' | 'css' | 'html'

const KINDS: { id: Kind; label: string }[] = [
  { id: 'datauri', label: 'Data URI' },
  { id: 'raw', label: t('Base64 thuần') },
  { id: 'css', label: 'CSS' },
  { id: 'html', label: 'HTML' },
]

/** Chuỗi dài hơn mức này chỉ hiện phần đầu để trang không bị đơ; Chép/Tải vẫn lấy đủ. */
const PREVIEW_LIMIT = 200_000

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error(t('Không đọc được file.')))
    reader.readAsDataURL(file)
  })
}

export default function ImageToBase64Page() {
  const [file, setFile] = useState<File | null>(null)
  const [dataUrl, setDataUrl] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [kind, setKind] = useState<Kind>('datauri')
  const [error, setError] = useState('')
  const urlRef = useRef('')

  useEffect(() => () => URL.revokeObjectURL(urlRef.current), [])

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    setError('')
    try {
      let url = await readDataUrl(f)
      // Một số file (vd .svg, .ico) không được hệ điều hành gắn kiểu MIME
      if (url.startsWith('data:;') || url.startsWith('data:application/octet-stream')) {
        const mime = /\.svg$/i.test(f.name) ? 'image/svg+xml' : /\.ico$/i.test(f.name) ? 'image/x-icon' : ''
        if (mime) url = `data:${mime}${url.slice(url.indexOf(';'))}`
      }
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = URL.createObjectURL(f)
      setPreviewUrl(urlRef.current)
      setFile(f)
      setDataUrl(url)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const raw = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const text =
    kind === 'datauri'
      ? dataUrl
      : kind === 'raw'
        ? raw
        : kind === 'css'
          ? `background-image: url("${dataUrl}");`
          : `<img src="${dataUrl}" alt="" />`
  const truncated = text.length > PREVIEW_LIMIT

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ảnh sang Base64')}
        description={t('Chuyển ảnh thành chuỗi Base64 để nhúng thẳng vào HTML, CSS hoặc JSON.')}
      />

      <FileDropzone
        accept="image/*"
        multiple={false}
        title={file ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
        subtitle={t('hoặc bấm để chọn — mọi định dạng ảnh')}
        onFiles={open}
      />
      {error && <Alert severity="error">{error}</Alert>}

      {file && dataUrl && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Box
                component="img"
                src={previewUrl}
                alt=""
                sx={{ width: 64, height: 64, flexShrink: 0, objectFit: 'contain', borderRadius: 1, ...checkerboard }}
              />
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap title={file.name} sx={{ fontWeight: 500 }}>
                  {file.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {t('File gốc {size} → Base64 {encoded} ({count} ký tự, lớn hơn khoảng 33%)', {
                    size: formatBytes(file.size),
                    encoded: formatBytes(raw.length),
                    count: raw.length.toLocaleString(locale()),
                  })}
                </Typography>
              </Box>
            </Stack>

            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={kind}
              onChange={(_, k: Kind | null) => k && setKind(k)}
              aria-label={t('Dạng kết quả')}
            >
              {KINDS.map((k) => (
                <ToggleButton key={k.id} value={k.id}>
                  {k.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            <TextField
              fullWidth
              multiline
              minRows={6}
              maxRows={14}
              value={truncated ? `${text.slice(0, PREVIEW_LIMIT)}…` : text}
              slotProps={{
                htmlInput: {
                  readOnly: true,
                  spellCheck: false,
                  'aria-label': t('Kết quả'),
                  style: {
                    fontFamily: MONO,
                    fontSize: '0.9375rem',
                    lineHeight: 1.5,
                    wordBreak: 'break-all',
                  },
                },
              }}
            />
            {truncated && (
              <Typography variant="body2" color="text.secondary">
                {t('Chuỗi rất dài nên ô trên chỉ hiện phần đầu — nút Chép và Tải về vẫn lấy đầy đủ.')}
              </Typography>
            )}

            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <CopyButton text={text} label={t('Chép kết quả')} size="medium" />
              <Button
                startIcon={<DownloadIcon />}
                onClick={() => downloadText(text, `${baseName(file.name)}-base64.txt`)}
              >
                {t('Tải file .txt')}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
