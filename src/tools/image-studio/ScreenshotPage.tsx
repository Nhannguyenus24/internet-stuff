import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import ContentPasteIcon from '@mui/icons-material/ContentPaste'
import DownloadIcon from '@mui/icons-material/Download'
import ImageIcon from '@mui/icons-material/Image'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import ColorInput from '../color/ColorInput.tsx'
import { CHECKER } from '../color/Swatch.tsx'
import { loadImage, toBlob } from '../image-convert/convert.ts'
import { baseName, isImageFile } from '../image/util.ts'
import {
  ASPECTS,
  BACKGROUND_PRESETS,
  backgroundCss,
  computeLayout,
  renderBeautified,
  type Background,
  type BeautifyOptions,
  type FrameKind,
  type FrameTheme,
} from './screenshot.ts'

type BgMode = Background['kind']

/** Ảnh chụp màn hình mẫu: một trang web giả. */
function sampleScreenshot(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 1280
  c.height = 800
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 1280, 800)
  ctx.fillStyle = '#1b5fa8'
  ctx.fillRect(0, 0, 1280, 72)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 28px system-ui, sans-serif'
  ctx.fillText('Internet Stuff', 40, 46)
  ctx.font = '500 18px system-ui, sans-serif'
  ;['PDF', 'Image', 'JSON', 'Color'].forEach((s, i) => ctx.fillText(s, 820 + i * 100, 44))
  ctx.fillStyle = '#1b222c'
  ctx.font = '800 56px system-ui, sans-serif'
  ctx.fillText('Make it beautiful.', 80, 200)
  ctx.fillStyle = '#454f5e'
  ctx.font = '400 24px system-ui, sans-serif'
  ctx.fillText('Backgrounds, padding, rounded corners, shadows and window frames.', 80, 250)
  const colors = ['#6366f1', '#ec4899', '#22c55e']
  colors.forEach((col, i) => {
    const x = 80 + i * 380
    ctx.fillStyle = '#f6f3ec'
    ctx.beginPath()
    ctx.roundRect(x, 320, 340, 400, 18)
    ctx.fill()
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.roundRect(x + 24, 344, 292, 180, 12)
    ctx.fill()
    ctx.fillStyle = '#1b222c'
    ctx.font = '700 26px system-ui, sans-serif'
    ctx.fillText(`Card ${i + 1}`, x + 24, 572)
    ctx.fillStyle = '#7b8491'
    for (let l = 0; l < 3; l++) ctx.fillRect(x + 24, 600 + l * 30, 292 - l * 60, 12)
  })
  return c
}

