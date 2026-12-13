import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { baseName, errorMessage, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { renderPdfPage } from '../pdf/thumbs.ts'
import { PageProgress } from '../pdf-secure/parts.tsx'
import { CancelledError, grayscaleArgs, runGs } from './ghostscript.ts'
import { t } from '../../i18n/index.ts'

/** Ảnh trang 1 của một PDF (dạng bytes); tự thu hồi URL. */
function usePreview(bytes: Uint8Array | null): string | undefined {
  const [state, setState] = useState<{ bytes: Uint8Array | null; url?: string }>({ bytes: null })
  useEffect(() => {
    if (!bytes) return
    let url: string | undefined
    let cancelled = false
    renderPdfPage(bytes, 1, 520).then(
      (blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setState({ bytes, url })
      },
      () => {},
    )
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [bytes])
  return bytes && state.bytes === bytes ? state.url : undefined
}

function Preview({ label, url }: { label: string; url?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {label}
      </Typography>
      {url ? (
        <Box component="img" src={url} alt={label} sx={{ width: '100%', display: 'block', boxShadow: 1 }} />
      ) : (
        <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '0.707', height: 'auto' }} />
      )}
    </Paper>
  )
}

export default function GrayscalePdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ page: 0, total: 0 })
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const [outBytes, setOutBytes] = useState<Uint8Array | null>(null)
  const cancelRef = useRef<() => void>(() => {})
  const before = usePreview(pdf?.bytes ?? null)
  const after = usePreview(outBytes)

  useEffect(() => () => cancelRef.current(), [])

  const run = async () => {
    if (!pdf) return
    setBusy(true)
    setError('')
    setOutput(null)
    setOutBytes(null)
    setProgress({ page: 0, total: pdf.pageCount })
    const job = runGs(pdf.bytes, grayscaleArgs(), (page, total) => setProgress({ page, total: total || pdf.pageCount }))
    cancelRef.current = job.cancel
    try {
      const bytes = await job.promise
      setOutBytes(bytes)
      setOutput({
        name: `${baseName(pdf.file.name)}-trang-den.pdf`,
        blob: pdfBlob(bytes),
        detail: t('trước: {size}', { size: formatBytes(pdf.file.size) }),
      })
    } catch (e) {
      if (!(e instanceof CancelledError)) setError(errorMessage(e))
    } finally {
      cancelRef.current = () => {}
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('PDF sang trắng đen')}
        description={t(
          'Chuyển toàn bộ chữ, hình vẽ và ảnh trong PDF sang thang xám — tiết kiệm mực khi in, chữ vẫn chọn và tìm được.',
        )}
        note={t(
          'Xử lý ngay trên máy bạn bằng Ghostscript (WebAssembly, khoảng 15 MB tải một lần) — file không được tải lên đâu cả.',
        )}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          setPdf(p)
          setOutput(null)
          setOutBytes(null)
          setError('')
        }}
      />

      {pdf && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          {busy ? (
            <Button variant="outlined" color="inherit" onClick={() => cancelRef.current()}>
              {t('Dừng')}
            </Button>
          ) : (
            <Button variant="contained" size="large" onClick={run}>
              {t('Chuyển sang trắng đen')}
            </Button>
          )}
        </Stack>
      )}

      {busy && <PageProgress page={progress.page} total={progress.total} />}
      {error && <Alert severity="error">{t('Không chuyển được. {error}', { error })}</Alert>}
      {output && <ResultCard output={output} />}

      {pdf && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', maxWidth: 760 }}>
          <Preview label={t('Trang 1 — bản gốc')} url={before} />
          {(busy || outBytes) && <Preview label={t('Trang 1 — trắng đen')} url={after} />}
        </Box>
      )}
    </Stack>
  )
}
