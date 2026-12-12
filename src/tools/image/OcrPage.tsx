import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import CodeField from '../../components/CodeField.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { isPdfFile, readPdf } from '../pdf/lib.ts'
import { renderPdfPage } from '../pdf/thumbs.ts'
import { baseName, isImageFile } from './util.ts'

/** Mã ngôn ngữ của Tesseract + tên hiển thị */
const LANGS: { code: string; label: string }[] = [
  { code: 'vie', label: t('Tiếng Việt') },
  { code: 'eng', label: t('Tiếng Anh') },
  { code: 'chi_sim', label: t('Tiếng Trung (giản thể)') },
  { code: 'chi_tra', label: t('Tiếng Trung (phồn thể)') },
  { code: 'jpn', label: t('Tiếng Nhật') },
  { code: 'kor', label: t('Tiếng Hàn') },
  { code: 'tha', label: t('Tiếng Thái') },
  { code: 'fra', label: t('Tiếng Pháp') },
  { code: 'spa', label: t('Tiếng Tây Ban Nha') },
  { code: 'por', label: t('Tiếng Bồ Đào Nha') },
  { code: 'deu', label: t('Tiếng Đức') },
  { code: 'ita', label: t('Tiếng Ý') },
  { code: 'rus', label: t('Tiếng Nga') },
  { code: 'ara', label: t('Tiếng Ả Rập') },
  { code: 'hin', label: t('Tiếng Hindi') },
  { code: 'ind', label: t('Tiếng Indonesia') },
]

/** Bề rộng (px) khi dựng trang PDF thành ảnh để nhận dạng — đủ nét cho chữ cỡ nhỏ */
const PDF_RENDER_WIDTH = 2000
const MAX_PDF_PAGES = 100

const STATUS_LABELS: Record<string, string> = {
  'loading tesseract core': t('Đang tải bộ nhận dạng…'),
  'initializing tesseract': t('Đang khởi động bộ nhận dạng…'),
  'loading language traineddata': t('Đang tải dữ liệu ngôn ngữ…'),
  'loading language traineddata (from cache)': t('Đang nạp dữ liệu ngôn ngữ…'),
  'initializing api': t('Đang khởi động bộ nhận dạng…'),
  'recognizing text': t('Đang nhận dạng chữ…'),
}

interface Source {
  id: number
  file: File
  /** Số trang nếu là PDF */
  pages?: number
  preview?: string
}

interface PageResult {
  label: string
  text: string
  confidence: number
}

let nextId = 1

