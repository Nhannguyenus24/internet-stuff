import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Select from '@mui/material/Select'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, openPdf, parseRanges, pdfBlob, pickPages, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { renderPdfPage } from '../pdf/thumbs.ts'
import { t } from '../../i18n/index.ts'
import { ColorPicker } from './Inspector.tsx'
import { applyPageNumbers, formatNumber, type NumberPosition, type PageNumberOptions } from './pageNumbers.ts'

const POSITIONS: { id: NumberPosition; label: string }[] = [
  { id: 'tl', label: t('Trên, bên trái') },
  { id: 'tc', label: t('Trên, ở giữa') },
  { id: 'tr', label: t('Trên, bên phải') },
  { id: 'bl', label: t('Dưới, bên trái') },
  { id: 'bc', label: t('Dưới, ở giữa') },
  { id: 'br', label: t('Dưới, bên phải') },
]

const CUSTOM = '__custom__'
const TEMPLATES = ['{n}', '{n} / {total}', t('Trang {n} / {total}'), t('Trang {n}'), '- {n} -', 'Page {n} of {total}']

export default function PageNumbersPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [position, setPosition] = useState<NumberPosition>('bc')
  const [preset, setPreset] = useState(TEMPLATES[0])
  const [custom, setCustom] = useState(() => t('Trang {n} / {total}'))
  const [start, setStart] = useState(1)
  const [rangeText, setRangeText] = useState('')
  const [fontSize, setFontSize] = useState(11)
  const [margin, setMargin] = useState(28)
  const [color, setColor] = useState('#000000')
  const [bold, setBold] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState('')

  const template = preset === CUSTOM ? custom : preset
  const range = pdf && rangeText.trim() !== '' ? parseRanges(rangeText, pdf.pageCount) : null
  const rangeError = range?.error
  const indices = pdf
    ? range && !range.error
      ? [...new Set(range.groups.flat())].sort((a, b) => a - b)
      : Array.from({ length: pdf.pageCount }, (_, i) => i)
    : []
  const options: PageNumberOptions = { position, template, start, fontSize, margin, color, bold }
  const total = start + indices.length - 1
  const optionsKey = JSON.stringify(options)

  // Kết quả chỉ hiện khi vẫn đúng với file và thiết lập hiện tại
  const resultKey = pdf ? `${pdf.file.name}|${pdf.file.size}|${optionsKey}|${rangeText}` : ''
  const [doneKey, setDoneKey] = useState('')
  const shownOutput = output && doneKey === resultKey ? output : null
  const shownError = error && doneKey === resultKey ? error : ''

  // Xem trước trang đầu tiên được đánh số
  const firstPage = indices[0] ?? 0
  const [sample, setSample] = useState<{ pdf: LoadedPdf; page: number; bytes: Uint8Array } | null>(null)
  useEffect(() => {
    if (!pdf) return
    let alive = true
    pickPages(pdf.bytes, [firstPage]).then(
      (bytes) => alive && setSample({ pdf, page: firstPage, bytes }),
      () => {},
    )
    return () => {
      alive = false
    }
  }, [pdf, firstPage])
  const previewUrl = useRef<string | null>(null)
  useEffect(() => {
    if (!pdf || !sample || sample.pdf !== pdf) return
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const doc = await openPdf(sample.bytes)
        const o = JSON.parse(optionsKey) as PageNumberOptions
        await applyPageNumbers(doc, [0], { ...o, template: o.template.replace(/\{total\}/g, String(total)) })
        const blob = await renderPdfPage(await doc.save(), 1, 900)
        if (!alive) return
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current)
        previewUrl.current = URL.createObjectURL(blob)
        setPreview(previewUrl.current)
        setPreviewError('')
      } catch (e) {
        if (alive) setPreviewError(errorMessage(e))
      }
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [pdf, sample, optionsKey, total])
  useEffect(() => () => void (previewUrl.current && URL.revokeObjectURL(previewUrl.current)), [])

  const apply = async () => {
    if (!pdf || indices.length === 0) return
    setBusy(true)
    setError('')
    setOutput(null)
    setDoneKey(resultKey)
    try {
      const doc = await openPdf(pdf.bytes)
      await applyPageNumbers(doc, indices, options)
      setOutput({
        name: `${baseName(pdf.file.name)}-danh-so.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: t('đã đánh số {count} trang', { count: indices.length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const templateLabel = (tpl: string) => `${formatNumber(tpl, start, Math.max(total, start))}`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đánh số trang PDF')}
        description={t('Thêm số trang vào PDF: chọn vị trí, kiểu số, số bắt đầu và các trang cần đánh số.')}
        note={t('Xử lý ngay trên máy bạn — file không được tải lên đâu cả.')}
      />
      <SinglePdfInput pdf={pdf} onChange={setPdf} disabled={busy} />
      {pdf && (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
            alignItems: 'start',
          }}
        >
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                  {t('Vị trí')}
                </Typography>
                <Box
                  role="radiogroup"
                  aria-label={t('Vị trí')}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gridTemplateRows: '48px 56px 48px',
                    gap: 1,
                    maxWidth: 300,
                    p: 1,
                    border: 2,
                    borderColor: 'divider',
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                  }}
                >
                  {POSITIONS.map((p, i) => (
                    <ButtonBase
                      key={p.id}
                      role="radio"
                      aria-checked={position === p.id}
                      aria-label={p.label}
                      title={p.label}
                      onClick={() => setPosition(p.id)}
                      sx={{
                        gridRow: i < 3 ? 1 : 3,
                        gridColumn: (i % 3) + 1,
                        borderRadius: 1.5,
                        border: 2,
                        borderColor: position === p.id ? 'primary.main' : 'divider',
                        bgcolor: position === p.id ? 'primary.main' : 'transparent',
                        color: position === p.id ? 'primary.contrastText' : 'text.secondary',
                        fontWeight: 700,
                        fontSize: '1rem',
                      }}
                    >
                      1
                    </ButtonBase>
                  ))}
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {POSITIONS.find((p) => p.id === position)?.label}
                </Typography>
              </Box>
              <FormControl fullWidth>
                <InputLabel id="pn-format">{t('Kiểu số trang')}</InputLabel>
                <Select labelId="pn-format" label={t('Kiểu số trang')} value={preset} onChange={(e) => setPreset(e.target.value)}>
                  {TEMPLATES.map((tpl) => (
                    <MenuItem key={tpl} value={tpl}>
                      {templateLabel(tpl)}
                    </MenuItem>
                  ))}
                  <MenuItem value={CUSTOM}>{t('Tự nhập…')}</MenuItem>
                </Select>
              </FormControl>
              {preset === CUSTOM && (
                <TextField
                  label={t('Mẫu số trang')}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  helperText={t('{n} là số trang, {total} là tổng số trang.')}
                  fullWidth
                />
              )}
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' } }}>
                <TextField
                  label={t('Bắt đầu từ số')}
                  type="number"
                  value={start}
                  onChange={(e) => setStart(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  slotProps={{ htmlInput: { min: 0 } }}
                  fullWidth
                />
                <TextField
                  label={t('Cỡ chữ')}
                  type="number"
                  value={fontSize}
                  onChange={(e) => setFontSize(Math.min(72, Math.max(5, Number(e.target.value) || 11)))}
                  slotProps={{ htmlInput: { min: 5, max: 72 } }}
                  fullWidth
                />
                <TextField
                  label={t('Cách mép (pt)')}
                  type="number"
                  value={margin}
                  onChange={(e) => setMargin(Math.min(200, Math.max(0, Number(e.target.value) || 0)))}
                  slotProps={{ htmlInput: { min: 0, max: 200 } }}
                  fullWidth
                />
              </Box>
              <TextField
                label={t('Trang cần đánh số')}
                placeholder={t('vd 2-{n}', { n: pdf.pageCount })}
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                error={!!rangeError}
                helperText={rangeError ?? t('Để trống = tất cả. Gõ “2-” để bỏ qua trang bìa.')}
                fullWidth
              />
              <ColorPicker label={t('Màu chữ')} value={color} onChange={setColor} />
              <FormControlLabel control={<Switch checked={bold} onChange={(e) => setBold(e.target.checked)} />} label={t('Chữ đậm')} />
              <Button
                variant="contained"
                size="large"
                startIcon={<FormatListNumberedIcon />}
                disabled={busy || !!rangeError || !template.trim()}
                onClick={apply}
              >
                {t('Đánh số {count} trang', { count: indices.length })}
              </Button>
              {busy && <LinearProgress />}
              {shownError && <Alert severity="error">{shownError}</Alert>}
              {shownOutput && <ResultCard output={shownOutput} />}
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
              {t('Xem trước trang {n}', { n: firstPage + 1 })}
            </Typography>
            {previewError ? (
              <Alert severity="error">{previewError}</Alert>
            ) : preview ? (
              <Box
                component="img"
                src={preview}
                alt={t('Xem trước')}
                sx={{ width: '100%', display: 'block', boxShadow: 2, bgcolor: '#fff' }}
              />
            ) : (
              <Skeleton variant="rectangular" height={420} />
            )}
          </Paper>
        </Box>
      )}
    </Stack>
  )
}
