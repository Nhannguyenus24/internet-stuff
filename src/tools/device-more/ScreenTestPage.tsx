import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import FullscreenIcon from '@mui/icons-material/Fullscreen'
import RefreshIcon from '@mui/icons-material/Refresh'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { StatGrid } from '../text/ui.tsx'

interface Pattern {
  id: string
  label: string
  background: string
  /** Màu chữ gợi ý hiện trên nền này */
  ink: string
  hint?: string
}

const GRID_LINES =
  'linear-gradient(rgba(255,255,255,0.55) 1px, transparent 1px) 0 0 / 10% 10%, linear-gradient(90deg, rgba(255,255,255,0.55) 1px, transparent 1px) 0 0 / 10% 10%'

const PATTERNS: Pattern[] = [
  { id: 'black', label: t('Đen'), background: '#000', ink: '#fff', hint: t('Tìm chấm sáng (điểm kẹt) và hở sáng ở mép.') },
  { id: 'white', label: t('Trắng'), background: '#fff', ink: '#000', hint: t('Tìm chấm đen (điểm chết) và bụi trong màn.') },
  { id: 'red', label: t('Đỏ'), background: '#f00', ink: '#fff', hint: t('Chấm khác màu = điểm ảnh con bị kẹt.') },
  { id: 'green', label: t('Xanh lá'), background: '#0f0', ink: '#000', hint: t('Chấm khác màu = điểm ảnh con bị kẹt.') },
  { id: 'blue', label: t('Xanh dương'), background: '#00f', ink: '#fff', hint: t('Chấm khác màu = điểm ảnh con bị kẹt.') },
  { id: 'cyan', label: 'Cyan', background: '#0ff', ink: '#000' },
  { id: 'magenta', label: 'Magenta', background: '#f0f', ink: '#000' },
  { id: 'yellow', label: t('Vàng'), background: '#ff0', ink: '#000' },
  { id: 'gray', label: t('Xám 50%'), background: '#808080', ink: '#fff', hint: t('Màu phải đều khắp màn hình — chỗ loang, tối góc là lỗi đồng đều.') },
  {
    id: 'uniformity',
    label: t('Lưới đồng đều'),
    background: `${GRID_LINES}, #404040`,
    ink: '#fff',
    hint: t('So độ sáng 100 ô: các ô phải sáng như nhau; đường kẻ phải thẳng, không méo.'),
  },
  {
    id: 'gray-gradient',
    label: t('Dải xám'),
    background: 'linear-gradient(90deg, #000, #fff)',
    ink: '#f00',
    hint: t('Chuyển màu phải mượt; thấy các sọc/bậc rõ rệt là màn bị banding (ít bit màu).'),
  },
  { id: 'red-gradient', label: t('Dải đỏ'), background: 'linear-gradient(90deg, #000, #f00)', ink: '#fff' },
  { id: 'green-gradient', label: t('Dải xanh lá'), background: 'linear-gradient(90deg, #000, #0f0)', ink: '#fff' },
  { id: 'blue-gradient', label: t('Dải xanh dương'), background: 'linear-gradient(90deg, #000, #00f)', ink: '#fff' },
  {
    id: 'steps',
    label: t('Thang xám 32 bậc'),
    background: `linear-gradient(90deg, ${Array.from({ length: 32 }, (_, i) => {
      const v = Math.round((i / 31) * 255)
      return `rgb(${v},${v},${v}) ${(i / 32) * 100}% ${((i + 1) / 32) * 100}%`
    }).join(', ')})`,
    ink: '#f00',
    hint: t('Phải phân biệt được cả 32 bậc, kể cả các bậc tối nhất và sáng nhất.'),
  },
  {
    id: 'near-black',
    label: t('Bậc tối'),
    background: `linear-gradient(90deg, ${Array.from({ length: 16 }, (_, i) => `rgb(${i},${i},${i}) ${(i / 16) * 100}% ${((i + 1) / 16) * 100}%`).join(', ')})`,
    ink: '#888',
    hint: t('16 bậc đen gần nhau (0–15). Màn tốt thấy được ranh giới vài bậc đầu trong phòng tối.'),
  },
]

/** Tần số quét đo bằng requestAnimationFrame: trung vị khoảng cách giữa các khung. */
function measureRefresh(frames = 120): Promise<{ hz: number; jitter: number }> {
  return new Promise((resolve) => {
    const stamps: number[] = []
    const step = (ts: number) => {
      stamps.push(ts)
      if (stamps.length <= frames) requestAnimationFrame(step)
      else {
        const d = stamps.slice(1).map((s, i) => s - stamps[i]).sort((a, b) => a - b)
        const median = d[Math.floor(d.length / 2)]
        const p10 = d[Math.floor(d.length * 0.1)]
        const p90 = d[Math.floor(d.length * 0.9)]
        resolve({ hz: 1000 / median, jitter: p90 - p10 })
      }
    }
    requestAnimationFrame(step)
  })
}

