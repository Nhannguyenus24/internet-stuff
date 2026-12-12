import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import CasinoIcon from '@mui/icons-material/Casino'
import ShuffleIcon from '@mui/icons-material/Shuffle'
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha'
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { loadText, parseLines, saveText } from './lines.ts'
import { randomBelow, randomFloat, shuffle } from './rng.ts'
import { celebrate, PARTY_COLORS } from './celebrate.ts'

const STORAGE_KEY = 'random-wheel-entries'
const TAU = Math.PI * 2
const MAX_ENTRIES = 1000

/** Màu các lát — sáng, tương phản tốt với chữ đậm màu tối. */
const COLORS = ['#f4a261', '#8ecae6', '#90be6d', '#f9c74f', '#cdb4db', '#f28482', '#84dcc6', '#ffd6a5', '#a0c4ff', '#d4a373']
const TEXT_COLOR = '#1d232b'

// Tên mẫu — người dùng thay bằng danh sách của mình
const defaultEntries = () => ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khoa', 'Lan', 'Minh'].join('\n')

const easeOut = (x: number) => 1 - Math.pow(1 - x, 4)

/** Cắt chuỗi cho vừa `maxWidth` px, thêm "…". */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return lo > 0 ? text.slice(0, lo) + '…' : ''
}

const sliceColor = (i: number, n: number) => {
  // tránh hai lát kề nhau (lát cuối và lát đầu) cùng màu
  const c = i % COLORS.length
  if (i === n - 1 && n > 1 && c === 0) return COLORS[(c + 1) % COLORS.length]
  return COLORS[c]
}

