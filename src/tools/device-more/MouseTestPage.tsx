import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { StatGrid } from '../text/ui.tsx'

/** Hai lần bấm cùng nút cách nhau dưới ngưỡng này gần như chắc chắn là công tắc bị "dội" (chatter), không phải tay người. */
const CHATTER_MS = 80

const BUTTONS = [t('Trái'), t('Giữa (con lăn)'), t('Phải'), t('Lùi (Back)'), t('Tiến (Forward)')]

interface BtnStat {
  clicks: number
  /** Khoảng cách giữa hai lần nhấn gần nhất (ms) */
  last: number | null
  min: number | null
  chatter: number
}

const emptyStats = (): BtnStat[] => BUTTONS.map(() => ({ clicks: 0, last: null, min: null, chatter: 0 }))

const RATES = [125, 250, 500, 1000, 2000, 4000, 8000]

function MouseSvg({ pressed, tested }: { pressed: Set<number>; tested: Set<number> }) {
  const theme = useTheme()
  const fill = (b: number) => (pressed.has(b) ? theme.palette.primary.main : tested.has(b) ? theme.palette.success.light : theme.palette.background.paper)
  const stroke = theme.palette.text.secondary
  return (
    <svg viewBox="0 0 160 240" width="140" height="210" role="img" aria-label={t('Sơ đồ chuột')}>
      {/* thân */}
      <path d="M20 100 L20 170 Q20 230 80 230 Q140 230 140 170 L140 100 Z" fill={theme.palette.background.paper} stroke={stroke} strokeWidth="3" />
      {/* nút trái / phải */}
      <path d="M20 100 L20 70 Q20 12 78 10 L78 100 Z" fill={fill(0)} stroke={stroke} strokeWidth="3" />
      <path d="M140 100 L140 70 Q140 12 82 10 L82 100 Z" fill={fill(2)} stroke={stroke} strokeWidth="3" />
      {/* con lăn */}
      <rect x="70" y="32" width="20" height="44" rx="10" fill={fill(1)} stroke={stroke} strokeWidth="3" />
      {/* nút cạnh: tiến ở trên, lùi ở dưới */}
      <rect x="4" y="112" width="14" height="30" rx="5" fill={fill(4)} stroke={stroke} strokeWidth="2.5" />
      <rect x="4" y="148" width="14" height="30" rx="5" fill={fill(3)} stroke={stroke} strokeWidth="2.5" />
    </svg>
  )
}

