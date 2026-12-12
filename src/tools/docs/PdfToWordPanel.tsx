import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DescriptionIcon from '@mui/icons-material/Description'
import DownloadIcon from '@mui/icons-material/Download'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'

interface Result {
  url: string
  name: string
  size: number
  pages: number
  emptyPages: number
}

interface Item {
  id: number
  file: File
  status: 'queued' | 'working' | 'done' | 'error'
  progress?: { page: number; total: number }
  result?: Result
  error?: string
}

let nextId = 1

/** Phần lõi PDF → Word (.docx), dùng ở trang "PDF sang Word" và tab PDF → DOCX. */
export default function PdfToWordPanel() {
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const [keepPageBreaks, setKeepPageBreaks] = useState(true)
  const urlsRef = useRef(new Set<string>())
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    const urls = urlsRef.current
    return () => {
      aliveRef.current = false
      urls.forEach((u) => URL.revokeObjectURL(u))
      urls.clear()
    }
  }, [])

  const patch = (id: number, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))
  const release = (it: Item) => {
    if (!it.result) return
    URL.revokeObjectURL(it.result.url)
    urlsRef.current.delete(it.result.url)
  }

  const addFiles = (files: File[]) => {
    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (pdfs.length === 0) return
    setItems((list) => [...list, ...pdfs.map((file): Item => ({ id: nextId++, file, status: 'queued' }))])
  }

  const start = async () => {
    const queue = items.filter((it) => it.status === 'queued')
    if (queue.length === 0) return
    setRunning(true)
    try {
      const [{ extractPdfText }, { buildDocx }] = await Promise.all([
        import('./pdfText.ts'),
        import('./docxBuild.ts'),
      ])
      for (const it of queue) {
        if (!aliveRef.current) return
        patch(it.id, { status: 'working', progress: { page: 0, total: 0 } })
        try {
          const pdf = await extractPdfText(it.file, (page, total) => patch(it.id, { progress: { page, total } }))
          if (pdf.chars === 0) {
            throw new Error(
              t('PDF này không có lớp chữ (nhiều khả năng là bản scan/ảnh chụp). Công cụ không nhận dạng chữ trong ảnh (OCR) nên không chuyển được.'),
            )
          }
          const blob = await buildDocx(pdf, { keepPageBreaks })
          if (!aliveRef.current) return
          const url = URL.createObjectURL(blob)
          urlsRef.current.add(url)
          patch(it.id, {
            status: 'done',
            progress: undefined,
            result: {
              url,
              name: it.file.name.replace(/\.pdf$/i, '') + '.docx',
              size: blob.size,
              pages: pdf.pages.length,
              emptyPages: pdf.emptyPages,
            },
          })
        } catch (e) {
          patch(it.id, {
            status: 'error',
            progress: undefined,
            error: e instanceof Error ? e.message : String(e),
          })
        }
      }
    } finally {
      if (aliveRef.current) setRunning(false)
    }
  }

  const queued = items.filter((it) => it.status === 'queued').length
  const finished = items.length - queued

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept="application/pdf,.pdf"
        title={t('Kéo thả PDF vào đây')}
        subtitle={t('hoặc bấm để chọn — có thể chọn nhiều file')}
        onFiles={addFiles}
      />

      <FormControlLabel
        control={
          <Switch
            checked={keepPageBreaks}
            disabled={running}
            onChange={(e) => setKeepPageBreaks(e.target.checked)}
          />
        }
        label={t('Giữ ngắt trang như trong PDF')}
      />

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => {
            const p = it.progress
            const determinate = p && p.total > 0
            return (
              <Paper key={it.id} variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <DescriptionIcon color={it.status === 'error' ? 'error' : 'action'} />
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography noWrap title={it.result?.name ?? it.file.name} sx={{ fontWeight: 500 }}>
                      {it.result?.name ?? it.file.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatBytes(it.file.size)}
                      {it.result && ` → ${formatBytes(it.result.size)} · ${t('{count} trang', { count: it.result.pages })}`}
                      {it.status === 'working' &&
                        ` · ${determinate ? t('đọc trang {page}/{total}', { page: p.page, total: p.total }) : t('đang chuẩn bị…')}`}
                    </Typography>
                  </Box>
                  {it.result && (
                    <Button
                      component="a"
                      href={it.result.url}
                      download={it.result.name}
                      variant="contained"
                      size="small"
                      startIcon={<DownloadIcon />}
                      sx={{ flexShrink: 0 }}
                    >
                      {t('Tải .docx')}
                    </Button>
                  )}
                  <Tooltip title={t('Bỏ file này')}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={running}
                        aria-label={t('Bỏ {name}', { name: it.file.name })}
                        onClick={() => {
                          release(it)
                          setItems((list) => list.filter((x) => x.id !== it.id))
                        }}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
                {it.status === 'working' && (
                  <LinearProgress
                    sx={{ mt: 1.5, borderRadius: 1 }}
                    variant={determinate ? 'determinate' : 'indeterminate'}
                    value={determinate ? (p.page / p.total) * 100 : undefined}
                  />
                )}
                {it.status === 'error' && (
                  <Alert severity="error" sx={{ mt: 1.5 }}>
                    {it.error}
                  </Alert>
                )}
                {it.result && it.result.emptyPages > 0 && (
                  <Alert severity="warning" sx={{ mt: 1.5 }}>
                    {t('{empty}/{total} trang không có lớp chữ (ảnh scan) nên bị bỏ trống trong file Word.', {
                      empty: it.result.emptyPages,
                      total: it.result.pages,
                    })}
                  </Alert>
                )}
              </Paper>
            )
          })}
        </Stack>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {queued > 0 && (
            <Button variant="contained" size="large" loading={running} onClick={start}>
              {queued > 1 ? t('Chuyển {count} file sang Word', { count: queued }) : t('Chuyển sang Word')}
            </Button>
          )}
          {!running && finished > 0 && (
            <Button
              variant="outlined"
              onClick={() => {
                items.forEach(release)
                setItems((list) => list.map(({ id, file }) => ({ id, file, status: 'queued' })))
              }}
            >
              {t('Chuyển lại với thiết lập hiện tại')}
            </Button>
          )}
          {!running && (
            <Button
              color="inherit"
              onClick={() => {
                items.forEach(release)
                setItems([])
              }}
            >
              {t('Xoá hết')}
            </Button>
          )}
        </Stack>
      )}
    </Stack>
  )
}
