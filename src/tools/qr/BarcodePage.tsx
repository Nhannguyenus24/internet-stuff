import { useEffect, useMemo, useRef, useState } from 'react'
import JsBarcode from 'jsbarcode'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob, downloadText } from '../../lib/download.ts'
import { FORMATS, validateBarcode } from './barcode.ts'
import { MONO } from '../../theme.ts'

export default function BarcodePage() {
  const [formatId, setFormatId] = useState(FORMATS[0].id)
  const [value, setValue] = useState(FORMATS[0].example)
  const [barWidth, setBarWidth] = useState(2)
  const [height, setHeight] = useState(100)
  const [showText, setShowText] = useState(true)
  const svgRef = useRef<SVGSVGElement>(null)

  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]
  const invalid = validateBarcode(format, value)

  const options = useMemo(
    () => (scale: number) => ({
      format: format.id,
      width: barWidth * scale,
      height: height * scale,
      displayValue: showText,
      fontSize: 18 * scale,
      textMargin: 4 * scale,
      margin: 12 * scale,
      background: '#ffffff',
      lineColor: '#000000',
    }),
    [format.id, barWidth, height, showText],
  )

  // Thử dựng trên một <svg> rời để biết JsBarcode có chấp nhận nội dung không (ngoài phần tự kiểm tra ở trên)
  const renderError = useMemo(() => {
    if (invalid) return ''
    try {
      let ok = true
      JsBarcode(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), value, {
        ...options(1),
        valid: (v: boolean) => (ok = v),
      })
      return ok ? '' : t('Nội dung không hợp lệ với định dạng này.')
    } catch (e) {
      return e instanceof Error ? e.message : String(e)
    }
  }, [invalid, value, options])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    if (invalid || renderError) svg.replaceChildren()
    else JsBarcode(svg, value, options(1))
  }, [value, options, invalid, renderError])

  const problem = invalid ?? (renderError || null)

  const downloadSvg = () => {
    const svg = svgRef.current
    if (!svg) return
    // Bản sao sạch: bỏ các thuộc tính chỉ dùng cho giao diện của trang này
    const clone = svg.cloneNode(true) as SVGSVGElement
    for (const attr of ['data-testid', 'style', 'role', 'aria-label']) clone.removeAttribute(attr)
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    const xml = new XMLSerializer().serializeToString(clone)
    downloadText(xml, `barcode-${format.id.toLowerCase()}.svg`, 'image/svg+xml')
  }

  const downloadPng = () => {
    const canvas = document.createElement('canvas')
    // Vẽ lớn gấp 3 để in ra vẫn nét
    JsBarcode(canvas, value, options(3))
    canvas.toBlob((blob) => blob && downloadBlob(blob, `barcode-${format.id.toLowerCase()}.png`), 'image/png')
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo mã vạch')}
        description={t('Tạo mã vạch Code 128, EAN-13, EAN-8, UPC-A, Code 39, ITF-14… — tải PNG hoặc SVG.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <TextField
              select
              label={t('Định dạng')}
              value={format.id}
              helperText={format.hint}
              onChange={(e) => {
                const next = FORMATS.find((f) => f.id === e.target.value) ?? FORMATS[0]
                setFormatId(next.id)
                // Giữ nội dung đang có nếu hợp lệ với định dạng mới, không thì đưa ví dụ
                if (validateBarcode(next, value)) setValue(next.example)
              }}
              slotProps={{ htmlInput: { 'data-field': 'format' } }}
            >
              {FORMATS.map((f) => (
                <MenuItem key={f.id} value={f.id}>
                  {f.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label={t('Nội dung')}
              value={value}
              error={!!problem}
              helperText={problem ?? t('Ví dụ: {example}', { example: format.example })}
              onChange={(e) => setValue(e.target.value)}
              slotProps={{
                htmlInput: {
                  spellCheck: false,
                  'data-field': 'value',
                  style: { fontFamily: MONO },
                },
              }}
            />
            <Box>
              <Typography variant="body2" id="bar-width">
                {tRich('Độ rộng vạch: <b>{width} px</b>', { b: (c) => <b>{c}</b>, width: barWidth })}
              </Typography>
              <Slider aria-labelledby="bar-width" min={1} max={4} step={1} marks value={barWidth} onChange={(_, v) => setBarWidth(v as number)} />
            </Box>
            <Box>
              <Typography variant="body2" id="bar-height">
                {tRich('Chiều cao: <b>{height} px</b>', { b: (c) => <b>{c}</b>, height })}
              </Typography>
              <Slider aria-labelledby="bar-height" min={30} max={200} step={5} value={height} onChange={(_, v) => setHeight(v as number)} />
            </Box>
            <FormControlLabel
              control={<Switch checked={showText} onChange={(e) => setShowText(e.target.checked)} />}
              label={t('Hiện chữ số bên dưới')}
            />
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: '100%',
                minHeight: 160,
                display: 'grid',
                placeItems: 'center',
                overflowX: 'auto',
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                bgcolor: '#fff',
                p: 1,
              }}
            >
              <svg ref={svgRef} role="img" aria-label={t('Mã vạch {format}: {value}', { format: format.label, value })} data-testid="barcode-svg" style={{ maxWidth: '100%', height: 'auto', display: problem ? 'none' : 'block' }} />
              {problem && (
                <Typography variant="body2" sx={{ color: '#666', p: 2, textAlign: 'center' }}>
                  {t('Chưa tạo được mã vạch')}
                </Typography>
              )}
            </Box>
            {problem && (
              <Alert severity="error" sx={{ width: '100%' }}>
                {problem}
              </Alert>
            )}
            <Stack direction="row" spacing={1.5}>
              <Button variant="contained" startIcon={<DownloadIcon />} disabled={!!problem} onClick={downloadPng}>
                PNG
              </Button>
              <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!!problem} onClick={downloadSvg}>
                SVG
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Stack>
  )
}