const COMMON_HZ = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 170, 180, 200, 240, 280, 360, 480, 500, 540]

function nearestHz(hz: number): number {
  return COMMON_HZ.reduce((best, h) => (Math.abs(h - hz) < Math.abs(best - hz) ? h : best), COMMON_HZ[0])
}

function mq(q: string): boolean {
  return typeof matchMedia === 'function' && matchMedia(q).matches
}

function readScreen() {
  const dpr = window.devicePixelRatio || 1
  return {
    w: screen.width,
    h: screen.height,
    availW: screen.availWidth,
    availH: screen.availHeight,
    vw: window.innerWidth,
    vh: window.innerHeight,
    dpr,
    depth: screen.colorDepth,
    gamut: mq('(color-gamut: rec2020)') ? 'Rec.2020' : mq('(color-gamut: p3)') ? 'Display P3' : mq('(color-gamut: srgb)') ? 'sRGB' : '—',
    hdr: mq('(dynamic-range: high)'),
    orientation: screen.orientation?.type ?? '—',
    extended: (screen as Screen & { isExtended?: boolean }).isExtended,
  }
}

export default function ScreenTestPage() {
  const [info, setInfo] = useState(readScreen)
  const [refresh, setRefresh] = useState<{ hz: number; jitter: number } | null>(null)
  const [measuring, setMeasuring] = useState(true)
  const [active, setActive] = useState<number | null>(null)
  const [showHint, setShowHint] = useState(true)
  const overlayRef = useRef<HTMLDivElement>(null)
  const hintTimer = useRef<number | undefined>(undefined)

  const measure = useCallback(async () => {
    setMeasuring(true)
    // bỏ vài khung đầu (trang vừa vẽ xong thường giật)
    await measureRefresh(10)
    setRefresh(await measureRefresh(150))
    setMeasuring(false)
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      await measureRefresh(10)
      const r = await measureRefresh(150)
      if (!alive) return
      setRefresh(r)
      setMeasuring(false)
    })()
    const update = () => setInfo(readScreen())
    window.addEventListener('resize', update)
    screen.orientation?.addEventListener?.('change', update)
    return () => {
      alive = false
      window.removeEventListener('resize', update)
      screen.orientation?.removeEventListener?.('change', update)
    }
  }, [])

  const flashHint = useCallback(() => {
    setShowHint(true)
    window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setShowHint(false), 2500)
  }, [])

  const open = (i: number) => {
    setActive(i)
    flashHint()
    // requestFullscreen phải gọi ngay trong sự kiện bấm
    const el = document.documentElement
    el.requestFullscreen?.().catch(() => {})
  }

  const close = useCallback(() => {
    setActive(null)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])

  const go = useCallback(
    (delta: number) => {
      setActive((a) => (a === null ? a : (a + delta + PATTERNS.length) % PATTERNS.length))
      flashHint()
    },
    [flashHint],
  )

  useEffect(() => {
    if (active === null) return
    overlayRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') go(1)
      else if (e.key === 'ArrowLeft' || e.key === 'Backspace' || e.key === 'PageUp') go(-1)
      else if (e.key.toLowerCase() === 'h') setShowHint((s) => !s)
      else return
      e.preventDefault()
    }
    // Thoát toàn màn hình bằng phím của trình duyệt → đóng luôn lớp phủ
    const onFs = () => {
      if (!document.fullscreenElement) setActive(null)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFs)
    }
  }, [active, close, go])

  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  const p = active !== null ? PATTERNS[active] : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra màn hình / điểm chết')}
        description={t('Phủ toàn màn hình bằng các màu đơn sắc, dải chuyển màu và lưới để tìm điểm chết, điểm kẹt, hở sáng, banding; đo tần số quét thực tế.')}
      />

      <Section title={t('Mẫu kiểm tra')} action={<Button startIcon={<FullscreenIcon />} variant="contained" onClick={() => open(0)}>{t('Bắt đầu toàn màn hình')}</Button>}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t('Bấm chuột, phím → hoặc Space để sang màu kế; ← để quay lại; H ẩn/hiện chú thích; Esc để thoát. Lau sạch màn hình và nhìn kỹ từng vùng.')}
        </Typography>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(120px, 100%), 1fr))' }}>
          {PATTERNS.map((pt, i) => (
            <ButtonBase
              key={pt.id}
              onClick={() => open(i)}
              sx={{ flexDirection: 'column', alignItems: 'stretch', borderRadius: 2, border: 1, borderColor: 'divider', overflow: 'hidden', textAlign: 'start' }}
            >
              <Box sx={{ height: 56, background: pt.background }} />
              <Typography variant="body2" sx={{ px: 1, py: 0.75, fontWeight: 600 }}>
                {pt.label}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      </Section>

      <Section
        title={t('Thông tin màn hình')}
        action={
          <Button startIcon={<RefreshIcon />} onClick={() => void measure()} loading={measuring}>
            {t('Đo lại tần số quét')}
          </Button>
        }
      >
        <StatGrid
          min={170}
          items={[
            {
              label: t('Tần số quét (đo được)'),
              value: refresh ? `${refresh.hz.toFixed(1)} Hz` : '…',
              hint: refresh ? t('≈ {hz} Hz · dao động {jitter} ms', { hz: nearestHz(refresh.hz), jitter: refresh.jitter.toFixed(2) }) : undefined,
              primary: true,
            },
            { label: t('Độ phân giải (CSS px)'), value: `${info.w} × ${info.h}` },
            { label: t('Độ phân giải thực (ước tính)'), value: `${Math.round(info.w * info.dpr)} × ${Math.round(info.h * info.dpr)}` },
            { label: t('Tỉ lệ điểm ảnh (DPR)'), value: `${+info.dpr.toFixed(3)}×` },
            { label: t('Khung trình duyệt'), value: `${info.vw} × ${info.vh}` },
            { label: t('Vùng dùng được'), value: `${info.availW} × ${info.availH}` },
            { label: t('Độ sâu màu'), value: t('{bits} bit', { bits: info.depth }) },
            { label: t('Gam màu'), value: info.gamut },
            { label: 'HDR', value: info.hdr ? t('Có') : t('Không') },
            { label: t('Hướng màn hình'), value: info.orientation },
            ...(info.extended !== undefined ? [{ label: t('Nhiều màn hình'), value: info.extended ? t('Có') : t('Không') }] : []),
          ]}
        />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          {t('Tần số quét đo theo nhịp vẽ của trình duyệt — tắt chế độ tiết kiệm pin và giữ tab ở trên cùng để đo chính xác. Độ phân giải thực = CSS px × DPR, có thể lệch nếu hệ điều hành đang phóng to.')}
        </Typography>
      </Section>

      <Alert severity="info">
        {t('Điểm chết (luôn đen) thấy rõ trên nền trắng; điểm kẹt (luôn sáng một màu) thấy rõ trên nền đen. Điểm kẹt đôi khi hết sau khi chạy video nhấp nháy nhanh vài phút; điểm chết thì không sửa được bằng phần mềm.')}
      </Alert>

      {p && (
        <Box
          ref={overlayRef}
          tabIndex={-1}
          role="dialog"
          aria-label={p.label}
          onClick={() => go(1)}
          onContextMenu={(e) => {
            e.preventDefault()
            go(-1)
          }}
          onMouseMove={() => !showHint && flashHint()}
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: p.background,
            cursor: showHint ? 'pointer' : 'none',
            outline: 'none',
          }}
        >
          {showHint && (
            <IconButton
              aria-label={t('Thoát')}
              onClick={(e) => {
                e.stopPropagation()
                close()
              }}
              sx={{ position: 'absolute', top: 16, right: 16, color: p.ink, border: `1px solid ${p.ink}` }}
            >
              <CloseIcon />
            </IconButton>
          )}
          {showHint && (
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                bottom: 32,
                transform: 'translateX(-50%)',
                color: p.ink,
                border: `1px solid ${p.ink}`,
                borderRadius: 2,
                px: 2,
                py: 1,
                textAlign: 'center',
                maxWidth: '90vw',
                pointerEvents: 'none',
              }}
            >
              <Typography sx={{ fontWeight: 700, color: 'inherit' }}>
                {(active ?? 0) + 1}/{PATTERNS.length} · {p.label}
              </Typography>
              {p.hint && <Typography variant="body2" sx={{ color: 'inherit' }}>{p.hint}</Typography>}
              <Typography variant="caption" sx={{ color: 'inherit', opacity: 0.8 }}>
                {t('Bấm / → kế tiếp · chuột phải / ← quay lại · H ẩn chữ · Esc thoát')}
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Stack>
  )
}