/** Vẽ sẵn vòng quay (chưa xoay) lên một canvas phụ — mỗi khung hình chỉ cần xoay ảnh này, nên nhiều mục vẫn mượt. */
function renderWheel(entries: string[], px: number, dpr: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.round(px * dpr)
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)
  const c = px / 2
  const r = c - 4
  const n = entries.length
  ctx.translate(c, c)
  if (n === 0) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.fillStyle = '#e8e4da'
    ctx.fill()
    return canvas
  }
  const s = TAU / n
  for (let i = 0; i < n; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, r, i * s, (i + 1) * s)
    ctx.closePath()
    ctx.fillStyle = sliceColor(i, n)
    ctx.fill()
    if (n <= 120) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
  // chữ: cỡ chữ theo bề rộng lát; lát quá mỏng thì bỏ chữ
  const sliceHeight = 2 * r * 0.72 * Math.sin(Math.min(s, Math.PI / 2) / 2)
  const font = Math.min(r * 0.085, sliceHeight * 0.7, 26)
  if (font >= 7) {
    ctx.fillStyle = TEXT_COLOR
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.font = `600 ${font}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
    for (let i = 0; i < n; i++) {
      ctx.save()
      ctx.rotate((i + 0.5) * s)
      ctx.fillText(fitText(ctx, entries[i], r * 0.72), r - 12, 0)
      ctx.restore()
    }
  }
  // viền ngoài
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 4
  ctx.stroke()
  return canvas
}

const pop = keyframes`
  0% { transform: scale(0.3) rotate(-8deg); opacity: 0; }
  55% { transform: scale(1.15) rotate(3deg); opacity: 1; }
  75% { transform: scale(0.95) rotate(-1deg); }
  100% { transform: scale(1) rotate(0); }
`
const rainbowShift = keyframes`
  0% { background-position: 0% 50%; }
  100% { background-position: 300% 50%; }
`
const spinBorder = keyframes`
  to { transform: rotate(1turn); }
`
const bounce = keyframes`
  0%, 100% { transform: translateY(0) rotate(0); }
  30% { transform: translateY(-14px) rotate(-12deg); }
  60% { transform: translateY(-4px) rotate(10deg); }
`
const twinkle = keyframes`
  0%, 100% { opacity: 0; transform: scale(0.4) rotate(0); }
  50% { opacity: 1; transform: scale(1.2) rotate(90deg); }
`
const RAINBOW = `linear-gradient(90deg, ${[...PARTY_COLORS, PARTY_COLORS[0]].join(', ')})`
const EMOJIS = ['🎉', '🎊', '🏆', '🎊', '🎉']
const SPARKLES = [
  { top: '8%', left: '8%', d: 0 },
  { top: '14%', left: '86%', d: 0.4 },
  { top: '62%', left: '4%', d: 0.8 },
  { top: '70%', left: '90%', d: 0.2 },
  { top: '38%', left: '94%', d: 1.1 },
  { top: '42%', left: '2%', d: 0.6 },
]

interface Winner {
  index: number
  name: string
  color: string
}

export default function WheelPage() {
  const [text, setText] = useState(() => loadText(STORAGE_KEY, defaultEntries()))
  const entries = useMemo(() => parseLines(text).slice(0, MAX_ENTRIES), [text])
  const tooMany = parseLines(text).length > MAX_ENTRIES
  const [size, setSize] = useState(360)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<Winner | null>(null)
  const [history, setHistory] = useState<string[]>([])

  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const currentRef = useRef<HTMLSpanElement>(null)
  const wheelImg = useRef<HTMLCanvasElement | null>(null)
  const rotation = useRef(0)
  const frame = useRef(0)

  useEffect(() => saveText(STORAGE_KEY, text), [text])

  // kích thước theo khung chứa
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize(Math.max(240, Math.min(520, Math.floor(el.clientWidth)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const indexAtPointer = useCallback(
    (rot: number) => {
      const n = entries.length
      if (!n) return -1
      // kim ở bên phải (góc 0): góc của bánh xe nằm dưới kim là -rot
      const a = (((-rot % TAU) + TAU) % TAU) / (TAU / n)
      return Math.min(n - 1, Math.floor(a))
    },
    [entries.length],
  )

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const img = wheelImg.current
    if (!canvas || !img) return
    const ctx = canvas.getContext('2d')!
    const dpr = canvas.width / size
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.scale(dpr, dpr)
    const c = size / 2
    ctx.save()
    ctx.translate(c, c)
    ctx.rotate(rotation.current)
    ctx.drawImage(img, -c, -c, size, size)
    ctx.restore()
    // trục giữa
    ctx.beginPath()
    ctx.arc(c, c, size * 0.07, 0, TAU)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#1b5fa8'
    ctx.stroke()
    // kim chỉ (bên phải, chĩa vào trong)
    ctx.beginPath()
    ctx.moveTo(size - 2, c - 16)
    ctx.lineTo(size - 2, c + 16)
    ctx.lineTo(size - 34, c)
    ctx.closePath()
    ctx.fillStyle = '#1b5fa8'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
    if (currentRef.current) {
      const i = indexAtPointer(rotation.current)
      currentRef.current.textContent = i >= 0 ? entries[i] : ''
    }
  }, [size, entries, indexAtPointer])

  // vẽ lại ảnh bánh xe khi danh sách hoặc kích thước đổi
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = canvas.height = Math.round(size * dpr)
    wheelImg.current = renderWheel(entries, size, dpr)
    draw()
  }, [entries, size, draw])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const spin = () => {
    const n = entries.length
    if (spinning || n === 0) return
    const target = randomBelow(n)
    const s = TAU / n
    // điểm dừng: ngẫu nhiên trong lát được chọn (tránh sát mép)
    const within = (0.15 + randomFloat() * 0.7) * s
    const stopAngle = target * s + within
    const start = rotation.current
    const want = -stopAngle
    const delta = (((want - start) % TAU) + TAU) % TAU
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const turns = reduce ? 1 : 5 + randomBelow(3)
    const end = start + delta + turns * TAU
    const duration = reduce ? 1200 : 4500 + randomBelow(1500)
    const t0 = performance.now()
    setSpinning(true)
    setWinner(null)
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration)
      rotation.current = start + (end - start) * easeOut(p)
      draw()
      if (p < 1) {
        frame.current = requestAnimationFrame(step)
      } else {
        rotation.current = end % TAU
        setSpinning(false)
        const w = { index: target, name: entries[target], color: sliceColor(target, n) }
        setWinner(w)
        celebrate({ colors: [w.color] })
        setHistory((h) => [w.name, ...h].slice(0, 50))
      }
    }
    frame.current = requestAnimationFrame(step)
  }

  const removeWinner = () => {
    if (!winner) return
    setText(entries.filter((_, i) => i !== winner.index).join('\n'))
    setWinner(null)
  }

  const count = entries.length

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Vòng quay ngẫu nhiên')}
        description={t(
          'Nhập danh sách tên hoặc lựa chọn, bấm quay để chọn ngẫu nhiên một người — dùng cho bốc thăm, trò chơi, lớp học.',
        )}
        note={t('Chạy hoàn toàn trên trình duyệt. Danh sách chỉ được lưu trên máy này để lần sau mở lại vẫn còn.')}
      />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(0, 2fr)' } }}>
        <Section>
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <Box ref={boxRef} sx={{ width: '100%', maxWidth: 520, display: 'flex', justifyContent: 'center' }}>
              <canvas
                ref={canvasRef}
                role="button"
                tabIndex={0}
                aria-label={t('Bấm để quay')}
                onClick={spin}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    spin()
                  }
                }}
                style={{ width: size, height: size, cursor: spinning || !count ? 'default' : 'pointer', touchAction: 'manipulation' }}
              />
            </Box>
            <Typography sx={{ fontSize: '1.25rem', fontWeight: 600, minHeight: '2rem', textAlign: 'center' }} aria-hidden>
              <span ref={currentRef} />
            </Typography>
            <Button
              variant="contained"
              size="large"
              startIcon={<CasinoIcon />}
              onClick={spin}
              disabled={spinning || count === 0}
              sx={{ px: 5, fontSize: '1.125rem' }}
            >
              {spinning ? t('Đang quay…') : t('Quay')}
            </Button>
            {count === 0 && (
              <Typography color="text.secondary">{t('Hãy nhập ít nhất một mục vào danh sách.')}</Typography>
            )}
          </Stack>
        </Section>
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Section
            title={t('Danh sách ({count})', { count: count.toLocaleString(locale()) })}
            action={
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                <Button size="small" startIcon={<ShuffleIcon />} disabled={spinning} onClick={() => setText(shuffle(entries).join('\n'))}>
                  {t('Xáo trộn')}
                </Button>
                <Button
                  size="small"
                  startIcon={<SortByAlphaIcon />}
                  disabled={spinning}
                  onClick={() => setText([...entries].sort((a, b) => a.localeCompare(b, locale())).join('\n'))}
                >
                  {t('Sắp xếp')}
                </Button>
                <Button size="small" color="inherit" startIcon={<DeleteSweepIcon />} disabled={spinning} onClick={() => setText('')}>
                  {t('Xoá hết')}
                </Button>
              </Stack>
            }
          >
            <TextField
              multiline
              fullWidth
              minRows={8}
              maxRows={16}
              value={text}
              disabled={spinning}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Mỗi dòng một tên')}
              helperText={
                tooMany
                  ? t('Chỉ dùng {max} mục đầu tiên.', { max: MAX_ENTRIES.toLocaleString(locale()) })
                  : t('Mỗi dòng một mục. Danh sách tự lưu lại trên máy này.')
              }
              slotProps={{ htmlInput: { 'aria-label': t('Danh sách mục trên vòng quay') } }}
            />
          </Section>
          {history.length > 0 && (
            <Section
              title={t('Kết quả đã quay')}
              action={
                <Stack direction="row" spacing={0.5}>
                  <CopyButton text={history.join('\n')} />
                  <Button size="small" color="inherit" onClick={() => setHistory([])}>
                    {t('Xoá')}
                  </Button>
                </Stack>
              }
            >
              <Box component="ol" sx={{ m: 0, pl: 3, maxHeight: 240, overflow: 'auto' }}>
                {history.map((h, i) => (
                  <Typography component="li" key={i} sx={{ py: 0.25, overflowWrap: 'anywhere' }}>
                    {h}
                  </Typography>
                ))}
              </Box>
            </Section>
          )}
        </Stack>
      </Box>

      <Dialog
        open={!!winner}
        onClose={() => setWinner(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 4,
              p: '5px',
              bgcolor: 'transparent',
              backgroundImage: 'none',
              boxShadow: '0 20px 60px rgba(131, 56, 236, 0.35)',
              // viền cầu vồng xoay quanh hộp
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-50%',
                background: `conic-gradient(${[...PARTY_COLORS, PARTY_COLORS[0]].join(', ')})`,
                animation: `${spinBorder} 3s linear infinite`,
              },
              '@media (prefers-reduced-motion: reduce)': { '&::before': { animation: 'none' } },
            },
          },
        }}
      >
        {winner && (
          <Box sx={{ position: 'relative', borderRadius: 3.5, bgcolor: 'background.paper', overflow: 'hidden' }}>
            {/* nền loang màu nhẹ theo màu ô trúng */}
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                inset: 0,
                background: `radial-gradient(circle at 50% 0%, ${winner.color}66, transparent 60%), radial-gradient(circle at 0% 100%, #ff006e22, transparent 50%), radial-gradient(circle at 100% 100%, #3a86ff22, transparent 50%)`,
              }}
            />
            {SPARKLES.map((sp, i) => (
              <Box
                key={i}
                aria-hidden
                sx={{
                  position: 'absolute',
                  top: sp.top,
                  left: sp.left,
                  fontSize: '1.4rem',
                  color: PARTY_COLORS[(i * 3) % PARTY_COLORS.length],
                  animation: `${twinkle} 1.6s ease-in-out ${sp.d}s infinite`,
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 0.8 },
                }}
              >
                ✦
              </Box>
            ))}
            <DialogContent sx={{ position: 'relative', textAlign: 'center', pt: 3 }}>
              <Box aria-hidden sx={{ display: 'flex', justifyContent: 'center', gap: 1, fontSize: '2rem', mb: 1 }}>
                {EMOJIS.map((e, i) => (
                  <Box
                    key={i}
                    component="span"
                    sx={{
                      display: 'inline-block',
                      animation: `${bounce} 1s ease-in-out ${i * 0.12}s infinite`,
                      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                    }}
                  >
                    {e}
                  </Box>
                ))}
              </Box>
              <Typography
                sx={{
                  fontSize: '1.375rem',
                  fontWeight: 900,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  backgroundImage: RAINBOW,
                  backgroundSize: '300% 100%',
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                  animation: `${rainbowShift} 4s linear infinite`,
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                }}
              >
                {t('Chúc mừng!')}
              </Typography>
              <Typography color="text.secondary" sx={{ fontSize: '1.125rem', mt: 0.5 }}>
                {t('Kết quả là')}
              </Typography>
              <Box
                sx={{
                  mt: 2,
                  mx: 'auto',
                  px: 3.5,
                  py: 2.5,
                  borderRadius: 3,
                  background: `linear-gradient(135deg, ${winner.color}, #ffffff 160%)`,
                  border: '3px solid #fff',
                  boxShadow: `0 0 0 4px ${winner.color}, 0 10px 30px ${winner.color}aa`,
                  color: TEXT_COLOR,
                  display: 'inline-block',
                  maxWidth: '100%',
                  animation: `${pop} 650ms cubic-bezier(.2,.9,.3,1.3)`,
                  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                }}
              >
                <Typography role="status" sx={{ fontSize: '2.25rem', fontWeight: 900, overflowWrap: 'anywhere', lineHeight: 1.2 }}>
                  {winner.name}
                </Typography>
              </Box>
            </DialogContent>
            <DialogActions sx={{ position: 'relative', justifyContent: 'center', flexWrap: 'wrap', gap: 1, pb: 3 }}>
              <Button color="inherit" onClick={removeWinner}>
                {t('Bỏ khỏi vòng quay')}
              </Button>
              <Button
                variant="contained"
                onClick={() => setWinner(null)}
                autoFocus
                disableFocusRipple
                sx={{
                  backgroundImage: 'linear-gradient(90deg, #ff006e, #8338ec, #3a86ff)',
                  color: '#fff',
                  fontWeight: 800,
                  px: 3,
                  '&:hover': { backgroundImage: 'linear-gradient(90deg, #e0005f, #7028d4, #2a6fe0)' },
                }}
              >
                {t('Đóng')}
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setWinner(null)
                  spin()
                }}
              >
                {t('Quay tiếp')}
              </Button>
            </DialogActions>
          </Box>
        )}
      </Dialog>
    </Stack>
  )
}
