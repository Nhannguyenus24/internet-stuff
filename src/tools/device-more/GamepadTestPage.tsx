import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import SportsEsportsIcon from '@mui/icons-material/SportsEsports'
import VibrationIcon from '@mui/icons-material/Vibration'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'

/** Tên nút theo bố cục "standard" của Gamepad API: Xbox / PlayStation */
const STANDARD_BUTTONS = [
  'A / ✕', 'B / ○', 'X / □', 'Y / △', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2',
  'View / Share', 'Menu / Options', 'L3', 'R3', '↑', '↓', '←', '→', 'Home / PS', 'Touchpad',
]

interface Snap {
  index: number
  id: string
  mapping: string
  timestamp: number
  buttons: { pressed: boolean; touched: boolean; value: number }[]
  axes: number[]
  vibration: boolean
  triggerRumble: boolean
}

function snapshot(): Snap[] {
  const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []
  const out: Snap[] = []
  for (const gp of pads) {
    if (!gp || !gp.connected) continue
    const act = gp.vibrationActuator as (GamepadHapticActuator & { effects?: string[] }) | null | undefined
    out.push({
      index: gp.index,
      id: gp.id,
      mapping: gp.mapping,
      timestamp: gp.timestamp,
      buttons: gp.buttons.map((b) => ({ pressed: b.pressed, touched: b.touched, value: b.value })),
      axes: [...gp.axes],
      vibration: Boolean(act),
      triggerRumble: Boolean(act?.effects?.includes('trigger-rumble')),
    })
  }
  return out
}

interface PadMemory {
  tested: Set<number>
  /** [min, max] đã đạt của từng trục */
  range: [number, number][]
}

function Stick({ x, y, deadzone, label, pressed }: { x: number; y: number; deadzone: number; label: string; pressed: boolean }) {
  const theme = useTheme()
  const mag = Math.min(1.5, Math.hypot(x, y))
  const inDead = mag < deadzone
  const r = 54
  return (
    <Box sx={{ textAlign: 'center' }}>
      <svg viewBox="-64 -64 128 128" width="140" height="140" role="img" aria-label={label}>
        <circle r={r} fill={theme.palette.action.hover} stroke={theme.palette.divider} strokeWidth="2" />
        <circle r={r * deadzone} fill={theme.palette.warning.main} fillOpacity="0.18" stroke={theme.palette.warning.main} strokeDasharray="3 3" />
        <line x1={-r} y1="0" x2={r} y2="0" stroke={theme.palette.divider} />
        <line x1="0" y1={-r} x2="0" y2={r} stroke={theme.palette.divider} />
        <line x1="0" y1="0" x2={x * r} y2={y * r} stroke={theme.palette.primary.main} strokeWidth="2" />
        <circle cx={x * r} cy={y * r} r="8" fill={pressed ? theme.palette.secondary.main : inDead ? theme.palette.text.disabled : theme.palette.primary.main} />
      </svg>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography variant="caption" sx={{ fontFamily: MONO, display: 'block' }}>
        x {x.toFixed(3)} · y {y.toFixed(3)}
      </Typography>
      <Typography variant="caption" color={inDead ? 'text.secondary' : 'text.primary'} sx={{ fontFamily: MONO, display: 'block' }}>
        {t('độ lệch {mag}', { mag: mag.toFixed(3) })}
      </Typography>
    </Box>
  )
}

