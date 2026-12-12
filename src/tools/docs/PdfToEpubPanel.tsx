import { useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { buildEpub, splitChapters, type EpubOptions } from './epub.ts'
import type { PdfText } from './pdfText.ts'

export default function PdfToEpubPanel() {
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [source, setSource] = useState<{ name: string; size: number; pdf: PdfText } | null>(null)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [split, setSplit] = useState<EpubOptions['split']>('headings')
  const [perChapter, setPerChapter] = useState('10')
  const jobRef = useRef(0)

  const perChapterValue = Number(perChapter)
  const perChapterInvalid = !(Number.isInteger(perChapterValue) && perChapterValue >= 1)
  const options: EpubOptions = { title, author, split, pagesPerChapter: perChapterInvalid ? 10 : perChapterValue }

  const load = async ([file]: File[]) => {
    if (!file) return
    const job = ++jobRef.current
    setError('')
    setSource(null)
    setProgress({ page: 0, total: 0 })
    try {
      const { extractPdfText } = await import('./pdfText.ts')
      const pdf = await extractPdfText(file, (page, total) => {
        if (job === jobRef.current) setProgress({ page, total })
      })
      if (job !== jobRef.current) return
      if (pdf.chars === 0) {
        throw new Error(
          t('PDF này không có lớp chữ (nhiều khả năng là bản scan/ảnh chụp). Công cụ không nhận dạng chữ trong ảnh (OCR) nên không chuyển được.'),
        )
      }
      const name = file.name.replace(/\.pdf$/i, '')
      setSource({ name, size: file.size, pdf })
      setTitle(pdf.title || name)
      setAuthor(pdf.author)
    } catch (e) {
      if (job === jobRef.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (job === jobRef.current) setProgress(null)
    }
  }

  const chapters = useMemo(
    () => (source ? splitChapters(source.pdf, { title: '', author: '', split, pagesPerChapter: perChapterInvalid ? 10 : perChapterValue }) : []),
    [source, split, perChapterInvalid, perChapterValue],
  )
  const headingsUnavailable =
    source !== null && split === 'headings' && chapters.length > 0 && chapters[0].byPages === true

  const create = () => {
    if (!source) return
    try {
      downloadBlob(buildEpub(source.pdf, options), `${source.name}.epub`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const determinate = progress && progress.total > 0

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept="application/pdf,.pdf"
        title={t('Kéo thả PDF vào đây')}
        subtitle={t('hoặc bấm để chọn một file')}
        multiple={false}
        onFiles={load}
      />
      {progress && (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            {determinate ? t('Đang đọc trang {page}/{total}…', { page: progress.page, total: progress.total }) : t('Đang mở PDF…')}
          </Typography>
          <LinearProgress
            variant={determinate ? 'determinate' : 'indeterminate'}
            value={determinate ? (progress.page / progress.total) * 100 : undefined}
          />
        </Box>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      {source && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Typography variant="body2" color="text.secondary">
              <b>{source.name}.pdf</b> · {formatBytes(source.size)} · {t('{count} trang', { count: source.pdf.pages.length })}
            </Typography>
            {source.pdf.emptyPages > 0 && (
              <Alert severity="warning">
                {t('{empty}/{total} trang không có lớp chữ (ảnh scan) nên sẽ không có trong EPUB.', {
                  empty: source.pdf.emptyPages,
                  total: source.pdf.pages.length,
                })}
              </Alert>
            )}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
              <TextField label={t('Tên sách')} value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextField label={t('Tác giả')} value={author} onChange={(e) => setAuthor(e.target.value)} />
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Chia chương')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                value={split}
                onChange={(_, v: EpubOptions['split'] | null) => v && setSplit(v)}
                aria-label={t('Cách chia chương')}
              >
                <ToggleButton value="headings">{t('Theo tiêu đề lớn')}</ToggleButton>
                <ToggleButton value="pages">{t('Theo số trang')}</ToggleButton>
              </ToggleButtonGroup>
            </Box>
            {(split === 'pages' || headingsUnavailable) && (
              <Stack spacing={1}>
                {headingsUnavailable && (
                  <Typography variant="body2" color="text.secondary">
                    {t('Không tìm thấy đủ tiêu đề lớn trong PDF này — đang chia theo số trang.')}
                  </Typography>
                )}
                <TextField
                  label={t('Mỗi chương gồm')}
                  value={perChapter}
                  error={perChapterInvalid}
                  helperText={perChapterInvalid ? t('Nhập số nguyên từ 1 trở lên') : undefined}
                  onChange={(e) => setPerChapter(e.target.value)}
                  sx={{ maxWidth: 200 }}
                  slotProps={{
                    htmlInput: { inputMode: 'numeric' },
                    input: { endAdornment: <InputAdornment position="end">{t('trang')}</InputAdornment> },
                  }}
                />
              </Stack>
            )}
            <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<DownloadIcon />}
                disabled={perChapterInvalid || chapters.length === 0}
                onClick={create}
              >
                {t('Tạo EPUB')}
              </Button>
              <Typography variant="body2" color="text.secondary">
                {t('{count} chương', { count: chapters.length })}
              </Typography>
            </Stack>
          </Stack>
        </Paper>
      )}
    </Stack>
  )
}
