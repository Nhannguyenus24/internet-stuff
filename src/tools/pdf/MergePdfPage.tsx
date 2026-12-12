import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CloseIcon from '@mui/icons-material/Close'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { PDFDocument } from 'pdf-lib'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { baseName, errorMessage, isPdfFile, openPdf, pdfBlob, readPdf, type LoadedPdf } from './lib.ts'
import { ResultCard, type OutputFile } from './parts.tsx'
import { t } from '../../i18n/index.ts'

interface Item {
  id: number
  file: File
  pdf?: LoadedPdf
  error?: string
}

let nextId = 1

export default function MergePdfPage() {
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const dragId = useRef<number | null>(null)

  const change = (fn: (list: Item[]) => Item[]) => {
    setItems(fn)
    setOutput(null)
    setError('')
  }

  const addFiles = (files: File[]) => {
    const added = files.filter(isPdfFile).map((file): Item => ({ id: nextId++, file }))
    if (added.length === 0) return
    change((list) => [...list, ...added])
    for (const it of added) {
      readPdf(it.file).then(
        (pdf) => setItems((list) => list.map((x) => (x.id === it.id ? { ...x, pdf } : x))),
        (e) => setItems((list) => list.map((x) => (x.id === it.id ? { ...x, error: errorMessage(e) } : x))),
      )
    }
  }

  const move = (from: number, to: number) =>
    change((list) => {
      if (to < 0 || to >= list.length || from === to) return list
      const next = list.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })

  const ready = items.filter((it) => it.pdf)
  const loading = items.some((it) => !it.pdf && !it.error)
  const totalPages = ready.reduce((n, it) => n + it.pdf!.pageCount, 0)

  const merge = async () => {
    setBusy(true)
    setError('')
    setOutput(null)
    try {
      const out = await PDFDocument.create()
      for (const it of ready) {
        const src = await openPdf(it.pdf!.bytes)
        const pages = await out.copyPages(src, src.getPageIndices())
        pages.forEach((p) => out.addPage(p))
      }
      setOutput({
        name: `${baseName(ready[0].file.name)}-gop.pdf`,
        blob: pdfBlob(await out.save()),
        detail: t('{pages} trang từ {files} file', { pages: out.getPageCount(), files: ready.length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Gộp PDF')}
        description={t('Ghép nhiều file PDF thành một, theo thứ tự bạn sắp xếp.')}
      />
      <FileDropzone
        accept="application/pdf,.pdf"
        title={t('Kéo thả các file PDF vào đây')}
        subtitle={t('hoặc bấm để chọn — thêm bao nhiêu lần cũng được')}
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <Stack spacing={1}>
          {items.map((it, i) => (
            <Paper
              key={it.id}
              variant="outlined"
              draggable={!busy}
              onDragStart={(e) => {
                dragId.current = it.id
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (dragId.current === null) return
                e.preventDefault()
                const from = items.findIndex((x) => x.id === dragId.current)
                if (from >= 0 && from !== i) move(from, i)
              }}
              onDragEnd={() => (dragId.current = null)}
              sx={{ p: 1.5, borderColor: it.error ? 'error.main' : 'divider' }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <DragIndicatorIcon
                  fontSize="small"
                  sx={{ color: 'text.disabled', cursor: 'grab', display: { xs: 'none', sm: 'block' } }}
                />
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ width: 24, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
                >
                  {i + 1}
                </Typography>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={it.file.name} sx={{ fontWeight: 500 }}>
                    {it.file.name}
                  </Typography>
                  <Typography variant="body2" color={it.error ? 'error' : 'text.secondary'}>
                    {it.error ??
                      (it.pdf
                        ? `${t('{count} trang', { count: it.pdf.pageCount })} · ${formatBytes(it.file.size)}`
                        : t('Đang đọc…'))}
                  </Typography>
                </Box>
                <Tooltip title={t('Đưa lên')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={busy || i === 0}
                      onClick={() => move(i, i - 1)}
                      aria-label={t('Đưa {name} lên', { name: it.file.name })}
                    >
                      <ArrowUpwardIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('Đưa xuống')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={busy || i === items.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label={t('Đưa {name} xuống', { name: it.file.name })}
                    >
                      <ArrowDownwardIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('Bỏ file này')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={busy}
                      onClick={() => change((list) => list.filter((x) => x.id !== it.id))}
                      aria-label={t('Bỏ {name}', { name: it.file.name })}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {items.some((it) => it.error) && ready.length > 0 && (
        <Alert severity="warning">{t('File báo lỗi sẽ bị bỏ qua khi gộp.')}</Alert>
      )}
      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không gộp được. {error}', { error })}</Alert>}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="contained"
            size="large"
            disabled={busy || loading || ready.length < 2}
            onClick={merge}
          >
            {t('Gộp {files} file ({pages} trang)', { files: ready.length, pages: totalPages })}
          </Button>
          <Button color="inherit" disabled={busy} onClick={() => change(() => [])}>
            {t('Xoá hết')}
          </Button>
          {ready.length < 2 && !loading && (
            <Typography variant="body2" color="text.secondary">
              {t('Cần ít nhất 2 file hợp lệ.')}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
