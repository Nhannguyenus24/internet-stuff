import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import ReplayIcon from '@mui/icons-material/Replay'
import StopIcon from '@mui/icons-material/Stop'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { formatBytes } from '../../lib/format.ts'
import { fmtMbps, runSpeedTest, type Phase, type Point, type SpeedState } from './engine.ts'

const STORE = 'internet-stuff-speedtest-history'

interface HistoryItem {
  at: number
  down: number
  up: number
  ping: number
  jitter: number
}

function loadHistory(): HistoryItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown
    return Array.isArray(v) ? (v as HistoryItem[]).filter((x) => x && typeof x.down === 'number').slice(0, 10) : []
  } catch {
    return []
  }
}

const PHASE_LABEL: Record<Phase, string> = {
  latency: t('Đang đo độ trễ (ping)…'),
  download: t('Đang đo tốc độ tải xuống…'),
  upload: t('Đang đo tốc độ tải lên…'),
  done: t('Đã đo xong'),
}

// Thang đồng hồ: chia theo căn bậc ba để vùng tốc độ thấp không bị dồn cục
const MAX = 1000
const TICKS = [0, 5, 10, 25, 50, 100, 250, 500, 1000]
const pos = (v: number) => Math.cbrt(Math.min(Math.max(v, 0), MAX)) / Math.cbrt(MAX)

