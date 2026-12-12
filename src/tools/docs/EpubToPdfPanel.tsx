import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import type { EpubContent } from './epub.ts'
import PrintPreview from './PrintPreview.tsx'

interface Loaded extends EpubContent {
  fileName: string
  size: number
}

export default function EpubToPdfPanel() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [book, setBook] = useState<Loaded | null>(null)
  const jobRef = useRef(0)

  const load = async ([file]: File[]) => {
    if (!file) return
    const job = ++jobRef.current
    setError('')
    setBook(null)
    setLoading(true)
    try {
      const { readEpub } = await import('./epub.ts')
      const data = new Uint8Array(await file.arrayBuffer())
      // nhường một nhịp để thanh tiến trình kịp hiện trước khi giải nén (đồng bộ)
      await new Promise((r) => setTimeout(r, 30))
      const content = readEpub(data)
      if (job !== jobRef.current) return
      setBook({ ...content, fileName: file.name.replace(/\.epub$/i, ''), size: file.size })
    } catch (e) {
      if (job === jobRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (job === jobRef.current) setLoading(false)
    }
  }

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept=".epub,application/epub+zip"
        title={t('Kéo thả sách EPUB vào đây')}
        subtitle={t('hoặc bấm để chọn một file')}
        multiple={false}
        onFiles={load}
      />
      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}
      {book && (
        <>
          <Typography variant="body2" color="text.secondary">
            <b>{book.title || book.fileName}</b>
            {book.author && ` — ${book.author}`} · {formatBytes(book.size)} ·{' '}
            {t('{count} chương', { count: book.chapters })} · {t('{count} ảnh/font nhúng', { count: book.resources })}
          </Typography>
          <PrintPreview title={book.title || book.fileName} body={book.body} css={book.css} />
        </>
      )}
    </Stack>
  )
}
