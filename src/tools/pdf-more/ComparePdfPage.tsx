import { Fragment, useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { errorMessage, type LoadedPdf } from '../pdf/lib.ts'
import { SinglePdfInput } from '../pdf/parts.tsx'
import { StatGrid } from '../text/ui.tsx'
import { diffText, sideBySide, type DiffOptions, type InlinePart, type SideRow } from '../text/textDiff.ts'
import { pixelDiff } from './compare.ts'
import { canvasBlob, openPdfjs, pageText, renderToCanvas } from './pdfjs.ts'
import { locale, t } from '../../i18n/index.ts'

const nf = new Intl.NumberFormat(locale())
const CONTEXT = 1
const VISUAL_WIDTH = 1000

const COLORS = {
  delete: { bg: 'rgba(244, 67, 54, 0.12)', mark: 'rgba(244, 67, 54, 0.35)' },
  insert: { bg: 'rgba(76, 175, 80, 0.14)', mark: 'rgba(76, 175, 80, 0.4)' },
} as const

/** Chữ từng trang của một PDF (null = đang đọc). */
function usePageTexts(pdf: LoadedPdf | null): { texts: string[] | null; error: string } {
  const [state, setState] = useState<{ pdf: LoadedPdf | null; texts: string[] | null; error: string }>({
    pdf: null,
    texts: null,
    error: '',
  })
  useEffect(() => {
    if (!pdf) return
    let cancelled = false
    void (async () => {
      const { doc, close } = await openPdfjs(pdf.bytes)
      try {
        const texts: string[] = []
        for (let i = 1; i <= doc.numPages && !cancelled; i++) {
          const page = await doc.getPage(i)
          texts.push(await pageText(page))
          page.cleanup()
        }
        if (!cancelled) setState({ pdf, texts, error: '' })
      } finally {
        close()
      }
    })().catch((e) => !cancelled && setState({ pdf, texts: [], error: errorMessage(e) }))
    return () => {
      cancelled = true
    }
  }, [pdf])
  return pdf && state.pdf === pdf ? state : { texts: null, error: '' }
}

function Inline({ cell }: { cell: NonNullable<SideRow['left'] | SideRow['right']> }) {
  if (!cell.parts || cell.kind === 'equal') return <>{cell.text || ' '}</>
  const kind = cell.kind
  return (
    <>
      {cell.parts.map((p: InlinePart, i) =>
        p.changed ? (
          <Box key={i} component="span" sx={{ bgcolor: COLORS[kind].mark, borderRadius: 0.5 }}>
            {p.text}
          </Box>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

const cellSx = {
  fontFamily: MONO,
  fontSize: '0.8125rem',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  px: 1,
  py: 0.25,
  minWidth: 0,
} as const

/** Bảng hai cột A | B cho một trang, ẩn bớt dòng giống nhau. */
function PageDiff({ rows }: { rows: SideRow[] }) {
  const changed = (r: SideRow) => r.left?.kind !== 'equal' || r.right?.kind !== 'equal'
  const keep = rows.map(() => false)
  rows.forEach((r, i) => {
    if (!changed(r)) return
    for (let k = Math.max(0, i - CONTEXT); k <= Math.min(rows.length - 1, i + CONTEXT); k++) keep[k] = true
  })
  // Gộp mỗi đoạn dòng giống nhau bị ẩn thành một dấu ⋯
  const items: (SideRow | null)[] = []
  rows.forEach((r, i) => {
    if (keep[i]) items.push(r)
    else if (items[items.length - 1] !== null) items.push(null)
  })
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: 1, borderColor: 'divider', borderRadius: 1 }}>
      {items.map((r, i) => {
        if (!r) {
          return (
            <Box key={i} sx={{ gridColumn: '1 / -1', textAlign: 'center', color: 'text.disabled', fontSize: '0.75rem', py: 0.25, bgcolor: 'action.hover' }}>
              ⋯
            </Box>
          )
        }
        return (
          <Fragment key={i}>
            <Box
              sx={{
                ...cellSx,
                borderInlineEnd: 1,
                borderColor: 'divider',
                bgcolor: r.left?.kind === 'delete' ? COLORS.delete.bg : r.left ? 'transparent' : 'action.hover',
              }}
            >
              {r.left && <Inline cell={r.left} />}
            </Box>
            <Box sx={{ ...cellSx, bgcolor: r.right?.kind === 'insert' ? COLORS.insert.bg : r.right ? 'transparent' : 'action.hover' }}>
              {r.right && <Inline cell={r.right} />}
            </Box>
          </Fragment>
        )
      })}
    </Box>
  )
}

function TextCompare({ a, b, opts }: { a: string[]; b: string[]; opts: DiffOptions }) {
  const [onlyChanged, setOnlyChanged] = useState(true)
  const pages = useMemo(
    () =>
      Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
        const res = diffText(a[i] ?? '', b[i] ?? '', opts)
        return { i, res, rows: sideBySide(res.rows), missing: i >= a.length ? 'a' : i >= b.length ? 'b' : null }
      }),
    [a, b, opts],
  )
  const changedPages = pages.filter((p) => p.res.added + p.res.removed > 0)
  const added = pages.reduce((n, p) => n + p.res.added, 0)
  const removed = pages.reduce((n, p) => n + p.res.removed, 0)
  const noText = a.every((s) => !s.trim()) && b.every((s) => !s.trim())
  const shown = onlyChanged ? changedPages : pages

  if (noText) {
    return (
      <Alert severity="info">
        {t('Không đọc được chữ trong cả hai PDF (có thể là bản scan). Hãy dùng thẻ “So sánh hình ảnh”, hoặc OCR trước.')}
      </Alert>
    )
  }

  return (
    <Stack spacing={2}>
      <StatGrid
        min={130}
        items={[
          { label: t('Trang khác nhau'), value: `${nf.format(changedPages.length)}/${nf.format(pages.length)}`, primary: changedPages.length > 0 },
          { label: t('Dòng thêm'), value: nf.format(added) },
          { label: t('Dòng bỏ'), value: nf.format(removed) },
        ]}
      />
      {a.length !== b.length && (
        <Alert severity="warning">
          {t('Hai file có số trang khác nhau ({a} và {b}) — các trang được so theo thứ tự.', { a: a.length, b: b.length })}
        </Alert>
      )}
      <FormControlLabel
        control={<Checkbox checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />}
        label={t('Chỉ hiện trang khác nhau')}
      />
      {changedPages.length === 0 && <Alert severity="success">{t('Chữ trong hai file giống hệt nhau.')}</Alert>}
      {shown.map((p) => (
        <Box key={p.i}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.75, flexWrap: 'wrap' }}>
            <Typography variant="subtitle2">{t('Trang {n}', { n: p.i + 1 })}</Typography>
            {p.missing === 'a' && <Chip size="small" color="success" label={t('chỉ có trong B')} />}
            {p.missing === 'b' && <Chip size="small" color="error" label={t('chỉ có trong A')} />}
            {!p.missing && p.res.added + p.res.removed === 0 && <Chip size="small" label={t('giống nhau')} />}
            {!p.missing && p.res.added + p.res.removed > 0 && (
              <Typography variant="body2" color="text.secondary">
                +{nf.format(p.res.added)} / −{nf.format(p.res.removed)}
              </Typography>
            )}
          </Stack>
          {p.rows.length > 0 && (p.res.added + p.res.removed > 0 || !onlyChanged) && <PageDiff rows={p.rows} />}
        </Box>
      ))}
    </Stack>
  )
}