export default function OcrPage() {
  const [langs, setLangs] = useState<string[]>(['vie', 'eng'])
  const [sources, setSources] = useState<Source[]>([])
  const [loadError, setLoadError] = useState('')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ value: 0, status: '' })
  const [results, setResults] = useState<PageResult[]>([])
  const [error, setError] = useState('')
  const cancelRef = useRef(false)
  const urlsRef = useRef(new Set<string>())

  useEffect(() => {
    const urls = urlsRef.current
    return () => {
      cancelRef.current = true
      urls.forEach((u) => URL.revokeObjectURL(u))
      urls.clear()
    }
  }, [])

  const addFiles = async (files: File[]) => {
    setLoadError('')
    const added: Source[] = []
    const errors: string[] = []
    for (const file of files) {
      if (isPdfFile(file)) {
        try {
          const pdf = await readPdf(file)
          added.push({ id: nextId++, file, pages: pdf.pageCount })
        } catch (e) {
          errors.push(`${file.name}: ${e instanceof Error ? e.message : String(e)}`)
        }
      } else if (isImageFile(file)) {
        const preview = URL.createObjectURL(file)
        urlsRef.current.add(preview)
        added.push({ id: nextId++, file, preview })
      } else {
        errors.push(t('{name}: không phải ảnh hay PDF.', { name: file.name }))
      }
    }
    if (errors.length) setLoadError(errors.join('\n'))
    if (added.length) setSources((s) => [...s, ...added])
  }

  // Dán ảnh trực tiếp (Ctrl/⌘ + V), vd ảnh chụp màn hình
  const addFilesRef = useRef(addFiles)
  useEffect(() => {
    addFilesRef.current = addFiles
  })
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      e.preventDefault()
      void addFilesRef.current(
        files.map((f, i) => new File([f], f.name && f.name !== 'image.png' ? f.name : `clipboard-${Date.now()}-${i}.png`, { type: f.type })),
      )
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const removeSource = (s: Source) => {
    if (s.preview) {
      URL.revokeObjectURL(s.preview)
      urlsRef.current.delete(s.preview)
    }
    setSources((list) => list.filter((x) => x.id !== s.id))
  }

  const toggleLang = (code: string) =>
    setLangs((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]))

  const units = sources.reduce((n, s) => n + (s.pages ? Math.min(s.pages, MAX_PDF_PAGES) : 1), 0)

  const run = async () => {
    if (sources.length === 0 || langs.length === 0) return
    cancelRef.current = false
    setRunning(true)
    setError('')
    setResults([])
    setProgress({ value: 0, status: t('Đang tải bộ nhận dạng…') })
    let done = 0
    let worker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | undefined
    try {
      const { createWorker } = await import('tesseract.js')
      worker = await createWorker(langs, undefined, {
        logger: (m) => {
          const status = STATUS_LABELS[m.status] ?? m.status
          const value = m.status === 'recognizing text' ? ((done + m.progress) / units) * 100 : 0
          setProgress((p) => ({ status, value: m.status === 'recognizing text' ? value : p.value }))
        },
      })
      const out: PageResult[] = []
      for (const s of sources) {
        const pages = s.pages ? Math.min(s.pages, MAX_PDF_PAGES) : 0
        if (!pages) {
          if (cancelRef.current) break
          const { data } = await worker.recognize(s.file)
          out.push({ label: s.file.name, text: data.text.trim(), confidence: data.confidence })
          done++
          setResults([...out])
          continue
        }
        const bytes = new Uint8Array(await s.file.arrayBuffer())
        for (let p = 1; p <= pages; p++) {
          if (cancelRef.current) break
          setProgress((pr) => ({ ...pr, status: t('Đang dựng trang {n}…', { n: p }) }))
          const image = await renderPdfPage(bytes, p, PDF_RENDER_WIDTH)
          const { data } = await worker.recognize(image)
          out.push({
            label: t('{name} · trang {n}', { name: s.file.name, n: p }),
            text: data.text.trim(),
            confidence: data.confidence,
          })
          done++
          setResults([...out])
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(
        /fetch|network|load|import/i.test(msg)
          ? t('Không tải được bộ nhận dạng hoặc dữ liệu ngôn ngữ. Kiểm tra kết nối mạng rồi thử lại.')
          : t('Nhận dạng thất bại: {error}', { error: msg }),
      )
    } finally {
      await worker?.terminate().catch(() => {})
      setRunning(false)
    }
  }

  const combined =
    results.length === 1 ? results[0].text : results.map((r) => `----- ${r.label} -----\n${r.text}`).join('\n\n')
  const avg = results.length ? results.reduce((n, r) => n + r.confidence, 0) / results.length : 0
  const tooLong = sources.some((s) => (s.pages ?? 0) > MAX_PDF_PAGES)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ảnh sang chữ (OCR)')}
        description={t(
          'Nhận dạng chữ trong ảnh chụp, ảnh màn hình hoặc PDF scan rồi chép ra văn bản — hỗ trợ tiếng Việt có dấu và hơn 15 ngôn ngữ.',
        )}
        note={t(
          'Lần đầu dùng, trang sẽ tải bộ nhận dạng Tesseract và dữ liệu ngôn ngữ (vài MB mỗi ngôn ngữ) từ CDN jsDelivr; ảnh và PDF của bạn vẫn được xử lý ngay trên máy, không gửi đi đâu.',
        )}
      />

      <FileDropzone
        accept="image/*,application/pdf,.pdf"
        title={t('Kéo thả ảnh hoặc PDF vào đây')}
        subtitle={t('hoặc bấm để chọn — có thể dán ảnh chụp màn hình bằng Ctrl/⌘ + V')}
        onFiles={(f) => void addFiles(f)}
      />
      {loadError && (
        <Alert severity="error" sx={{ whiteSpace: 'pre-line' }} onClose={() => setLoadError('')}>
          {loadError}
        </Alert>
      )}

      {sources.length > 0 && (
        <Stack spacing={1}>
          {sources.map((s) => (
            <Paper key={s.id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                {s.preview ? (
                  <Box
                    component="img"
                    src={s.preview}
                    alt=""
                    sx={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 1, flexShrink: 0, bgcolor: 'action.hover' }}
                  />
                ) : (
                  <PictureAsPdfIcon color="action" sx={{ width: 44, flexShrink: 0 }} />
                )}
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={s.file.name} sx={{ fontWeight: 500 }}>
                    {s.file.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {s.pages ? `${t('{count} trang', { count: s.pages })} · ` : ''}
                    {formatBytes(s.file.size)}
                  </Typography>
                </Box>
                <Tooltip title={t('Bỏ file này')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={running}
                      onClick={() => removeSource(s)}
                      aria-label={t('Bỏ {name}', { name: s.file.name })}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Paper>
          ))}
          {tooLong && (
            <Alert severity="info">
              {t('PDF dài chỉ được nhận dạng {max} trang đầu.', { max: MAX_PDF_PAGES })}
            </Alert>
          )}
        </Stack>
      )}

      <Section title={t('Ngôn ngữ trong ảnh')}>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
          {LANGS.map((l) => {
            const on = langs.includes(l.code)
            return (
              <Chip
                key={l.code}
                label={l.label}
                color={on ? 'primary' : 'default'}
                variant={on ? 'filled' : 'outlined'}
                disabled={running}
                onClick={() => toggleLang(l.code)}
                aria-pressed={on}
              />
            )
          })}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {langs.length === 0
            ? t('Chọn ít nhất một ngôn ngữ.')
            : t('Chọn đúng các ngôn ngữ có trong ảnh — chọn càng ít, nhận dạng càng nhanh và chính xác.')}
        </Typography>
      </Section>

      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        {running ? (
          <Button variant="outlined" color="inherit" onClick={() => (cancelRef.current = true)}>
            {t('Dừng')}
          </Button>
        ) : (
          <Button variant="contained" size="large" disabled={sources.length === 0 || langs.length === 0} onClick={run}>
            {t('Nhận dạng chữ')}
          </Button>
        )}
        {sources.length > 0 && !running && (
          <Button
            color="inherit"
            onClick={() => {
              sources.forEach((s) => s.preview && URL.revokeObjectURL(s.preview))
              urlsRef.current.clear()
              setSources([])
              setResults([])
            }}
          >
            {t('Xoá hết')}
          </Button>
        )}
      </Stack>

      {running && (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            {progress.status} {units > 1 && `(${Math.min(results.length + 1, units)}/${units})`}
          </Typography>
          <LinearProgress variant={progress.value > 0 ? 'determinate' : 'indeterminate'} value={progress.value} />
        </Box>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      {results.length > 0 && (
        <>
          <CodeField
            label={t('Văn bản nhận dạng được')}
            value={combined}
            minRows={12}
            maxRows={30}
            helperText={t('Độ tin cậy trung bình: {value}%', { value: Math.round(avg) })}
            actions={
              <Button
                size="small"
                startIcon={<DownloadIcon fontSize="small" />}
                disabled={!combined}
                onClick={() => downloadText(combined, `${baseName(sources[0]?.file.name ?? 'ocr')}.txt`)}
              >
                {t('Tải .txt')}
              </Button>
            }
          />
          {!running && !combined.trim() && (
            <Alert severity="warning">
              {t('Không tìm thấy chữ nào. Thử ảnh rõ nét hơn, hoặc kiểm tra lại ngôn ngữ đã chọn.')}
            </Alert>
          )}
          {!running && combined.trim() !== '' && avg < 60 && (
            <Alert severity="info">
              {t('Độ tin cậy thấp — ảnh có thể mờ, nghiêng hoặc chọn sai ngôn ngữ. Hãy kiểm tra lại kết quả.')}
            </Alert>
          )}
        </>
      )}
    </Stack>
  )
}
