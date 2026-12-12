import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import PrintPreview from './PrintPreview.tsx'
import { sanitizeHtmlFragment } from './sanitize.ts'

interface Loaded {
  name: string
  size: number
  body: string
  warnings: number
}

export default function DocxToPdfPanel() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [doc, setDoc] = useState<Loaded | null>(null)
  const jobRef = useRef(0)

  const load = async ([file]: File[]) => {
    if (!file) return
    const job = ++jobRef.current
    setError('')
    setDoc(null)
    if (/\.doc$/i.test(file.name)) {
      setError(t('File .doc (Word 97–2003) không được hỗ trợ — hãy mở bằng Word và lưu lại thành .docx.'))
      return
    }
    setLoading(true)
    try {
      const { default: mammoth } = await import('mammoth/mammoth.browser.min.js')
      const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
      if (job !== jobRef.current) return
      const body = sanitizeHtmlFragment(result.value)
      if (!body.trim()) throw new Error('empty')
      setDoc({
        name: file.name.replace(/\.docx$/i, ''),
        size: file.size,
        body,
        warnings: result.messages.length,
      })
    } catch {
      if (job === jobRef.current) {
        setError(t('Không đọc được file này — file hỏng, trống, hoặc không phải .docx hợp lệ.'))
      }
    } finally {
      if (job === jobRef.current) setLoading(false)
    }
  }

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        title={t('Kéo thả file Word (.docx) vào đây')}
        subtitle={t('hoặc bấm để chọn một file')}
        multiple={false}
        onFiles={load}
      />
      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}
      {doc && (
        <>
          <Typography variant="body2" color="text.secondary">
            <b>{doc.name}.docx</b> · {formatBytes(doc.size)}
            {doc.warnings > 0 && ` · ${t('{count} chi tiết định dạng không chuyển được', { count: doc.warnings })}`}
          </Typography>
          <PrintPreview title={doc.name} body={doc.body} />
        </>
      )}
    </Stack>
  )
}