type View = 'diff' | 'side' | 'overlay'

function VisualCompare({ a, b }: { a: LoadedPdf; b: LoadedPdf }) {
  const [pageA, setPageA] = useState(1)
  const [pageB, setPageB] = useState(1)
  const [view, setView] = useState<View>('diff')
  const [opacity, setOpacity] = useState(50)
  const [result, setResult] = useState<{ key: string; a: string; b: string; diff: string; ratio: number } | null>(null)
  const [error, setError] = useState('')
  const key = `${pageA}:${pageB}`

  useEffect(() => {
    let cancelled = false
    const made: string[] = []
    void (async () => {
      const render = async (pdf: LoadedPdf, n: number) => {
        const { doc, close } = await openPdfjs(pdf.bytes)
        try {
          const page = await doc.getPage(n)
          return await renderToCanvas(page, VISUAL_WIDTH / page.getViewport({ scale: 1 }).width)
        } finally {
          close()
        }
      }
      const [ca, cb] = await Promise.all([render(a, pageA), render(b, pageB)])
      try {
        const ia = ca.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, ca.width, ca.height)
        const ib = cb.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, cb.width, cb.height)
        const d = pixelDiff(ia, ib)
        const cd = document.createElement('canvas')
        cd.width = d.width
        cd.height = d.height
        cd.getContext('2d')!.putImageData(new ImageData(d.data, d.width, d.height), 0, 0)
        const [ua, ub, ud] = await Promise.all([canvasBlob(ca, 'image/png'), canvasBlob(cb, 'image/png'), canvasBlob(cd, 'image/png')]).then(
          (blobs) => blobs.map((x) => URL.createObjectURL(x)),
        )
        made.push(ua, ub, ud)
        cd.width = cd.height = 0
        if (!cancelled) setResult({ key, a: ua, b: ub, diff: ud, ratio: d.changed / (d.width * d.height) })
      } finally {
        ca.width = ca.height = cb.width = cb.height = 0
      }
    })().catch((e) => !cancelled && setError(errorMessage(e)))
    return () => {
      cancelled = true
      made.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [a, b, pageA, pageB, key])

  const ready = result && result.key === key
  const pageSelect = (label: string, value: number, count: number, onChange: (n: number) => void) => (
    <TextField select size="small" label={label} value={value} onChange={(e) => onChange(Number(e.target.value))} sx={{ minWidth: 130 }}>
      {Array.from({ length: count }, (_, i) => (
        <MenuItem key={i} value={i + 1}>
          {t('Trang {n}', { n: i + 1 })}
        </MenuItem>
      ))}
    </TextField>
  )

  const img = (src: string, label: string) => (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Box component="img" src={src} alt={label} sx={{ width: '100%', display: 'block', boxShadow: 2, bgcolor: '#fff' }} />
    </Box>
  )

  return (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        {pageSelect(t('Trang của A'), pageA, a.pageCount, (n) => {
          setPageA(n)
          if (n <= b.pageCount) setPageB(n)
        })}
        {pageSelect(t('Trang của B'), pageB, b.pageCount, setPageB)}
        <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, v: View | null) => v && setView(v)}>
          <ToggleButton value="diff">{t('Tô chỗ khác')}</ToggleButton>
          <ToggleButton value="side">{t('Cạnh nhau')}</ToggleButton>
          <ToggleButton value="overlay">{t('Chồng lớp')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!ready && !error && <LinearProgress />}
      {ready && (
        <>
          <Typography variant="body2" color="text.secondary">
            {result.ratio === 0
              ? t('Hai trang trông giống hệt nhau.')
              : t('{percent}% điểm ảnh khác nhau. Đỏ: có ở A nhưng đổi/mất ở B · Xanh lá: mới có ở B.', {
                  percent: new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(result.ratio * 100),
                })}
          </Typography>
          {view === 'diff' && <Box sx={{ maxWidth: 760, width: '100%', mx: 'auto' }}>{img(result.diff, t('Chỗ khác nhau'))}</Box>}
          {view === 'side' && (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              {img(result.a, t('A · trang {n}', { n: pageA }))}
              {img(result.b, t('B · trang {n}', { n: pageB }))}
            </Box>
          )}
          {view === 'overlay' && (
            <Box sx={{ maxWidth: 760, width: '100%', mx: 'auto' }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography variant="body2">A</Typography>
                <Slider value={opacity} onChange={(_, v) => setOpacity(v as number)} aria-label={t('Độ hiện của B')} />
                <Typography variant="body2">B</Typography>
              </Stack>
              <Box sx={{ position: 'relative', boxShadow: 2, bgcolor: '#fff' }}>
                <Box component="img" src={result.a} alt="A" sx={{ width: '100%', display: 'block' }} />
                <Box
                  component="img"
                  src={result.b}
                  alt="B"
                  sx={{ position: 'absolute', left: 0, top: 0, width: '100%', opacity: opacity / 100 }}
                />
              </Box>
            </Box>
          )}
        </>
      )}
    </Stack>
  )
}