function Gauge({ value, label, color }: { value: number | undefined; label: string; color: string }) {
  const theme = useTheme()
  const cx = 150
  const cy = 150
  const r = 120
  // Cung 240°: từ 150° tới 390° (đo theo chiều kim đồng hồ từ trục x)
  const angle = (p: number) => ((150 + 240 * p) * Math.PI) / 180
  const pt = (p: number, rr = r) => [cx + rr * Math.cos(angle(p)), cy + rr * Math.sin(angle(p))] as const
  const arc = (p0: number, p1: number) => {
    const [x0, y0] = pt(p0)
    const [x1, y1] = pt(p1)
    const large = (p1 - p0) * 240 > 180 ? 1 : 0
    return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`
  }
  const p = value === undefined ? 0 : pos(value)
  const [nx, ny] = pt(p, r - 28)
  return (
    <Box sx={{ width: '100%', maxWidth: 360, mx: 'auto' }}>
      <svg viewBox="0 0 300 260" width="100%" role="img" aria-label={`${label}: ${value === undefined ? '—' : `${fmtMbps(value, locale())} Mbps`}`}>
        <path d={arc(0, 1)} stroke={theme.palette.divider} strokeWidth={18} fill="none" strokeLinecap="round" />
        {p > 0.001 && <path d={arc(0, p)} stroke={color} strokeWidth={18} fill="none" strokeLinecap="round" />}
        {TICKS.map((v) => {
          const [tx, ty] = pt(pos(v), r - 34)
          return (
            <text key={v} x={tx} y={ty} fontSize="12" textAnchor="middle" dominantBaseline="middle" fill={theme.palette.text.secondary}>
              {v}
            </text>
          )
        })}
        {value !== undefined && <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={theme.palette.text.primary} strokeWidth={4} strokeLinecap="round" />}
        <circle cx={cx} cy={cy} r={7} fill={theme.palette.text.primary} />
        <text x={cx} y={cy + 58} textAnchor="middle" fontSize="40" fontWeight="700" fill={theme.palette.text.primary} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {value === undefined ? '—' : fmtMbps(value, locale())}
        </text>
        <text x={cx} y={cy + 84} textAnchor="middle" fontSize="15" fill={theme.palette.text.secondary}>
          Mbps · {label}
        </text>
      </svg>
    </Box>
  )
}

function Graph({ down, up }: { down: Point[]; up: Point[] }) {
  const theme = useTheme()
  const W = 600
  const H = 140
  const tMax = Math.max(10, ...down.map((p) => p.t), ...up.map((p) => p.t))
  const vMax = Math.max(1, ...down.map((p) => p.mbps), ...up.map((p) => p.mbps)) * 1.1
  const line = (pts: Point[]) => pts.map((p) => `${((p.t / tMax) * W).toFixed(1)},${(H - (p.mbps / vMax) * H).toFixed(1)}`).join(' ')
  return (
    <Box>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={t('Đồ thị tốc độ theo thời gian')}>
        <line x1={0} y1={H - 0.5} x2={W} y2={H - 0.5} stroke={theme.palette.divider} />
        {down.length > 1 && <polyline points={line(down)} fill="none" stroke={theme.palette.primary.main} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
        {up.length > 1 && <polyline points={line(up)} fill="none" stroke={theme.palette.secondary.main} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
      </svg>
      <Stack direction="row" spacing={2} sx={{ mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 14, height: 4, bgcolor: 'primary.main', borderRadius: 1 }} /> {t('Tải xuống')}
        </Box>
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 14, height: 4, bgcolor: 'secondary.main', borderRadius: 1 }} /> {t('Tải lên')}
        </Box>
        <Box component="span" sx={{ ml: 'auto !important' }}>
          {t('tối đa {v} Mbps', { v: fmtMbps(vMax / 1.1, locale()) })}
        </Box>
      </Stack>
    </Box>
  )
}

/** Diễn giải kết quả bằng lời cho dễ hiểu. */
function verdict(down: number): string {
  if (down >= 100) return t('Rất nhanh — đủ cho cả nhà cùng xem video 4K, gọi video và tải file lớn.')
  if (down >= 25) return t('Nhanh — xem video 4K, gọi video nhóm và học trực tuyến thoải mái.')
  if (down >= 10) return t('Khá — xem video Full HD và gọi video tốt; nhiều người dùng cùng lúc có thể chậm.')
  if (down >= 3) return t('Trung bình — lướt web, nhắn tin, xem video chất lượng thường.')
  return t('Chậm — chỉ hợp để nhắn tin và đọc tin; video có thể bị giật.')
}

export default function SpeedTestPage() {
  const theme = useTheme()
  const [st, setSt] = useState<SpeedState | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory)
  const ctrl = useRef<AbortController | null>(null)

  useEffect(() => () => ctrl.current?.abort(), [])

  const start = async () => {
    ctrl.current?.abort()
    const c = new AbortController()
    ctrl.current = c
    setError(null)
    setRunning(true)
    try {
      const res = await runSpeedTest({ signal: c.signal, onUpdate: setSt })
      if (res.downMbps !== undefined && res.upMbps !== undefined) {
        const item: HistoryItem = { at: Date.now(), down: res.downMbps, up: res.upMbps, ping: res.pingMs ?? 0, jitter: res.jitterMs ?? 0 }
        setHistory((h) => {
          const next = [item, ...h].slice(0, 10)
          try {
            localStorage.setItem(STORE, JSON.stringify(next))
          } catch {
            // bỏ qua
          }
          return next
        })
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') setError(t('Đã dừng đo.'))
      else setError(t('Không kết nối được tới máy chủ đo tốc độ. Hãy kiểm tra mạng, tắt trình chặn quảng cáo cho trang này rồi thử lại.'))
    } finally {
      setRunning(false)
      if (ctrl.current === c) ctrl.current = null
    }
  }

  const stop = () => ctrl.current?.abort()

  const phase = st?.phase
  const gaugeValue =
    phase === 'download' || phase === 'upload' ? st?.liveMbps : phase === 'done' ? st?.downMbps : undefined
  const gaugeLabel = phase === 'upload' ? t('Tải lên') : t('Tải xuống')
  const gaugeColor = phase === 'upload' ? theme.palette.secondary.main : theme.palette.primary.main
  const ms = (v: number | undefined) => (v === undefined ? '—' : `${v.toLocaleString(locale(), { maximumFractionDigits: v < 10 ? 1 : 0 })} ms`)
  const mb = (v: number | undefined) => (v === undefined ? '—' : `${fmtMbps(v, locale())} Mbps`)
  const fmtTime = (at: number) => new Date(at).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })

  const summary =
    st?.phase === 'done'
      ? [
          `${t('Tải xuống')}: ${mb(st.downMbps)}`,
          `${t('Tải lên')}: ${mb(st.upMbps)}`,
          `${t('Độ trễ (ping)')}: ${ms(st.pingMs)}`,
          `${t('Jitter')}: ${ms(st.jitterMs)}`,
        ].join('\n')
      : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đo tốc độ mạng')}
        description={t('Đo tốc độ tải xuống, tải lên, độ trễ (ping) và độ dao động (jitter) của kết nối Internet — mất khoảng 25 giây.')}
        privacy="online"
        note={t('Bài đo kết nối thẳng từ trình duyệt tới máy chủ đo tốc độ của Cloudflare (speed.cloudflare.com) và truyền dữ liệu ngẫu nhiên — không gửi nội dung nào của bạn. Một lần đo có thể dùng vài trăm MB nếu mạng nhanh; lưu ý khi dùng 4G/5G.')}
      />

      <Section>
        <Stack spacing={2} sx={{ alignItems: 'center' }}>
          <Gauge value={gaugeValue} label={gaugeLabel} color={gaugeColor} />
          <Typography role="status" sx={{ fontSize: '1.125rem', minHeight: 28, textAlign: 'center' }} color="text.secondary">
            {phase ? PHASE_LABEL[phase] : t('Bấm “Bắt đầu đo” để kiểm tra mạng của bạn.')}
          </Typography>
          <Stack direction="row" spacing={1.5}>
            {running ? (
              <Button size="large" variant="outlined" color="error" startIcon={<StopIcon />} onClick={stop}>
                {t('Dừng')}
              </Button>
            ) : (
              <Button size="large" variant="contained" startIcon={st ? <ReplayIcon /> : <PlayArrowIcon />} onClick={() => void start()} sx={{ px: 4, py: 1.25, fontSize: '1.125rem' }}>
                {st ? t('Đo lại') : t('Bắt đầu đo')}
              </Button>
            )}
          </Stack>
          {error && (
            <Alert severity={error === t('Đã dừng đo.') ? 'info' : 'error'} sx={{ width: '100%' }}>
              {error}
            </Alert>
          )}
        </Stack>
      </Section>

      {st && (
        <Section title={t('Kết quả')} action={summary ? <CopyButton text={summary} label={t('Chép kết quả')} /> : undefined}>
          <Stack spacing={2.5}>
            <StatGrid
              min={150}
              items={[
                { label: t('Tải xuống'), value: mb(st.downMbps ?? (phase === 'download' ? st.liveMbps : undefined)), primary: true },
                { label: t('Tải lên'), value: mb(st.upMbps ?? (phase === 'upload' ? st.liveMbps : undefined)), primary: true },
                { label: t('Độ trễ (ping)'), value: ms(st.pingMs), hint: t('càng thấp càng tốt') },
                { label: t('Jitter'), value: ms(st.jitterMs), hint: t('độ dao động của ping') },
              ]}
            />
            {st.phase === 'done' && st.downMbps !== undefined && <Alert severity="success">{verdict(st.downMbps)}</Alert>}
            {(st.downSeries.length > 0 || st.upSeries.length > 0) && <Graph down={st.downSeries} up={st.upSeries} />}
            <Typography variant="body2" color="text.secondary">
              {st.colo && t('Máy chủ đo: Cloudflare {colo}', { colo: st.colo })}
              {st.colo && st.country && ' · '}
              {st.country && t('Bạn đang ở: {country}', { country: st.country })}
              {(st.colo || st.country) && ' · '}
              {t('Dữ liệu đã dùng: {size}', { size: formatBytes(st.usedBytes) })}
            </Typography>
          </Stack>
        </Section>
      )}

      {history.length > 0 && (
        <Section
          title={t('Các lần đo gần đây')}
          action={
            <Button
              size="small"
              onClick={() => {
                setHistory([])
                try {
                  localStorage.removeItem(STORE)
                } catch {
                  // bỏ qua
                }
              }}
            >
              {t('Xoá lịch sử')}
            </Button>
          }
        >
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('Thời điểm')}</TableCell>
                  <TableCell align="right">{t('Tải xuống')}</TableCell>
                  <TableCell align="right">{t('Tải lên')}</TableCell>
                  <TableCell align="right">{t('Ping')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.at}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtTime(h.at)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{mb(h.down)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{mb(h.up)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{ms(h.ping)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t('Lịch sử chỉ lưu trên trình duyệt này.')}
          </Typography>
        </Section>
      )}

      <Section title={t('Mẹo để đo chính xác')}>
        <Typography component="ul" sx={{ pl: 2.5, m: 0, '& li': { mb: 0.75 } }}>
          <li>{t('Tạm dừng các việc đang tải file, xem video hay cập nhật phần mềm trên máy và các máy khác cùng mạng.')}</li>
          <li>{t('Wi-Fi thường chậm hơn cắm dây; đứng gần bộ phát Wi-Fi sẽ cho kết quả tốt hơn.')}</li>
          <li>{t('VPN hoặc trình chặn quảng cáo có thể làm kết quả thấp hơn hoặc chặn bài đo.')}</li>
          <li>{t('Đo vài lần vào các giờ khác nhau để thấy tốc độ thật của gói cước.')}</li>
        </Typography>
      </Section>
    </Stack>
  )
}
