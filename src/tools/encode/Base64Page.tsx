import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { bytesToBase64, decodeBase64Text, encodeBase64Text } from './codec.ts'
import TransformPage, { type TransformMode } from './TransformPage.tsx'
import { t } from '../../i18n/index.ts'

/** Chuỗi dài hơn mức này chỉ hiện phần đầu để trình duyệt không bị đơ */
const PREVIEW_LIMIT = 100_000

interface Encoded {
  name: string
  size: number
  type: string
  base64: string
}

export default function Base64Page() {
  const [urlSafe, setUrlSafe] = useState(false)
  const [dataUri, setDataUri] = useState(false)
  const [file, setFile] = useState<Encoded | null>(null)
  const [fileError, setFileError] = useState('')

  const modes: TransformMode[] = [
    {
      id: 'encode',
      label: t('Mã hoá'),
      inputLabel: t('Văn bản'),
      outputLabel: 'Base64',
      placeholder: t('Nhập văn bản cần mã hoá…'),
      sample: 'Xin chào Việt Nam 👋',
      reverse: 'decode',
      accept: 'text/*,.txt,.json,.csv,.md',
      download: { name: 'base64.txt' },
      run: (s) => encodeBase64Text(s, urlSafe),
    },
    {
      id: 'decode',
      label: t('Giải mã'),
      inputLabel: 'Base64',
      outputLabel: t('Văn bản'),
      placeholder: t('Dán chuỗi Base64 (chuẩn hoặc URL-safe)…'),
      sample: 'WGluIGNow6BvIFZp4buHdCBOYW0g8J+Riw==',
      reverse: 'encode',
      accept: 'text/*,.txt',
      download: { name: 'giai-ma.txt' },
      run: decodeBase64Text,
    },
  ]

  const loadFile = async ([f]: File[]) => {
    setFileError('')
    setFile(null)
    try {
      const base64 = bytesToBase64(new Uint8Array(await f.arrayBuffer()))
      setFile({ name: f.name, size: f.size, type: f.type || 'application/octet-stream', base64 })
    } catch {
      setFileError(t('Không đọc được file này (có thể quá lớn so với bộ nhớ trình duyệt).'))
    }
  }

  // Phần file luôn dùng Base64 chuẩn — công tắc URL-safe ở trên chỉ áp dụng cho văn bản
  const fileOutput = file ? (dataUri ? `data:${file.type};base64,${file.base64}` : file.base64) : ''
  const truncated = fileOutput.length > PREVIEW_LIMIT

  return (
    <TransformPage
      title={t('Base64 Encode / Decode')}
      description={t('Mã hoá văn bản hoặc file sang Base64 và giải mã ngược lại — đúng với tiếng Việt và emoji (UTF-8).')}
      modes={modes}
      options={(modeId) =>
        modeId === 'encode' ? (
          <FormControlLabel
            control={<Switch checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />}
            label={t('Dạng URL-safe (dùng - và _, bỏ dấu =)')}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('Tự nhận cả Base64 chuẩn lẫn URL-safe, có hay không có dấu “=” ở cuối đều được.')}
          </Typography>
        )
      }
      footer={() => (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              {t('Mã hoá một file')}
            </Typography>
            <FileDropzone
              accept="*/*"
              multiple={false}
              title={t('Kéo thả file vào đây')}
              subtitle={t('hoặc bấm để chọn — ảnh, PDF, file bất kỳ')}
              onFiles={loadFile}
            />
            {fileError && <Alert severity="error">{fileError}</Alert>}
            {file && (
              <>
                <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <b>{file.name}</b> · {formatBytes(file.size)} → {formatBytes(fileOutput.length)} Base64
                  </Typography>
                  <FormControlLabel
                    control={<Switch checked={dataUri} onChange={(e) => setDataUri(e.target.checked)} />}
                    label={t('Kèm tiền tố data: URI')}
                  />
                </Stack>
                <CodeField
                  label={truncated ? t('Base64 (xem trước {size} đầu)', { size: formatBytes(PREVIEW_LIMIT) }) : t('Base64 của file')}
                  value={truncated ? fileOutput.slice(0, PREVIEW_LIMIT) + '…' : fileOutput}
                  minRows={4}
                  maxRows={10}
                />
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <CopyButton text={fileOutput} label={t('Chép toàn bộ')} size="medium" />
                  <Button startIcon={<DownloadIcon />} onClick={() => downloadText(fileOutput, `${file.name}.base64.txt`)}>
                    {t('Tải về dạng .txt')}
                  </Button>
                </Stack>
              </>
            )}
          </Stack>
        </Paper>
      )}
    />
  )
}