function PadCard({ pad, memory, deadzone }: { pad: Snap; memory: PadMemory | undefined; deadzone: number }) {
  const standard = pad.mapping === 'standard'
  const [drift, setDrift] = useState<{ running: boolean; result: number[] | null }>({ running: false, result: null })
  const [vibeMsg, setVibeMsg] = useState('')

  const sticks: [number, number, string, number][] = standard
    ? [
        [0, 1, t('Cần trái'), 10],
        [2, 3, t('Cần phải'), 11],
      ]
    : Array.from({ length: Math.floor(pad.axes.length / 2) }, (_, i) => [i * 2, i * 2 + 1, t('Trục {a}/{b}', { a: i * 2, b: i * 2 + 1 }), -1])

  const measureDrift = () => {
    setDrift({ running: true, result: null })
    const max = sticks.map(() => 0)
    const started = performance.now()
    const tick = () => {
      const gp = navigator.getGamepads()[pad.index]
      if (gp) sticks.forEach(([ax, ay], i) => (max[i] = Math.max(max[i], Math.hypot(gp.axes[ax] ?? 0, gp.axes[ay] ?? 0))))
      if (performance.now() - started < 3000) requestAnimationFrame(tick)
      else setDrift({ running: false, result: max })
    }
    requestAnimationFrame(tick)
  }

  const vibrate = async (type: 'dual-rumble' | 'trigger-rumble', strong: number, weak: number) => {
    const gp = navigator.getGamepads()[pad.index]
    const act = gp?.vibrationActuator as (GamepadHapticActuator & { playEffect?: (type: string, params: object) => Promise<string> }) | null | undefined
    if (!act?.playEffect) {
      setVibeMsg(t('Tay cầm hoặc trình duyệt này không hỗ trợ rung.'))
      return
    }
    setVibeMsg('')
    try {
      await act.playEffect(type, {
        startDelay: 0,
        duration: 800,
        strongMagnitude: strong,
        weakMagnitude: weak,
        ...(type === 'trigger-rumble' ? { leftTrigger: 1, rightTrigger: 1 } : null),
      })
    } catch (e) {
      setVibeMsg(e instanceof Error ? e.message : String(e))
    }
  }

  const testedCount = memory?.tested.size ?? 0

  return (
    <Section
      title={
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <SportsEsportsIcon />
          <span>{t('Tay cầm #{n}', { n: pad.index + 1 })}</span>
        </Stack>
      }
      action={<Chip size="small" label={standard ? t('Bố cục chuẩn') : t('Bố cục riêng')} color={standard ? 'success' : 'default'} />}
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontFamily: MONO, overflowWrap: 'anywhere' }}>
        {pad.id}
      </Typography>

      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'center', mb: 2 }}>
        {sticks.map(([ax, ay, label, press]) => (
          <Stick key={label} x={pad.axes[ax] ?? 0} y={pad.axes[ay] ?? 0} deadzone={deadzone} label={label} pressed={press >= 0 && Boolean(pad.buttons[press]?.pressed)} />
        ))}
      </Stack>

      {standard && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr', mb: 2 }}>
          {[6, 7].map((b) => (
            <Box key={b}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {STANDARD_BUTTONS[b]} · {Math.round((pad.buttons[b]?.value ?? 0) * 100)}%
              </Typography>
              <LinearProgress variant="determinate" value={(pad.buttons[b]?.value ?? 0) * 100} sx={{ height: 12, borderRadius: 6 }} />
            </Box>
          ))}
        </Box>
      )}

      <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
        {t('Nút ({tested}/{total} đã thử)', { tested: testedCount, total: pad.buttons.length })}
      </Typography>
      <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', mb: 2 }}>
        {pad.buttons.map((b, i) => {
          const tested = memory?.tested.has(i)
          return (
            <Box
              key={i}
              sx={{
                border: 1,
                borderRadius: 1.5,
                px: 1,
                py: 0.75,
                textAlign: 'center',
                position: 'relative',
                overflow: 'hidden',
                borderColor: b.pressed ? 'primary.main' : tested ? 'success.main' : 'divider',
                bgcolor: b.pressed ? 'primary.main' : 'transparent',
                color: b.pressed ? 'primary.contrastText' : 'text.primary',
              }}
            >
              {!b.pressed && b.value > 0 && (
                <Box sx={{ position: 'absolute', left: 0, bottom: 0, height: 4, width: `${b.value * 100}%`, bgcolor: 'primary.main' }} />
              )}
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'inherit' }}>
                {standard && STANDARD_BUTTONS[i] ? STANDARD_BUTTONS[i] : `#${i}`}
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: MONO, color: 'inherit', opacity: 0.85 }}>
                {b.value.toFixed(2)}
              </Typography>
            </Box>
          )
        })}
      </Box>

      <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
        {t('Trục ({count})', { count: pad.axes.length })}
      </Typography>
      <Stack spacing={0.75} sx={{ mb: 2 }}>
        {pad.axes.map((v, i) => {
          const range = memory?.range[i]
          return (
            <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Typography variant="caption" sx={{ fontFamily: MONO, width: 52, flexShrink: 0 }}>
                {t('Trục {n}', { n: i })}
              </Typography>
              <Box sx={{ position: 'relative', flexGrow: 1, height: 14, bgcolor: 'action.hover', borderRadius: 7 }}>
                {range && (
                  <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${((range[0] + 1) / 2) * 100}%`, width: `${((range[1] - range[0]) / 2) * 100}%`, bgcolor: 'success.light', opacity: 0.35, borderRadius: 7 }} />
                )}
                <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: '1px', bgcolor: 'divider' }} />
                <Box sx={{ position: 'absolute', top: 1, width: 12, height: 12, borderRadius: '50%', bgcolor: 'primary.main', left: `calc(${((Math.max(-1, Math.min(1, v)) + 1) / 2) * 100}% - 6px)` }} />
              </Box>
              <Typography variant="caption" sx={{ fontFamily: MONO, width: 60, textAlign: 'end', flexShrink: 0 }}>
                {v.toFixed(3)}
              </Typography>
            </Stack>
          )
        })}
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        {t('Vùng xanh nhạt là phạm vi trục đã đạt tới — xoay cần hết các hướng; cần tốt phải chạm gần ±1.')}
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: { sm: 'center' } }}>
        <Button variant="outlined" onClick={measureDrift} loading={drift.running} disabled={sticks.length === 0}>
          {t('Đo độ trôi (thả tay khỏi cần 3 giây)')}
        </Button>
        {pad.vibration && (
          <>
            <Button variant="outlined" startIcon={<VibrationIcon />} onClick={() => void vibrate('dual-rumble', 1, 0.3)}>
              {t('Rung mạnh')}
            </Button>
            <Button variant="outlined" startIcon={<VibrationIcon />} onClick={() => void vibrate('dual-rumble', 0, 1)}>
              {t('Rung nhẹ')}
            </Button>
            {pad.triggerRumble && (
              <Button variant="outlined" startIcon={<VibrationIcon />} onClick={() => void vibrate('trigger-rumble', 0, 0)}>
                {t('Rung cò')}
              </Button>
            )}
          </>
        )}
      </Stack>
      {!pad.vibration && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {t('Trình duyệt không báo khả năng rung cho tay cầm này (Firefox và Safari thường không hỗ trợ).')}
        </Typography>
      )}
      {vibeMsg && <Alert severity="warning" sx={{ mt: 1.5 }}>{vibeMsg}</Alert>}
      {drift.result && (
        <Alert severity={drift.result.some((m) => m > 0.1) ? 'warning' : 'success'} sx={{ mt: 1.5 }}>
          {drift.result.map((m, i) => (
            <div key={i}>
              {t('{stick}: lệch tối đa {mag} khi thả tay → nên đặt vùng chết ≥ {dz}%.', {
                stick: sticks[i][2],
                mag: m.toFixed(3),
                dz: Math.ceil((m + 0.02) * 100),
              })}
            </div>
          ))}
          {drift.result.some((m) => m > 0.1)
            ? t('Độ lệch trên 0,1 là trôi cần (stick drift) — thường do chiết áp mòn hoặc bụi.')
            : t('Cần về tâm tốt, không thấy trôi.')}
        </Alert>
      )}
    </Section>
  )
}

export default function GamepadTestPage() {
  const [pads, setPads] = useState<Snap[]>([])
  const [memories, setMemories] = useState<Map<number, PadMemory>>(new Map())
  const [deadzone, setDeadzone] = useState(0.1)
  const memory = useRef(new Map<number, PadMemory>())
  const supported = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'

  useEffect(() => {
    if (!supported) return
    let raf = 0
    let lastKey = ''
    const loop = () => {
      const snap = snapshot()
      const key = snap.map((p) => `${p.index}:${p.timestamp}:${p.axes.join(',')}`).join('|')
      if (key !== lastKey) {
        lastKey = key
        for (const p of snap) {
          let m = memory.current.get(p.index)
          if (!m || m.range.length !== p.axes.length) {
            m = { tested: new Set(), range: p.axes.map((v) => [v, v]) }
            memory.current.set(p.index, m)
          }
          p.buttons.forEach((b, i) => b.pressed && m.tested.add(i))
          p.axes.forEach((v, i) => {
            m.range[i][0] = Math.min(m.range[i][0], v)
            m.range[i][1] = Math.max(m.range[i][1], v)
          })
        }
        setPads(snap)
        setMemories(new Map(memory.current))
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onDisconnect = (e: GamepadEvent) => memory.current.delete(e.gamepad.index)
    window.addEventListener('gamepaddisconnected', onDisconnect)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('gamepaddisconnected', onDisconnect)
    }
  }, [supported])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra tay cầm')}
        description={t('Kiểm tra tay cầm chơi game (Xbox, PlayStation, Switch Pro, tay cầm USB/Bluetooth): nút, cò analog, cần analog có trôi không, vùng chết và rung.')}
      />

      {!supported ? (
        <Alert severity="error">{t('Trình duyệt này không hỗ trợ Gamepad API.')}</Alert>
      ) : pads.length === 0 ? (
        <Section>
          <Stack spacing={1.5} sx={{ alignItems: 'center', textAlign: 'center', py: 4 }}>
            <SportsEsportsIcon sx={{ fontSize: 64, color: 'text.secondary' }} />
            <Typography variant="h6" component="p">
              {t('Cắm hoặc kết nối Bluetooth tay cầm, rồi bấm một nút bất kỳ')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('Vì lý do riêng tư, trình duyệt chỉ cho trang thấy tay cầm sau khi bạn bấm nút trên nó.')}
            </Typography>
          </Stack>
        </Section>
      ) : (
        <>
          <Section title={t('Vùng chết hiển thị')}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Slider value={deadzone} min={0} max={0.4} step={0.01} onChange={(_, v) => setDeadzone(v as number)} aria-label={t('Vùng chết')} />
              <Typography sx={{ fontFamily: MONO, minWidth: 56 }}>{Math.round(deadzone * 100)}%</Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {t('Vòng tròn cam trên hình cần analog — chấm nằm trong vòng là vị trí game sẽ bỏ qua. Khi thả tay mà chấm vẫn ra ngoài vòng là cần bị trôi.')}
            </Typography>
          </Section>
          {pads.map((p) => (
            <PadCard key={`${p.index}-${p.id}`} pad={p} memory={memories.get(p.index)} deadzone={deadzone} />
          ))}
        </>
      )}
    </Stack>
  )
}
