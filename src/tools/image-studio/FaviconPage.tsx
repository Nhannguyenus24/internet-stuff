import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import ColorInput from '../color/ColorInput.tsx'
import { CHECKER } from '../color/Swatch.tsx'
import { loadImage } from '../image-convert/convert.ts'
import { buildIco } from '../image/ico.ts'
import { isImageFile } from '../image/util.ts'
import { downloadZip } from '../image/zip.ts'
import {
  drawIcon,
  FAVICON_FILES,
  htmlSnippet,
  manifestJson,
  renderIconPng,
  type FontKind,
  type IconShape,
  type IconSpec,
  type IconVariant,
} from './favicon.ts'

type Mode = 'text' | 'image'

const EMOJIS = ['🚀', '⚡', '🔥', '💡', '🌿', '🎨', '⭐', '❤️', '🐱', '☕', '📚', '🛒']

/** Ô canvas vẽ biểu tượng ở đúng `size` px, hiển thị ở `display` px CSS. */
function IconCanvas({ spec, size, variant, display, round }: { spec: IconSpec; size: number; variant: IconVariant; display: number; round?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    c.width = c.height = size
    drawIcon(ctx, size, spec, variant)
  }, [spec, size, variant])
  return (
    <Box
      component="canvas"
      ref={ref}
      aria-hidden
      sx={{ display: 'block', width: display, height: display, flexShrink: 0, borderRadius: round, imageRendering: display > size ? 'pixelated' : 'auto' }}
    />
  )
}

