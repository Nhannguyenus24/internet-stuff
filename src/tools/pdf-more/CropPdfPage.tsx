import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Pagination from '@mui/material/Pagination'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { PDFName } from 'pdf-lib'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, openPdf, parseRanges, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { usePages } from '../pdf-edit/usePages.ts'
import BoxEditor from './BoxEditor.tsx'
import { mmToPt, normToUser, ptToMm, type NormRect } from './geom.ts'
import { openPdfjs, renderToCanvas } from './pdfjs.ts'
import { contentBounds, pad } from './trim.ts'
import { t } from '../../i18n/index.ts'

type Mode = 'manual' | 'auto'
type Scope = 'all' | 'current' | 'range'

const DEFAULT_RECT: NormRect = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 }
/** Bề rộng (px) khi dựng trang để dò lề trắng */
const TRIM_WIDTH = 600

const round1 = (n: number) => Math.round(n * 10) / 10

/** Bốn ô nhập lề (mm) đồng bộ với khung trên trang đang xem. */
function MarginFields({
  rect,
  width,
  height,
  onChange,
  disabled,
}: {
  rect: NormRect
  width: number
  height: number
  onChange: (r: NormRect) => void
  disabled?: boolean
}) {
  const W = ptToMm(width)
  const H = ptToMm(height)
  const m = {
    top: rect.y * H,
    bottom: (1 - rect.y - rect.h) * H,
    left: rect.x * W,
    right: (1 - rect.x - rect.w) * W,
  }
  const set = (side: keyof typeof m, raw: string) => {
    const v = Math.max(0, Number(raw.replace(',', '.')) || 0)
    const next = { ...m, [side]: v }
    // Giữ lại ít nhất 5 mm mỗi chiều
    if (next.left + next.right > W - 5 || next.top + next.bottom > H - 5) return
    onChange({ x: next.left / W, y: next.top / H, w: (W - next.left - next.right) / W, h: (H - next.top - next.bottom) / H })
  }
  const fields: { side: keyof typeof m; label: string }[] = [
    { side: 'top', label: t('Lề trên') },
    { side: 'bottom', label: t('Lề dưới') },
    { side: 'left', label: t('Lề trái') },
    { side: 'right', label: t('Lề phải') },
  ]
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
      {fields.map((f) => (
        <TextField
          key={f.side}
          size="small"
          type="number"
          label={f.label}
          disabled={disabled}
          value={round1(m[f.side])}
          onChange={(e) => set(f.side, e.target.value)}
          slotProps={{
            htmlInput: { min: 0, step: 1 },
            input: { endAdornment: <InputAdornment position="end">mm</InputAdornment> },
          }}
        />
      ))}
    </Box>
  )
}

