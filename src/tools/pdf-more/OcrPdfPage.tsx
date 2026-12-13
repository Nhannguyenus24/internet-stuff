import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { baseName, errorMessage, openPdf, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { CancelledError } from './ghostscript.ts'
import { displayPlacement } from './geom.ts'
import { canvasBlob, openPdfjs, pageText, renderToCanvas, type OpenedPdf } from './pdfjs.ts'
import { t } from '../../i18n/index.ts'

const LANGS: { code: string; label: string }[] = [
  { code: 'vie', label: t('Tiếng Việt') },
  { code: 'eng', label: t('Tiếng Anh') },
  { code: 'chi_sim', label: t('Tiếng Trung (giản thể)') },
  { code: 'jpn', label: t('Tiếng Nhật') },
  { code: 'kor', label: t('Tiếng Hàn') },
  { code: 'fra', label: t('Tiếng Pháp') },
  { code: 'deu', label: t('Tiếng Đức') },
  { code: 'spa', label: t('Tiếng Tây Ban Nha') },
  { code: 'rus', label: t('Tiếng Nga') },
]

const DPIS = [150, 200, 300] as const

/** Trang có từ chừng này ký tự (bỏ khoảng trắng) trở lên được coi là đã có lớp chữ. */
const HAS_TEXT_MIN = 30

interface PageResult {
  page: number
  text: string
  /** null = trang đã có chữ, bỏ qua */
  confidence: number | null
  /** PDF chỉ có lớp chữ ẩn do Tesseract dựng */
  layer?: Uint8Array
}

type TessWorker = Awaited<ReturnType<(typeof import('tesseract.js'))['createWorker']>>

export default function OcrPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [langs, setLangs] = useState<string[]>(['vie', 'eng'])
  const [dpi, setDpi] = useState<number>(300)
  const [skipText, setSkipText] = useState(true)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ page: 0, total: 0, value: 0, status: '' })
  const [results, setResults] = useState<PageResult[]>([])
  const [output, setOutput] = useState<OutputFile | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const cancelRef = useRef<() => void>(() => {})

  useEffect(() => () => cancelRef.current(), [])

  const reset = () => {
    setResults([])
    setOutput(null)
    setError('')
    setNotice('')
  }

  const run = async () => {
    if (!pdf || langs.length === 0) return
    reset()
    setRunning(true)
    const total = pdf.pageCount
    setProgress({ page: 0, total, value: 0, status: t('Đang tải bộ nhận dạng…') })

    let worker: TessWorker | undefined
    let cancelled = false
    let rejectCancel: (e: Error) => void = () => {}
    const cancelSignal = new Promise<never>((_, reject) => (rejectCancel = reject))
    cancelSignal.catch(() => {})
    cancelRef.current = () => {
      cancelled = true
      rejectCancel(new CancelledError())
      void worker?.terminate().catch(() => {})
    }
    const race = <T,>(p: Promise<T>) => Promise.race([p, cancelSignal])

    const out: PageResult[] = []
    let current = 0
    let opened: OpenedPdf | undefined
    try {
      opened = await race(openPdfjs(pdf.bytes))
      const doc = opened.doc
      const { createWorker } = await race(import('tesseract.js'))
      const creating = createWorker(langs, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress((p) => ({ ...p, value: ((current - 1 + m.progress) / total) * 100 }))
          }
        },
      })
      // Bấm dừng khi đang tải bộ nhận dạng: dọn worker khi nó khởi động xong
      creating.then((w) => cancelled && void w.terminate().catch(() => {})).catch(() => {})
      worker = await race(creating)
      await race(worker.setParameters({ user_defined_dpi: String(dpi) }))

      for (let n = 1; n <= total; n++) {
        if (cancelled) break
        current = n
        const page = await race(doc.getPage(n))
        if (skipText) {
          const existing = await race(pageText(page))
          if (existing.replace(/\s+/g, '').length >= HAS_TEXT_MIN) {
            out.push({ page: n, text: existing, confidence: null })
            setResults([...out])
            setProgress({ page: n, total, value: (n / total) * 100, status: t('Trang {n} đã có chữ — bỏ qua', { n }) })
            continue
          }
        }
        setProgress({ page: n, total, value: ((n - 1) / total) * 100, status: t('Đang dựng trang {n}…', { n }) })
        const canvas = await race(renderToCanvas(page, dpi / 72))
        let image: Blob
        try {
          image = await canvasBlob(canvas, 'image/png')
        } finally {
          canvas.width = canvas.height = 0
          page.cleanup()
        }
        setProgress((p) => ({ ...p, status: t('Đang nhận dạng trang {n}…', { n }) }))
        const { data } = await race(worker.recognize(image, { pdfTextOnly: true }, { text: true, pdf: true }))
        out.push({
          page: n,
          text: data.text.trim(),
          confidence: data.confidence,
          layer: data.pdf ? new Uint8Array(data.pdf) : undefined,
        })
        setResults([...out])
      }
    } catch (e) {
      if (!(e instanceof CancelledError)) {
        const msg = errorMessage(e)
        setError(
          /fetch|network|load|import/i.test(msg)
            ? t('Không tải được bộ nhận dạng hoặc dữ liệu ngôn ngữ. Kiểm tra kết nối mạng rồi thử lại.')
            : t('Nhận dạng thất bại: {error}', { error: msg }),
        )
      }
    } finally {
      opened?.close()
      await worker?.terminate().catch(() => {})
      cancelRef.current = () => {}
    }

    // Ghép lớp chữ ẩn vào đúng các trang đã nhận dạng (kể cả khi dừng giữa chừng)
    const ocred = out.filter((r) => r.layer)
    try {
      if (ocred.length > 0) {
        setProgress((p) => ({ ...p, status: t('Đang ghép lớp chữ vào PDF…') }))
        const doc2 = await openPdf(pdf.bytes)
        for (const r of ocred) {
          const page = doc2.getPage(r.page - 1)
          const [layer] = await doc2.embedPdf(r.layer!, [0])
          page.drawPage(layer, displayPlacement(page))
        }
        setOutput({
          name: `${baseName(pdf.file.name)}-ocr.pdf`,
          blob: pdfBlob(await doc2.save()),
          detail: t('thêm lớp chữ cho {count} trang', { count: ocred.length }),
        })
      }
      if (cancelled || out.length < total) {
        if (out.length > 0) setNotice(t('Đã dừng — chỉ {done}/{total} trang đầu được xử lý.', { done: out.length, total }))
      } else if (ocred.length === 0 && out.length > 0) {
        setNotice(t('Mọi trang đều đã có chữ chọn được — không cần OCR. Tắt “Bỏ qua trang đã có chữ” nếu vẫn muốn nhận dạng lại.'))
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setRunning(false)
    }
  }

  const combined = results.map((r) => `----- ${t('Trang {n}', { n: r.page })} -----\n${r.text}`).join('\n\n')
  const scored = results.filter((r) => r.confidence !== null)
  const avg = scored.length ? scored.reduce((n, r) => n + (r.confidence ?? 0), 0) / scored.length : 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('OCR PDF — nhận dạng chữ')}
        description={t(
          'Biến PDF scan thành PDF tìm kiếm và bôi đen chép được: nhận dạng chữ từng trang rồi thêm lớp chữ ẩn đúng vị trí, giữ nguyên hình trang gốc. Xuất được cả văn bản thuần.',
        )}
        note={t(
          'Lần đầu dùng, trang sẽ tải bộ nhận dạng Tesseract và dữ liệu ngôn ngữ (vài MB mỗi ngôn ngữ) từ CDN jsDelivr; PDF của bạn vẫn được xử lý ngay trên máy, không gửi đi đâu.',
        )}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={running}
        onChange={(p) => {
          setPdf(p)
          reset()
        }}
      />

      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Ngôn ngữ trong tài liệu')}
            </Typography>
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
                    aria-pressed={on}
                    onClick={() => setLangs((list) => (on ? list.filter((c) => c !== l.code) : [...list, l.code]))}
                  />
                )
              })}
            </Stack>
            {langs.length === 0 && (
              <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                {t('Chọn ít nhất một ngôn ngữ.')}
              </Typography>
            )}
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            <TextField
              select
              size="small"
              label={t('Độ phân giải khi nhận dạng')}
              value={dpi}
              disabled={running}
              onChange={(e) => setDpi(Number(e.target.value))}
              sx={{ minWidth: 220 }}
            >
              {DPIS.map((d) => (
                <MenuItem key={d} value={d}>
                  {d === 300 ? t('{dpi} DPI — chính xác nhất', { dpi: d }) : d === 150 ? t('{dpi} DPI — nhanh', { dpi: d }) : `${d} DPI`}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={<Switch checked={skipText} disabled={running} onChange={(e) => setSkipText(e.target.checked)} />}
              label={t('Bỏ qua trang đã có chữ')}
            />
          </Stack>
        </Stack>
      </Section>

      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        {running ? (
          <Button variant="outlined" color="inherit" onClick={() => cancelRef.current()}>
            {t('Dừng')}
          </Button>
        ) : (
          <Button variant="contained" size="large" disabled={!pdf || langs.length === 0} onClick={run}>
            {t('Nhận dạng và tạo PDF')}
          </Button>
        )}
        {pdf && pdf.pageCount > 40 && !running && (
          <Typography variant="body2" color="text.secondary">
            {t('Tài liệu dài — mỗi trang mất vài giây đến vài chục giây.')}
          </Typography>
        )}
      </Stack>

      {running && (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            {progress.total > 0 && `${Math.max(1, progress.page)}/${progress.total} · `}
            {progress.status}
          </Typography>
          <LinearProgress variant={progress.value > 0 ? 'determinate' : 'indeterminate'} value={progress.value} />
        </Box>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="info">{notice}</Alert>}

      {output && <ResultCard output={output} />}

      {results.length > 0 && (
        <CodeField
          label={t('Văn bản nhận dạng được')}
          value={combined}
          minRows={10}
          maxRows={24}
          helperText={scored.length > 0 ? t('Độ tin cậy trung bình: {value}%', { value: Math.round(avg) }) : undefined}
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!combined.trim()}
              onClick={() => downloadText(combined, `${baseName(pdf?.file.name ?? 'ocr')}.txt`)}
            >
              {t('Tải .txt')}
            </Button>
          }
        />
      )}
      {!running && scored.length > 0 && avg < 60 && (
        <Alert severity="info">
          {t('Độ tin cậy thấp — ảnh có thể mờ, nghiêng hoặc chọn sai ngôn ngữ. Hãy kiểm tra lại kết quả.')}
        </Alert>
      )}
    </Stack>
  )
}
