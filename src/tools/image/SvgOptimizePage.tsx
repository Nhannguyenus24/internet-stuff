import { useMemo, useState } from 'react'
import { optimize } from 'svgo/browser'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t, tRich } from '../../i18n/index.ts'
import { baseName, checkerboard } from './util.ts'

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Created with a vector editor -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="120px" height="120px" viewBox="0 0 120 120" version="1.1">
  <title>Biểu tượng mẫu</title>
  <desc>Một hình tròn và một ngôi sao</desc>
  <defs>
    <linearGradient id="unused-gradient"><stop offset="0" stop-color="#ff0000"/></linearGradient>
  </defs>
  <g id="layer-1" fill="none" fill-rule="evenodd" stroke="none" stroke-width="1.000000">
    <circle id="circle" cx="60.000000" cy="60.000000" r="54.000000" fill="#0F766E" />
    <polygon id="star" fill="#FBBF24" points="60.0000 22.0000 71.1680 46.6290 98.0420 49.6390 78.0700 67.8710 83.5110 94.3610 60.0000 81.0000 36.4890 94.3610 41.9300 67.8710 21.9580 49.6390 48.8320 46.6290" />
  </g>
</svg>
`

const byteLength = (s: string) => new Blob([s]).size
const toDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

type Outcome = { ok: true; data: string } | { ok: false; message: string } | null

export default function SvgOptimizePage() {
  const [input, setInput] = useState('')
  const [fileName, setFileName] = useState('')
  const [multipass, setMultipass] = useState(true)
  const [precision, setPrecision] = useState(3)
  const [keepViewBox, setKeepViewBox] = useState(true)
  const [openError, setOpenError] = useState('')

  const outcome = useMemo<Outcome>(() => {
    if (input.trim() === '') return null
    if (!/<svg[\s>]/i.test(input)) return { ok: false, message: t('Không tìm thấy thẻ <svg> — đây có vẻ không phải mã SVG.') }
    try {
      const { data } = optimize(input, {
        multipass,
        floatPrecision: precision,
        plugins: keepViewBox ? ['preset-default'] : ['preset-default', 'removeViewBox'],
      })
      return { ok: true, data }
    } catch (e) {
      const message = e instanceof Error ? e.message.split('\n')[0] : String(e)
      return { ok: false, message: t('SVG bị lỗi cú pháp: {message}', { message }) }
    }
  }, [input, multipass, precision, keepViewBox])

  const open = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    if (f.type !== 'image/svg+xml' && !/\.svg$/i.test(f.name)) {
      setOpenError(t('Chỉ nhận file .svg.'))
      return
    }
    setOpenError('')
    setFileName(f.name)
    setInput(await f.text())
  }

  const output = outcome?.ok ? outcome.data : ''
  const before = byteLength(input)
  const after = byteLength(output)
  const saved = before > 0 && output ? Math.round((1 - after / before) * 100) : 0
  const outName = `${fileName ? baseName(fileName) : 'anh'}.min.svg`
  const previewSx = {
    display: 'grid',
    placeItems: 'center',
    height: 220,
    p: 1,
    borderRadius: 1,
    overflow: 'hidden',
    ...checkerboard,
  } as const
  const imgStyle = { display: 'block', maxWidth: '100%', maxHeight: '100%', minWidth: 48 } as const

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tối ưu SVG')}
        description={t('Bỏ siêu dữ liệu thừa, làm gọn đường vẽ và số thập phân bằng SVGO — hình hiển thị vẫn như cũ.')}
      />

      <FileDropzone
        accept="image/svg+xml,.svg"
        multiple={false}
        title={t('Kéo thả file SVG vào đây')}
        subtitle={t('hoặc bấm để chọn — cũng có thể dán mã vào ô bên dưới')}
        onFiles={open}
      />
      {openError && <Alert severity="error">{openError}</Alert>}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Switch checked={multipass} onChange={(e) => setMultipass(e.target.checked)} />}
              label={t('Tối ưu nhiều lượt')}
            />
            <FormControlLabel
              control={<Switch checked={keepViewBox} onChange={(e) => setKeepViewBox(e.target.checked)} />}
              label={t('Giữ viewBox (để co giãn được)')}
            />
          </Stack>
          <Box sx={{ maxWidth: 420 }}>
            <Typography variant="body2" id="svg-precision-label">
              {tRich('Số chữ số thập phân: <b>{precision}</b>', { b: (c) => <b>{c}</b>, precision })}
            </Typography>
            <Slider
              aria-labelledby="svg-precision-label"
              value={precision}
              min={0}
              max={8}
              step={1}
              marks
              onChange={(_, v) => setPrecision(v as number)}
            />
            <Typography variant="body2" color="text.secondary">
              {t('Càng ít chữ số file càng nhỏ, nhưng dưới 2 có thể làm hình méo nhẹ.')}
            </Typography>
          </Box>
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={input ? t('SVG gốc · {size}', { size: formatBytes(before) }) : t('SVG gốc')}
          value={input}
          onChange={(v) => {
            setInput(v)
            setOpenError('')
          }}
          placeholder="<svg xmlns=&quot;http://www.w3.org/2000/svg&quot; …>"
          minRows={10}
          maxRows={18}
          error={outcome?.ok === false}
          helperText={outcome?.ok === false ? outcome.message : undefined}
          actions={
            <>
              <Button
                size="small"
                onClick={() => {
                  setInput(SAMPLE)
                  setFileName('')
                }}
              >
                {t('Dán mẫu')}
              </Button>
              <Button
                size="small"
                disabled={!input}
                onClick={() => {
                  setInput('')
                  setFileName('')
                }}
              >
                {t('Xoá')}
              </Button>
            </>
          }
        />
        <CodeField
          label={output ? t('Đã tối ưu · {size}', { size: formatBytes(after) }) : t('Đã tối ưu')}
          value={output}
          minRows={10}
          maxRows={18}
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!output}
              onClick={() => downloadText(output, outName, 'image/svg+xml;charset=utf-8')}
            >
              {t('Tải về')}
            </Button>
          }
        />
      </Box>

      {output && (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatBytes(before)} → <b>{formatBytes(after)}</b>
            </Typography>
            {saved > 0 ? (
              <Chip label={`−${saved}%`} color="success" size="small" />
            ) : (
              <Chip label={t('Đã gọn sẵn')} size="small" />
            )}
          </Stack>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
                {t('Trước')}
              </Typography>
              <Box sx={previewSx}>
                <img src={toDataUrl(input)} alt={t('SVG gốc')} style={imgStyle} />
              </Box>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600 }}>
                {t('Sau')}
              </Typography>
              <Box sx={previewSx}>
                <img src={toDataUrl(output)} alt={t('SVG đã tối ưu')} style={imgStyle} />
              </Box>
            </Box>
          </Box>
        </>
      )}
    </Stack>
  )
}