export default function FaviconPage() {
  const [mode, setMode] = useState<Mode>('text')
  const [image, setImage] = useState<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null)
  const [text, setText] = useState('A')
  const [font, setFont] = useState<FontKind>('sans')
  const [bold, setBold] = useState(true)
  const [textColor, setTextColor] = useState('#ffffff')
  const [background, setBackground] = useState('#1b5fa8')
  const [shape, setShape] = useState<IconShape>('rounded')
  const [padding, setPadding] = useState(10)
  const [appName, setAppName] = useState('My Website')
  const [shortName, setShortName] = useState('Website')
  const [themeColor, setThemeColor] = useState('#1b5fa8')
  const [base, setBase] = useState('/')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const spec = useMemo<IconSpec>(
    () => ({
      image: mode === 'image' && image ? image.canvas : null,
      text,
      font,
      bold,
      textColor,
      background,
      shape,
      padding,
    }),
    [mode, image, text, font, bold, textColor, background, shape, padding],
  )
  const ready = mode === 'image' ? image !== null : text.trim() !== ''
  const snippet = htmlSnippet({ base, themeColor })
  const manifest = manifestJson({ name: appName, shortName, themeColor, backgroundColor: background, base })

  const open = async (files: File[]) => {
    const f = files.find(isImageFile)
    if (!f) return
    try {
      const img = await loadImage(f)
      // SVG không khai báo kích thước → vẽ ở 512px
      const w = img.naturalWidth || 512
      const h = img.naturalHeight || 512
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.drawImage(img, 0, 0, w, h)
      setImage({ canvas, w, h })
      setMode('image')
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const buildFiles = async () => {
    const pngs = await Promise.all(FAVICON_FILES.map(async (f) => ({ name: f.name, blob: await renderIconPng(spec, f.size, f.variant) })))
    const icoEntries = await Promise.all(
      [16, 32, 48].map(async (size) => ({
        size,
        png: new Uint8Array(await (await renderIconPng(spec, size, 'normal')).arrayBuffer()),
      })),
    )
    return [
      { name: 'favicon.ico', blob: buildIco(icoEntries) },
      ...pngs,
      { name: 'site.webmanifest', blob: new Blob([manifest], { type: 'application/manifest+json' }) },
    ]
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const downloadAll = () => run(async () => downloadZip(await buildFiles(), 'favicon.zip'))
  const downloadOne = (name: string) =>
    run(async () => {
      const file = (await buildFiles()).find((f) => f.name === name)
      if (file) downloadBlob(file.blob, file.name)
    })

  // Dung lượng file .ico để hiện trên nút
  const [icoSize, setIcoSize] = useState(0)
  useEffect(() => {
    if (!ready) return
    let alive = true
    const timer = setTimeout(() => {
      void Promise.all([16, 32, 48].map((s) => renderIconPng(spec, s, 'normal')))
        .then((blobs) => Promise.all(blobs.map(async (b, i) => ({ size: [16, 32, 48][i], png: new Uint8Array(await b.arrayBuffer()) }))))
        .then((entries) => alive && setIcoSize(buildIco(entries).size))
        .catch(() => undefined)
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [spec, ready])

  const icoLink = (c: string) => (
    <Link component={RouterLink} to="/image/ico">
      {c}
    </Link>
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo bộ favicon')}
        description={tRich(
          'Tạo trọn bộ biểu tượng cho website từ ảnh, chữ hoặc emoji: favicon.ico, PNG các cỡ, apple-touch-icon, biểu tượng Android / maskable, site.webmanifest và đoạn mã HTML — tải một lần bằng file .zip. Chỉ cần một file .ico? Dùng <a>Tạo file ICO</a>.',
          { a: icoLink },
        )}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={mode}
              onChange={(_, m: Mode | null) => m && setMode(m)}
              aria-label={t('Nguồn biểu tượng')}
            >
              <ToggleButton value="text">{t('Chữ / emoji')}</ToggleButton>
              <ToggleButton value="image">{t('Từ ảnh')}</ToggleButton>
            </ToggleButtonGroup>

            {mode === 'text' ? (
              <Stack spacing={1.5}>
                <TextField
                  label={t('Chữ hoặc emoji (1–3 ký tự)')}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 8 } }}
                />
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {EMOJIS.map((em) => (
                    <ButtonBase
                      key={em}
                      onClick={() => setText(em)}
                      aria-label={em}
                      sx={{ width: 40, height: 40, fontSize: 22, borderRadius: 1, border: 1, borderColor: text === em ? 'primary.main' : 'divider' }}
                    >
                      {em}
                    </ButtonBase>
                  ))}
                </Stack>
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    color="primary"
                    value={font}
                    onChange={(_, f: FontKind | null) => f && setFont(f)}
                    aria-label={t('Phông chữ')}
                  >
                    <ToggleButton value="sans">{t('Không chân')}</ToggleButton>
                    <ToggleButton value="serif">{t('Có chân')}</ToggleButton>
                    <ToggleButton value="mono">{t('Đơn cách')}</ToggleButton>
                  </ToggleButtonGroup>
                  <FormControlLabel control={<Switch checked={bold} onChange={(e) => setBold(e.target.checked)} />} label={t('Đậm')} />
                </Stack>
                <ColorInput label={t('Màu chữ')} value={textColor} onChange={setTextColor} />
              </Stack>
            ) : (
              <Stack spacing={1.5}>
                <FileDropzone
                  accept="image/*"
                  multiple={false}
                  title={image ? t('Chọn ảnh khác') : t('Kéo thả một ảnh vào đây')}
                  subtitle={t('hoặc bấm để chọn — nên dùng ảnh vuông, PNG hoặc SVG nền trong suốt')}
                  onFiles={open}
                />
                {image && Math.max(image.w, image.h) < 512 && (
                  <Alert severity="warning">
                    {t('Ảnh gốc nhỏ hơn {size}px nên các cỡ lớn sẽ bị phóng to và mờ.', { size: 512 })}
                  </Alert>
                )}
              </Stack>
            )}

            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Hình nền')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                value={shape}
                onChange={(_, s: IconShape | null) => s && setShape(s)}
                aria-label={t('Hình nền')}
              >
                <ToggleButton value="none">{t('Trong suốt')}</ToggleButton>
                <ToggleButton value="square">{t('Vuông')}</ToggleButton>
                <ToggleButton value="rounded">{t('Bo góc')}</ToggleButton>
                <ToggleButton value="circle">{t('Tròn')}</ToggleButton>
              </ToggleButtonGroup>
            </Box>
            <ColorInput label={t('Màu nền')} value={background} onChange={setBackground} />
            {shape === 'none' && (
              <Typography variant="body2" color="text.secondary">
                {t('Biểu tượng iPhone (apple-touch-icon) và maskable luôn cần nền đục nên vẫn dùng màu nền này.')}
              </Typography>
            )}
            <Box>
              <Typography variant="body2" id="fav-pad">
                {tRich('Khoảng trống quanh biểu tượng: <b>{value}%</b>', { b: (c) => <b>{c}</b>, value: padding })}
              </Typography>
              <Slider aria-labelledby="fav-pad" min={0} max={30} value={padding} onChange={(_, v) => setPadding(v as number)} />
            </Box>
          </Stack>
        </Paper>

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
              {t('Xem trước')}
            </Typography>
            {!ready ? (
              <Typography variant="body2" color="text.secondary">
                {mode === 'image' ? t('Chọn một ảnh để bắt đầu.') : t('Nhập chữ hoặc chọn một emoji.')}
              </Typography>
            ) : (
              <Stack spacing={2.5}>
                {/* Tab trình duyệt sáng / tối */}
                {(['#dee1e6', '#202124'] as const).map((bar, i) => (
                  <Box key={bar} sx={{ bgcolor: bar, borderRadius: 1.5, p: 1, pb: 0 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        alignItems: 'center',
                        bgcolor: i === 0 ? '#ffffff' : '#35363a',
                        color: i === 0 ? '#1f1f1f' : '#e8eaed',
                        borderRadius: '8px 8px 0 0',
                        px: 1.5,
                        py: 1,
                        width: 'min(240px, 100%)',
                      }}
                    >
                      <IconCanvas spec={spec} size={32} variant="normal" display={16} />
                      <Typography variant="body2" noWrap sx={{ fontSize: 13 }}>
                        {appName || 'My Website'}
                      </Typography>
                    </Stack>
                  </Box>
                ))}
                <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
                    <IconCanvas spec={spec} size={180} variant="full" display={60} round="22%" />
                    <Typography variant="caption" color="text.secondary">
                      iPhone
                    </Typography>
                  </Stack>
                  <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
                    <IconCanvas spec={spec} size={192} variant="maskable" display={60} round="50%" />
                    <Typography variant="caption" color="text.secondary">
                      Android
                    </Typography>
                  </Stack>
                </Stack>
                <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-end', p: 2, borderRadius: 1, background: CHECKER }}>
                  {[16, 32, 48].map((s) => (
                    <Stack key={s} spacing={0.5} sx={{ alignItems: 'center' }}>
                      <IconCanvas spec={spec} size={s} variant="normal" display={s} />
                      <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {s}px
                      </Typography>
                    </Stack>
                  ))}
                  <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
                    <IconCanvas spec={spec} size={192} variant="normal" display={96} />
                    <Typography variant="caption">192px</Typography>
                  </Stack>
                </Stack>
              </Stack>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={1.5}>
              <Button variant="contained" size="large" startIcon={<DownloadIcon />} disabled={!ready || busy} onClick={downloadAll}>
                {t('Tải tất cả (.zip)')}
              </Button>
              <Typography variant="body2" color="text.secondary">
                {t('Giải nén vào thư mục gốc của website (cùng chỗ với index.html), rồi dán đoạn HTML bên dưới vào thẻ <head>.')}
              </Typography>
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button size="small" disabled={!ready || busy} onClick={() => downloadOne('favicon.ico')}>
                  favicon.ico{icoSize > 0 && ready ? ` · ${formatBytes(icoSize)}` : ''}
                </Button>
                {FAVICON_FILES.map((f) => (
                  <Button key={f.name} size="small" disabled={!ready || busy} onClick={() => downloadOne(f.name)}>
                    {f.name}
                  </Button>
                ))}
              </Stack>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <Section title={t('Mã HTML và manifest')}>
        <Stack spacing={2.5}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
            <TextField size="small" label={t('Tên ứng dụng')} value={appName} onChange={(e) => setAppName(e.target.value)} />
            <TextField size="small" label={t('Tên ngắn')} value={shortName} onChange={(e) => setShortName(e.target.value)} />
            <TextField
              size="small"
              label={t('Thư mục chứa biểu tượng')}
              value={base}
              onChange={(e) => setBase(e.target.value)}
              helperText={t('Mặc định “/” — thư mục gốc')}
            />
            <ColorInput label={t('Màu chủ đề (theme-color)')} value={themeColor} onChange={setThemeColor} />
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <CodeField label={t('Dán vào <head>')} value={snippet} minRows={6} noWrap />
            <CodeField label="site.webmanifest" value={manifest} minRows={6} noWrap />
          </Box>
        </Stack>
      </Section>
    </Stack>
  )
}