export default function CropPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [current, setCurrent] = useState(0)
  const [mode, setMode] = useState<Mode>('manual')
  const [rect, setRect] = useState<NormRect>(DEFAULT_RECT)
  const [scope, setScope] = useState<Scope>('all')
  const [range, setRange] = useState('')
  const [padMm, setPadMm] = useState(5)
  /** Khung tự tìm cho từng trang; null = trang trắng (giữ nguyên) */
  const [auto, setAuto] = useState<(NormRect | null)[] | null>(null)
  const [detecting, setDetecting] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const cancelRef = useRef(false)
  const pages = usePages(pdf, 900)

  const parsed = pdf && scope === 'range' ? parseRanges(range, pdf.pageCount) : null
  const targets: number[] = !pdf
    ? []
    : scope === 'all'
      ? Array.from({ length: pdf.pageCount }, (_, i) => i)
      : scope === 'current'
        ? [current]
        : [...new Set(parsed?.groups.flat() ?? [])].sort((a, b) => a - b)

  const clear = () => {
    setOutput(null)
    setError('')
  }

  const detect = async () => {
    if (!pdf) return
    cancelRef.current = false
    setDetecting(1)
    clear()
    const found: (NormRect | null)[] = Array.from({ length: pdf.pageCount }, () => null)
    try {
      const { doc, close } = await openPdfjs(pdf.bytes)
      try {
        for (let i = 0; i < pdf.pageCount && !cancelRef.current; i++) {
          setDetecting(i + 1)
          const page = await doc.getPage(i + 1)
          const vp = page.getViewport({ scale: 1 })
          const canvas = await renderToCanvas(page, TRIM_WIDTH / vp.width)
          try {
            const ctx = canvas.getContext('2d', { willReadFrequently: true })!
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const b = contentBounds(img.data, canvas.width, canvas.height)
            const p = mmToPt(padMm)
            found[i] = b && pad(b, p / vp.width, p / vp.height)
          } finally {
            canvas.width = canvas.height = 0
            page.cleanup()
          }
        }
      } finally {
        close()
      }
      if (!cancelRef.current) setAuto(found)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setDetecting(0)
    }
  }

  const save = async () => {
    if (!pdf) return
    setBusy(true)
    clear()
    try {
      const doc = await openPdf(pdf.bytes)
      let changed = 0
      for (const i of targets) {
        const r = mode === 'manual' ? rect : auto?.[i]
        if (!r || r.w <= 0 || r.h <= 0) continue
        const page = doc.getPage(i)
        const box = normToUser(page, r)
        if (box.width < 1 || box.height < 1) continue
        page.setMediaBox(box.x, box.y, box.width, box.height)
        page.setCropBox(box.x, box.y, box.width, box.height)
        // Các khung in ấn cũ có thể nằm ngoài vùng mới — bỏ đi cho thống nhất
        for (const key of ['TrimBox', 'BleedBox', 'ArtBox']) page.node.delete(PDFName.of(key))
        changed++
      }
      if (changed === 0) throw new Error(t('Không có trang nào để cắt.'))
      setOutput({
        name: `${baseName(pdf.file.name)}-cat-le.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: t('đã cắt {count} trang', { count: changed }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const info = pages[current]
  const shownRect = mode === 'manual' ? rect : auto?.[current]
  const locked = busy || detecting > 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Cắt lề PDF')}
        description={t(
          'Kéo khung trên trang để chọn vùng giữ lại, hoặc để công cụ tự cắt hết lề trắng. Áp dụng cho mọi trang hay chỉ trang chọn — chữ và hình vẫn giữ dạng vector.',
        )}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={locked}
        onChange={(p) => {
          setPdf(p)
          setCurrent(0)
          setRect(DEFAULT_RECT)
          setAuto(null)
          clear()
        }}
      />

      {pdf && (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.25fr) minmax(280px, 1fr)' },
            alignItems: 'start',
          }}
        >
          <Stack spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Box sx={{ width: '100%', maxWidth: info && info.width > info.height ? 720 : 520 }}>
              {info ? (
                shownRect ? (
                  <BoxEditor
                    variant="crop"
                    url={info.url}
                    aspect={info.width / info.height}
                    rects={[shownRect]}
                    alt={t('Trang {n}', { n: current + 1 })}
                    drawEnabled={!locked}
                    onChange={([r]) => {
                      if (!r) return
                      clear()
                      if (mode === 'manual') setRect(r)
                      else setAuto((list) => list && list.map((x, i) => (i === current ? r : x)))
                    }}
                  />
                ) : (
                  <Box sx={{ position: 'relative' }}>
                    <Box component="img" src={info.url} alt="" sx={{ width: '100%', display: 'block', boxShadow: 2 }} />
                    {mode === 'auto' && auto && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        {t('Trang trắng — giữ nguyên.')}
                      </Typography>
                    )}
                  </Box>
                )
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
          </Stack>

          <Stack spacing={2.5}>
            <Section title={t('Cách cắt')}>
              <Stack spacing={2}>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  value={mode}
                  disabled={locked}
                  onChange={(_, v: Mode | null) => {
                    if (!v) return
                    setMode(v)
                    clear()
                  }}
                >
                  <ToggleButton value="manual">{t('Tự chọn vùng')}</ToggleButton>
                  <ToggleButton value="auto">{t('Tự cắt lề trắng')}</ToggleButton>
                </ToggleButtonGroup>
                {mode === 'manual' ? (
                  <>
                    <Typography variant="body2" color="text.secondary">
                      {t('Kéo khung hoặc các góc của khung trên trang. Phần tối bên ngoài sẽ bị cắt bỏ.')}
                    </Typography>
                    {info && (
                      <MarginFields rect={rect} width={info.width} height={info.height} onChange={setRect} disabled={locked} />
                    )}
                    <Button size="small" color="inherit" disabled={locked} onClick={() => setRect(DEFAULT_RECT)} sx={{ alignSelf: 'flex-start' }}>
                      {t('Đặt lại khung')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary">
                      {t('Tìm phần có nội dung trên từng trang rồi cắt sát, chừa thêm một khoảng lề. Có thể chỉnh lại khung của từng trang sau khi tìm.')}
                    </Typography>
                    <TextField
                      size="small"
                      type="number"
                      label={t('Chừa lề')}
                      value={padMm}
                      disabled={locked}
                      onChange={(e) => {
                        setPadMm(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
                        setAuto(null)
                      }}
                      slotProps={{
                        htmlInput: { min: 0, max: 50, step: 1 },
                        input: { endAdornment: <InputAdornment position="end">mm</InputAdornment> },
                      }}
                      sx={{ maxWidth: 180 }}
                    />
                    {detecting > 0 ? (
                      <Stack spacing={1}>
                        <LinearProgress variant="determinate" value={(detecting / pdf.pageCount) * 100} />
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                            {t('Đang dò trang {page}/{total}…', { page: detecting, total: pdf.pageCount })}
                          </Typography>
                          <Button size="small" color="inherit" onClick={() => (cancelRef.current = true)}>
                            {t('Dừng')}
                          </Button>
                        </Stack>
                      </Stack>
                    ) : (
                      <Button variant="outlined" disabled={busy} onClick={detect} sx={{ alignSelf: 'flex-start' }}>
                        {auto ? t('Tìm lại lề trắng') : t('Tìm lề trắng')}
                      </Button>
                    )}
                  </>
                )}
              </Stack>
            </Section>

            <Section title={t('Áp dụng cho')}>
              <RadioGroup value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
                <FormControlLabel value="all" disabled={locked} control={<Radio size="small" />} label={t('Tất cả trang')} />
                <FormControlLabel
                  value="current"
                  disabled={locked}
                  control={<Radio size="small" />}
                  label={t('Chỉ trang đang xem ({n})', { n: current + 1 })}
                />
                <FormControlLabel value="range" disabled={locked} control={<Radio size="small" />} label={t('Các trang')} />
              </RadioGroup>
              {scope === 'range' && (
                <TextField
                  size="small"
                  fullWidth
                  value={range}
                  disabled={locked}
                  placeholder={t('vd 1-3, 5, 8-10')}
                  onChange={(e) => setRange(e.target.value)}
                  error={!!range && !!parsed?.error}
                  helperText={range ? parsed?.error : undefined}
                  sx={{ mt: 1 }}
                />
              )}
            </Section>
          </Stack>
        </Box>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không cắt được. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="contained"
            size="large"
            disabled={locked || targets.length === 0 || (mode === 'auto' && !auto)}
            onClick={save}
          >
            {t('Cắt {count} trang', { count: targets.length })}
          </Button>
          {mode === 'auto' && !auto && (
            <Typography variant="body2" color="text.secondary">
              {t('Bấm “Tìm lề trắng” trước.')}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
