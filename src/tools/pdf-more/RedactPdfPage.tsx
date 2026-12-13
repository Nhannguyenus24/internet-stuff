import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Pagination from '@mui/material/Pagination'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import { PDFDocument } from 'pdf-lib'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { usePages } from '../pdf-edit/usePages.ts'
import BoxEditor from './BoxEditor.tsx'
import { collectGarbage, dropStructureTree, removeFormFieldsOn, wipePage } from './clean.ts'
import { clearMetadata } from './meta.ts'
import { displaySize, type NormRect } from './geom.ts'
import { canvasBlob, openPdfjs, renderToCanvas } from './pdfjs.ts'
import { findOnPage, sameRect } from './redact.ts'
import { t } from '../../i18n/index.ts'

const DPIS = [150, 200, 300] as const

export default function RedactPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [current, setCurrent] = useState(0)
  const [boxes, setBoxes] = useState<NormRect[][]>([])
  const [query, setQuery] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [ignoreDiacritics, setIgnoreDiacritics] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchInfo, setSearchInfo] = useState('')
  const [draw, setDraw] = useState(true)
  const [dpi, setDpi] = useState<number>(200)
  const [stripMeta, setStripMeta] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const pages = usePages(pdf, 1000)

  const setPageBoxes = (i: number, list: NormRect[]) => {
    setBoxes((all) => {
      const next = all.slice()
      next[i] = list
      return next
    })
    setOutput(null)
  }

  const search = async () => {
    if (!pdf || !query.trim()) return
    setSearching(true)
    setSearchInfo('')
    setError('')
    try {
      const { doc, close } = await openPdfjs(pdf.bytes)
      let hits = 0
      let onPages = 0
      const found: NormRect[][] = []
      try {
        for (let i = 0; i < pdf.pageCount; i++) {
          const page = await doc.getPage(i + 1)
          found[i] = await findOnPage(page, query, { matchCase, ignoreDiacritics })
          page.cleanup()
          hits += found[i].length
          if (found[i].length) onPages++
        }
      } finally {
        close()
      }
      setBoxes((all) =>
        Array.from({ length: pdf.pageCount }, (_, i) => {
          const old = all[i] ?? []
          return [...old, ...(found[i] ?? []).filter((r) => !old.some((o) => sameRect(o, r)))]
        }),
      )
      setOutput(null)
      const first = found.findIndex((l) => l.length > 0)
      if (first >= 0) setCurrent(first)
      setSearchInfo(
        hits === 0
          ? t('Không tìm thấy “{query}”. Nếu PDF là bản scan (ảnh), hãy vẽ khung che bằng tay.', { query: query.trim() })
          : t('Đã thêm {hits} vùng che trên {pages} trang. Hãy xem lại từng trang.', { hits, pages: onPages }),
      )
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSearching(false)
    }
  }

  const marked = boxes.map((l, i) => ({ i, n: l?.length ?? 0 })).filter((x) => x.n > 0)
  const total = marked.reduce((n, x) => n + x.n, 0)

  const save = async () => {
    if (!pdf || marked.length === 0) return
    setBusy(true)
    setProgress(0)
    setError('')
    setOutput(null)
    try {
      const doc = await PDFDocument.load(pdf.bytes, { updateMetadata: false })
      const { doc: view, close } = await openPdfjs(pdf.bytes)
      try {
        for (let k = 0; k < marked.length; k++) {
          const { i } = marked[k]
          setProgress((k / marked.length) * 100)
          const page = await view.getPage(i + 1)
          const canvas = await renderToCanvas(page, dpi / 72)
          let jpg: Blob
          try {
            const ctx = canvas.getContext('2d')!
            ctx.fillStyle = '#000'
            for (const r of boxes[i]) {
              // Làm tròn ra ngoài để không sót mép điểm ảnh
              const x0 = Math.floor(r.x * canvas.width) - 1
              const y0 = Math.floor(r.y * canvas.height) - 1
              const x1 = Math.ceil((r.x + r.w) * canvas.width) + 1
              const y1 = Math.ceil((r.y + r.h) * canvas.height) + 1
              ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
            }
            jpg = await canvasBlob(canvas, 'image/jpeg', 0.9)
          } finally {
            canvas.width = canvas.height = 0
            page.cleanup()
          }
          // Thay nội dung ngay trên đối tượng trang cũ: liên kết và mục lục trỏ tới trang vẫn dùng được
          const target = doc.getPage(i)
          const { width, height } = displaySize(target)
          removeFormFieldsOn(doc, target)
          wipePage(target, width, height)
          const image = await doc.embedJpg(await jpg.arrayBuffer())
          target.drawImage(image, { x: 0, y: 0, width, height })
        }
      } finally {
        close()
      }
      dropStructureTree(doc)
      if (stripMeta) clearMetadata(doc)
      // Bỏ hẳn nội dung, ảnh, phông cũ của các trang đã che (và mọi phiên bản cũ còn sót trong file)
      collectGarbage(doc)
      setProgress(100)
      setOutput({
        name: `${baseName(pdf.file.name)}-da-che.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: t('che {hits} vùng trên {pages} trang', { hits: total, pages: marked.length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const info = pages[current]
  const locked = busy || searching

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Che thông tin PDF')}
        description={t(
          'Bôi đen thông tin nhạy cảm (số CMND/CCCD, số tài khoản, địa chỉ…) bằng cách vẽ khung hoặc tìm chữ. Nội dung bên dưới bị xoá thật, không chỉ bị phủ lên.',
        )}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={locked}
        onChange={(p) => {
          setPdf(p)
          setBoxes([])
          setCurrent(0)
          setSearchInfo('')
          setOutput(null)
          setError('')
        }}
      />

      {pdf && (
        <Section title={t('Tìm chữ để che')}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                fullWidth
                value={query}
                disabled={locked}
                placeholder={t('vd số điện thoại, họ tên, email…')}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void search()}
              />
              <Button
                variant="outlined"
                startIcon={<SearchIcon />}
                disabled={locked || !query.trim()}
                onClick={search}
                sx={{ flexShrink: 0 }}
              >
                {t('Tìm và che')}
              </Button>
            </Stack>
            <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
              <FormControlLabel
                control={<Checkbox size="small" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />}
                label={t('Phân biệt hoa thường')}
              />
              <FormControlLabel
                control={
                  <Checkbox size="small" checked={ignoreDiacritics} onChange={(e) => setIgnoreDiacritics(e.target.checked)} />
                }
                label={t('Không phân biệt dấu')}
              />
            </Stack>
            {searching && <LinearProgress />}
            {searchInfo && <Alert severity="info">{searchInfo}</Alert>}
          </Stack>
        </Section>
      )}

      {pdf && (
        <Section
          title={t('Trang {n}/{total}', { n: current + 1, total: pdf.pageCount })}
          action={
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <FormControlLabel
                control={<Switch size="small" checked={draw} onChange={(e) => setDraw(e.target.checked)} />}
                label={t('Vẽ khung che')}
              />
              <Button
                size="small"
                color="inherit"
                disabled={locked || !(boxes[current]?.length > 0)}
                onClick={() => setPageBoxes(current, [])}
              >
                {t('Bỏ che trang này')}
              </Button>
            </Stack>
          }
        >
          <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'stretch' }}>
              {draw
                ? t('Kéo chuột (hoặc ngón tay) trên trang để vẽ khung che. Bấm vào khung để chỉnh cỡ hoặc xoá.')
                : t('Đang tắt chế độ vẽ — cuộn trang thoải mái trên điện thoại.')}
            </Typography>
            <Box sx={{ width: '100%', maxWidth: info && info.width > info.height ? 900 : 640 }}>
              {info ? (
                <BoxEditor
                  variant="redact"
                  url={info.url}
                  aspect={info.width / info.height}
                  rects={boxes[current] ?? []}
                  onChange={(list) => setPageBoxes(current, list)}
                  drawEnabled={draw && !locked}
                  alt={t('Trang {n}', { n: current + 1 })}
                />
              ) : (
                <LinearProgress />
              )}
            </Box>
            {pdf.pageCount > 1 && (
              <Pagination
                count={pdf.pageCount}
                page={current + 1}
                onChange={(_, p) => setCurrent(p - 1)}
                siblingCount={0}
                size="small"
              />
            )}
            {marked.length > 0 && (
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignSelf: 'stretch' }}>
                <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center' }}>
                  {t('Trang có vùng che:')}
                </Typography>
                {marked.map((m) => (
                  <Chip
                    key={m.i}
                    size="small"
                    color={m.i === current ? 'primary' : 'default'}
                    label={t('Trang {n} ({count})', { n: m.i + 1, count: m.n })}
                    onClick={() => setCurrent(m.i)}
                  />
                ))}
              </Stack>
            )}
          </Stack>
        </Section>
      )}

      {pdf && (
        <Stack spacing={2}>
          <Alert severity="warning">
            {t(
              'Để xoá thật nội dung bị che, mỗi trang có vùng che được chuyển thành ảnh: chữ trên trang đó không còn chọn hay tìm được, file có thể nặng hơn. Các trang khác giữ nguyên. Mục lục (bookmark) và file đính kèm không bị thay đổi — hãy kiểm tra nếu chúng chứa thông tin cần che.',
            )}
          </Alert>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            <TextField
              select
              size="small"
              label={t('Độ nét trang bị che')}
              value={dpi}
              disabled={locked}
              onChange={(e) => setDpi(Number(e.target.value))}
              sx={{ minWidth: 200 }}
            >
              {DPIS.map((d) => (
                <MenuItem key={d} value={d}>
                  {d} DPI
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={<Checkbox checked={stripMeta} disabled={locked} onChange={(e) => setStripMeta(e.target.checked)} />}
              label={t('Xoá luôn thông tin tài liệu (tiêu đề, tác giả…)')}
            />
          </Stack>
        </Stack>
      )}

      {busy && <LinearProgress variant="determinate" value={progress} />}
      {error && <Alert severity="error">{t('Không che được. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="contained" size="large" disabled={locked || marked.length === 0} onClick={save}>
            {t('Che {hits} vùng và lưu PDF', { hits: total })}
          </Button>
          {marked.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('Chưa có vùng che nào.')}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