export default function ComparePdfPage() {
  const [a, setA] = useState<LoadedPdf | null>(null)
  const [b, setB] = useState<LoadedPdf | null>(null)
  const [tab, setTab] = useState<'text' | 'visual'>('text')
  /** Tăng mỗi lần đổi file để dựng lại phần so sánh hình ảnh từ đầu */
  const [version, setVersion] = useState(0)
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(true)
  const [ignoreCase, setIgnoreCase] = useState(false)
  const ta = usePageTexts(a)
  const tb = usePageTexts(b)
  const opts = useMemo(() => ({ ignoreWhitespace, ignoreCase }), [ignoreWhitespace, ignoreCase])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('So sánh PDF')}
        description={t(
          'Tìm chỗ khác nhau giữa hai phiên bản PDF: so chữ từng trang (dòng thêm, bỏ, từ bị sửa) và so hình ảnh một trang để thấy cả thay đổi về bố cục, hình vẽ.',
        )}
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('A — bản cũ')}
          </Typography>
          <SinglePdfInput
            pdf={a}
            onChange={(p) => {
              setA(p)
              setVersion((v) => v + 1)
            }}
          />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('B — bản mới')}
          </Typography>
          <SinglePdfInput
            pdf={b}
            onChange={(p) => {
              setB(p)
              setVersion((v) => v + 1)
            }}
          />
        </Box>
      </Box>

      {a && b && (
        <Section>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tab value="text" label={t('So sánh chữ')} />
            <Tab value="visual" label={t('So sánh hình ảnh')} />
          </Tabs>
          {tab === 'text' ? (
            <Stack spacing={2}>
              <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
                <FormControlLabel
                  control={<Checkbox checked={ignoreWhitespace} onChange={(e) => setIgnoreWhitespace(e.target.checked)} />}
                  label={t('Bỏ qua khoảng trắng')}
                />
                <FormControlLabel
                  control={<Checkbox checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />}
                  label={t('Bỏ qua hoa thường')}
                />
              </Stack>
              {(ta.error || tb.error) && <Alert severity="error">{ta.error || tb.error}</Alert>}
              {ta.texts && tb.texts ? (
                <TextCompare a={ta.texts} b={tb.texts} opts={opts} />
              ) : (
                <Stack spacing={1}>
                  <LinearProgress />
                  <Typography variant="body2" color="text.secondary">
                    {t('Đang đọc chữ trong hai file…')}
                  </Typography>
                </Stack>
              )}
            </Stack>
          ) : (
            <VisualCompare key={version} a={a} b={b} />
          )}
        </Section>
      )}
    </Stack>
  )
}