export default function MouseTestPage() {
  const areaRef = useRef<HTMLDivElement>(null)
  const [pressed, setPressed] = useState<Set<number>>(new Set())
  const [tested, setTested] = useState<Set<number>>(new Set())
  const [stats, setStats] = useState<BtnStat[]>(emptyStats)
  const [dbl, setDbl] = useState(0)
  const [wheel, setWheel] = useState({ up: 0, down: 0, left: 0, right: 0, lastDelta: 0, mode: 0 })
  const [rate, setRate] = useState<{ now: number; max: number; source: string } | null>(null)
  const [log, setLog] = useState<string[]>([])
  const lastDown = useRef<(number | null)[]>(BUTTONS.map(() => null))
  const stamps = useRef<number[]>([])
  const maxRate = useRef(0)

  const reset = () => {
    setPressed(new Set())
    setTested(new Set())
    setStats(emptyStats())
    setDbl(0)
    setWheel({ up: 0, down: 0, left: 0, right: 0, lastDelta: 0, mode: 0 })
    setRate(null)
    setLog([])
    lastDown.current = BUTTONS.map(() => null)
    stamps.current = []
    maxRate.current = 0
  }

  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    const push = (s: string) => setLog((l) => [s, ...l].slice(0, 14))

    const onDown = (e: MouseEvent) => {
      e.preventDefault()
      const b = e.button
      if (b < 0 || b > 4) return
      const now = e.timeStamp
      const prev = lastDown.current[b]
      lastDown.current[b] = now
      const gap = prev === null ? null : now - prev
      setPressed((s) => new Set(s).add(b))
      setTested((s) => (s.has(b) ? s : new Set(s).add(b)))
      setStats((st) =>
        st.map((x, i) =>
          i !== b
            ? x
            : {
                clicks: x.clicks + 1,
                last: gap,
                min: gap === null ? x.min : x.min === null ? gap : Math.min(x.min, gap),
                chatter: x.chatter + (gap !== null && gap < CHATTER_MS ? 1 : 0),
              },
        ),
      )
      push(gap !== null && gap < 1000 ? `${BUTTONS[b]} ↓  +${Math.round(gap)} ms${gap < CHATTER_MS ? ' ⚠' : ''}` : `${BUTTONS[b]} ↓`)
    }
    const onUp = (e: MouseEvent) => {
      // Chặn nút Back/Forward làm trang lùi/tiến
      e.preventDefault()
      setPressed((s) => {
        const n = new Set(s)
        n.delete(e.button)
        return n
      })
    }
    const onDbl = (e: MouseEvent) => {
      e.preventDefault()
      setDbl((n) => n + 1)
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setWheel((w) => ({
        up: w.up + (e.deltaY < 0 ? 1 : 0),
        down: w.down + (e.deltaY > 0 ? 1 : 0),
        left: w.left + (e.deltaX < 0 ? 1 : 0),
        right: w.right + (e.deltaX > 0 ? 1 : 0),
        lastDelta: e.deltaY || e.deltaX,
        mode: e.deltaMode,
      }))
    }
    const prevent = (e: Event) => e.preventDefault()

    const raw = 'onpointerrawupdate' in window
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const list = !raw && typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : []
      const times = list.length ? list.map((c) => c.timeStamp) : [e.timeStamp]
      const arr = stamps.current
      for (const ts of times) if (!arr.length || ts > arr[arr.length - 1]) arr.push(ts)
      if (arr.length > 400) arr.splice(0, arr.length - 400)
    }
    const moveEvent = raw ? 'pointerrawupdate' : 'pointermove'

    el.addEventListener('mousedown', onDown)
    el.addEventListener('mouseup', onUp)
    el.addEventListener('auxclick', prevent)
    el.addEventListener('contextmenu', prevent)
    el.addEventListener('dblclick', onDbl)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener(moveEvent, onMove as EventListener)

    // Ước lượng tần số: trung vị khoảng cách giữa các sự kiện liên tiếp lúc chuột đang di chuyển
    const timer = window.setInterval(() => {
      const arr = stamps.current
      const nowTs = performance.now()
      const recent = arr.filter((s) => nowTs - s < 600)
      if (recent.length < 20) return
      const gaps = recent.slice(1).map((s, i) => s - recent[i]).filter((g) => g > 0 && g < 25).sort((a, b) => a - b)
      if (gaps.length < 15) return
      const hz = 1000 / gaps[Math.floor(gaps.length / 2)]
      maxRate.current = Math.max(maxRate.current, hz)
      setRate({ now: hz, max: maxRate.current, source: raw ? 'pointerrawupdate' : 'pointermove' })
    }, 250)

    return () => {
      el.removeEventListener('mousedown', onDown)
      el.removeEventListener('mouseup', onUp)
      el.removeEventListener('auxclick', prevent)
      el.removeEventListener('contextmenu', prevent)
      el.removeEventListener('dblclick', onDbl)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener(moveEvent, onMove as EventListener)
      window.clearInterval(timer)
    }
  }, [])

  const chatterTotal = stats.reduce((n, s) => n + s.chatter, 0)
  const nearest = rate ? RATES.reduce((b, r) => (Math.abs(Math.log(r / rate.max)) < Math.abs(Math.log(b / rate.max)) ? r : b), RATES[0]) : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra chuột')}
        description={t('Kiểm tra từng nút (cả nút giữa, Back/Forward), phát hiện lỗi tự nhấp đúp do công tắc hỏng, đếm con lăn và ước lượng tần số gửi tín hiệu (polling rate).')}
      />

      <Section
        title={t('Vùng thử — bấm, lăn và di chuột ở đây')}
        action={
          <Button startIcon={<RestartAltIcon />} onClick={reset}>
            {t('Làm lại')}
          </Button>
        }
      >
        <Box
          ref={areaRef}
          sx={{
            border: 2,
            borderStyle: 'dashed',
            borderColor: pressed.size ? 'primary.main' : 'divider',
            borderRadius: 2,
            minHeight: 280,
            p: 2,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: 'center',
            gap: 3,
            userSelect: 'none',
            cursor: 'crosshair',
            touchAction: 'none',
          }}
        >
          <MouseSvg pressed={pressed} tested={tested} />
          <Stack spacing={1} sx={{ flexGrow: 1, minWidth: 0, alignSelf: 'stretch' }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {BUTTONS.map((b, i) => (
                <Chip key={b} label={b} color={pressed.has(i) ? 'primary' : tested.has(i) ? 'success' : 'default'} variant={tested.has(i) || pressed.has(i) ? 'filled' : 'outlined'} />
              ))}
            </Stack>
            <Box sx={{ fontFamily: MONO, fontSize: '0.9rem', color: 'text.secondary', minHeight: 160 }}>
              {log.length ? log.map((l, i) => <div key={i}>{l}</div>) : t('Chưa có thao tác nào.')}
            </Box>
          </Stack>
        </Box>
      </Section>

      {chatterTotal > 0 && (
        <Alert severity="error">
          {t('Phát hiện {count} lần nhấn lặp dưới {ms} ms — tay người không bấm nhanh vậy được. Công tắc của nút này có thể đã mòn (lỗi tự nhấp đúp).', { count: chatterTotal, ms: CHATTER_MS })}
        </Alert>
      )}

      <Section title={t('Các nút')}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 520 }}>
            <TableHead>
              <TableRow>
                <TableCell>{t('Nút')}</TableCell>
                <TableCell align="right">{t('Số lần nhấn')}</TableCell>
                <TableCell align="right">{t('Khoảng cách gần nhất')}</TableCell>
                <TableCell align="right">{t('Ngắn nhất')}</TableCell>
                <TableCell align="right">{t('Nhấn dội (< {ms} ms)', { ms: CHATTER_MS })}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {stats.map((s, i) => (
                <TableRow key={i}>
                  <TableCell sx={{ fontWeight: 600 }}>{BUTTONS[i]}</TableCell>
                  <TableCell align="right">{s.clicks}</TableCell>
                  <TableCell align="right">{s.last !== null ? `${Math.round(s.last)} ms` : '—'}</TableCell>
                  <TableCell align="right">{s.min !== null ? `${Math.round(s.min)} ms` : '—'}</TableCell>
                  <TableCell align="right">
                    {s.chatter > 0 ? <Chip size="small" color="error" label={s.chatter} /> : s.clicks > 1 ? <Chip size="small" color="success" label="0" /> : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          {t('Nhấp đúp thật thường cách nhau 100–250 ms. Bấm một lần mà thấy hai lần nhấn cách nhau dưới 80 ms là dấu hiệu công tắc hỏng. Sự kiện dblclick của hệ điều hành: {count} lần.', { count: dbl })}
        </Typography>
      </Section>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Section title={t('Con lăn')}>
          <StatGrid
            min={110}
            items={[
              { label: t('Lăn lên'), value: wheel.up },
              { label: t('Lăn xuống'), value: wheel.down },
              { label: t('Sang trái'), value: wheel.left },
              { label: t('Sang phải'), value: wheel.right },
            ]}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {t('Bước gần nhất: {delta} ({unit}). Lăn đều một chiều mà bộ đếm chiều ngược lại cũng tăng → bộ mã hoá con lăn bị bẩn/mòn.', {
              delta: Math.round(wheel.lastDelta * 10) / 10,
              unit: wheel.mode === 1 ? t('dòng') : wheel.mode === 2 ? t('trang') : 'px',
            })}
          </Typography>
        </Section>
        <Section title={t('Tần số gửi tín hiệu (polling rate)')}>
          <StatGrid
            min={130}
            items={[
              { label: t('Hiện tại'), value: rate ? `${Math.round(rate.now)} Hz` : '—' },
              { label: t('Cao nhất'), value: rate ? `${Math.round(rate.max)} Hz` : '—', primary: true, hint: nearest ? t('≈ {hz} Hz', { hz: nearest }) : undefined },
            ]}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {rate
              ? t('Đo bằng sự kiện {source}. Di chuột nhanh, liên tục theo vòng tròn trong vùng thử vài giây.', { source: rate.source })
              : t('Di chuột nhanh, liên tục theo vòng tròn trong vùng thử vài giây.')}{' '}
            {t('Trình duyệt có thể gộp sự kiện theo khung hình nên con số thấp hơn thực tế với chuột 2000 Hz trở lên.')}
          </Typography>
        </Section>
      </Box>
    </Stack>
  )
}