export default function ScreenshotPage() {
  const [img, setImg] = useState<{ src: HTMLCanvasElement; name: string } | null>(null)
  const [bgMode, setBgMode] = useState<BgMode>('gradient')
  const [from, setFrom] = useState('#6366f1')
  const [to, setTo] = useState('#ec4899')
  const [angle, setAngle] = useState(135)
  const [solid, setSolid] = useState('#f1f5f9')
  const [padding, setPadding] = useState(8)
  const [radius, setRadius] = useState(12)
  const [shadow, setShadow] = useState(50)
  const [frame, setFrame] = useState<FrameKind>('mac')
  const [theme, setTheme] = useState<FrameTheme>('light')
  const [url, setUrl] = useState('example.com')
  const [aspectId, setAspectId] = useState('auto')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const options = useMemo<BeautifyOptions>(() => {
    const background: Background =
      bgMode === 'gradient'
        ? { kind: 'gradient', from, to, angle }
        : bgMode === 'solid'
          ? { kind: 'solid', color: solid }
          : { kind: 'none' }
    const aspect = ASPECTS.find((a) => a.id === aspectId) ?? ASPECTS[0]
    return { background, padding, radius, shadow, frame, theme, url, aspect }
  }, [bgMode, from, to, angle, solid, padding, radius, shadow, frame, theme, url, aspectId])
  const aspect = options.aspect
  const layout = img ? computeLayout(img.src.width, img.src.height, options) : null

  const openBlob = async (blob: Blob, name: string) => {
    try {
      const el = await loadImage(blob)
      // Vẽ ra canvas để có kích thước chắc chắn (SVG có thể không khai báo kích thước)
      const c = document.createElement('canvas')
      c.width = el.naturalWidth || 1280
      c.height = el.naturalHeight || 800
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error(t('Ảnh quá lớn so với bộ nhớ của trình duyệt.'))
      ctx.drawImage(el, 0, 0, c.width, c.height)
      setImg({ src: c, name })
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const open = (files: File[]) => {
    const f = files.find(isImageFile)
    if (f) void openBlob(f, f.name)
  }

  // Dán ảnh bằng Ctrl+V ở bất cứ đâu trên trang
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find(isImageFile)
      if (!file) return
      e.preventDefault()
      void openBlob(file, 'screenshot.png')
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  const pasteButton = async () => {
    try {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find((ty) => ty.startsWith('image/'))
        if (type) return void (await openBlob(await item.getType(type), 'screenshot.png'))
      }
      setError(t('Bộ nhớ tạm không có ảnh. Hãy chụp màn hình rồi thử lại, hoặc bấm Ctrl+V.'))
    } catch {
      setError(t('Trình duyệt không cho đọc bộ nhớ tạm — hãy bấm Ctrl+V (⌘V trên Mac) ngay trên trang này.'))
    }
  }

  // Vẽ bản xem trước (thu nhỏ để kéo thanh trượt mượt)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !img) return
    const L = computeLayout(img.src.width, img.src.height, options)
    renderBeautified(canvas, img.src, options, Math.min(1, 1400 / Math.max(L.width, L.height)))
  }, [img, options])

  const exportBlob = async () => {
    if (!img) return null
    const canvas = document.createElement('canvas')
    renderBeautified(canvas, img.src, options)
    return toBlob(canvas, 'image/png')
  }

  const download = async () => {
    try {
      const blob = await exportBlob()
      if (!blob) throw new Error(t('Không xuất được ảnh.'))
      downloadBlob(blob, `${img ? baseName(img.name) : 'screenshot'}-dep.png`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const copy = async () => {
    try {
      // Safari cần truyền Promise ngay trong lúc người dùng bấm
      await navigator.clipboard.write([
        new ClipboardItem({
          'image/png': exportBlob().then((b) => {
            if (!b) throw new Error('png')
            return b
          }),
        }),
      ])
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError(t('Trình duyệt không cho chép ảnh vào bộ nhớ tạm — hãy dùng nút Tải PNG.'))
    }
  }

  const label = (id: string, content: ReactNode) => (
    <Typography variant="body2" id={id}>
      {content}
    </Typography>
  )
  const bold = (c: string) => <b>{c}</b>

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Làm đẹp ảnh chụp màn hình')}
        description={t(
          'Đặt ảnh chụp màn hình lên nền gradient, thêm khoảng đệm, bo góc, bóng đổ và khung cửa sổ trình duyệt / macOS — sẵn sàng đăng mạng xã hội hay chèn vào tài liệu.',
        )}
      />

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' } }}>
        <FileDropzone
          accept="image/*"
          multiple={false}
          title={img ? t('Chọn ảnh khác') : t('Kéo thả ảnh chụp màn hình vào đây')}
          subtitle={t('hoặc bấm để chọn, hoặc dán bằng Ctrl+V')}
          onFiles={open}
        />
        <Stack spacing={1} sx={{ justifyContent: 'center' }}>
          <Button variant="outlined" startIcon={<ContentPasteIcon />} onClick={pasteButton}>
            {t('Dán ảnh')}
          </Button>
          <Button variant="outlined" startIcon={<ImageIcon />} onClick={() => setImg({ src: sampleScreenshot(), name: 'sample' })}>
            {t('Dùng ảnh mẫu')}
          </Button>
        </Stack>
      </Box>
      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {img && layout && (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.6fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
          <Stack spacing={2} sx={{ minWidth: 0, position: { md: 'sticky' }, top: { md: 16 } }}>
            <Paper variant="outlined" sx={{ p: 1.5, display: 'grid', placeItems: 'center', background: CHECKER }}>
              <Box
                component="canvas"
                ref={canvasRef}
                aria-label={t('Xem trước')}
                sx={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', height: 'auto' }}
              />
            </Paper>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Button variant="contained" size="large" startIcon={<DownloadIcon />} onClick={download}>
                {t('Tải PNG')}
              </Button>
              {'ClipboardItem' in window && (
                <Button variant="outlined" size="large" startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />} onClick={copy}>
                  {copied ? t('Đã chép') : t('Chép ảnh')}
                </Button>
              )}
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {layout.width} × {layout.height} px
              </Typography>
            </Stack>
          </Stack>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Nền')}
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
                  {BACKGROUND_PRESETS.map((b, i) => (
                    <Tooltip key={i} title={backgroundCss(b)}>
                      <ButtonBase
                        aria-label={t('Nền mẫu {index}', { index: i + 1 })}
                        onClick={() => {
                          if (b.kind === 'gradient') {
                            setBgMode('gradient')
                            setFrom(b.from)
                            setTo(b.to)
                            setAngle(b.angle)
                          } else if (b.kind === 'solid') {
                            setBgMode('solid')
                            setSolid(b.color)
                          }
                        }}
                        sx={{ width: 40, height: 40, borderRadius: 1.5, border: 1, borderColor: 'divider', background: backgroundCss(b) }}
                      />
                    </Tooltip>
                  ))}
                </Stack>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={bgMode}
                  onChange={(_, m: BgMode | null) => m && setBgMode(m)}
                  aria-label={t('Kiểu nền')}
                >
                  <ToggleButton value="gradient">{t('Gradient')}</ToggleButton>
                  <ToggleButton value="solid">{t('Một màu')}</ToggleButton>
                  <ToggleButton value="none">{t('Trong suốt')}</ToggleButton>
                </ToggleButtonGroup>
                {bgMode === 'gradient' && (
                  <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
                      <ColorInput label={t('Màu đầu')} value={from} onChange={setFrom} />
                      <ColorInput label={t('Màu cuối')} value={to} onChange={setTo} />
                    </Box>
                    <Box>
                      {label('shot-angle', tRich('Góc: <b>{value}°</b>', { b: bold, value: angle }))}
                      <Slider aria-labelledby="shot-angle" min={0} max={360} value={angle} onChange={(_, v) => setAngle(v as number)} />
                    </Box>
                  </Stack>
                )}
                {bgMode === 'solid' && (
                  <Box sx={{ mt: 1.5 }}>
                    <ColorInput label={t('Màu nền')} value={solid} onChange={setSolid} />
                  </Box>
                )}
              </Box>

              <Box>
                {label('shot-pad', tRich('Khoảng đệm: <b>{value}%</b>', { b: bold, value: padding }))}
                <Slider aria-labelledby="shot-pad" min={0} max={25} value={padding} onChange={(_, v) => setPadding(v as number)} />
                {label('shot-radius', tRich('Bo góc: <b>{value}</b>', { b: bold, value: radius }))}
                <Slider aria-labelledby="shot-radius" min={0} max={48} value={radius} onChange={(_, v) => setRadius(v as number)} />
                {label('shot-shadow', tRich('Bóng đổ: <b>{value}%</b>', { b: bold, value: shadow }))}
                <Slider aria-labelledby="shot-shadow" min={0} max={100} value={shadow} onChange={(_, v) => setShadow(v as number)} />
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Khung cửa sổ')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={frame}
                  onChange={(_, f: FrameKind | null) => f && setFrame(f)}
                  aria-label={t('Khung cửa sổ')}
                >
                  <ToggleButton value="none">{t('Không')}</ToggleButton>
                  <ToggleButton value="mac">macOS</ToggleButton>
                  <ToggleButton value="browser">{t('Trình duyệt')}</ToggleButton>
                </ToggleButtonGroup>
                {frame !== 'none' && (
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    color="primary"
                    value={theme}
                    onChange={(_, th: FrameTheme | null) => th && setTheme(th)}
                    aria-label={t('Màu khung')}
                    sx={{ mt: 1.5 }}
                  >
                    <ToggleButton value="light">{t('Sáng')}</ToggleButton>
                    <ToggleButton value="dark">{t('Tối')}</ToggleButton>
                  </ToggleButtonGroup>
                )}
                {frame === 'browser' && (
                  <TextField
                    fullWidth
                    size="small"
                    label={t('Địa chỉ trên thanh URL')}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    sx={{ mt: 1.5 }}
                  />
                )}
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Tỉ lệ khung hình')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  value={aspectId}
                  onChange={(_, a: string | null) => a && setAspectId(a)}
                  aria-label={t('Tỉ lệ khung hình')}
                  sx={{ flexWrap: 'wrap' }}
                >
                  {ASPECTS.map((a) => (
                    <ToggleButton key={a.id} value={a.id}>
                      {a.id === 'auto' ? t('Tự động') : a.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {aspect.fixed && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {t('Cỡ ảnh xem trước khi chia sẻ link (Open Graph) trên Facebook, X / Twitter, LinkedIn, Zalo.')}
                  </Typography>
                )}
              </Box>
            </Stack>
          </Paper>
        </Box>
      )}
    </Stack>
  )
}
