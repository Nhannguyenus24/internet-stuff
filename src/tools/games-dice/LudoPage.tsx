import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import CasinoIcon from '@mui/icons-material/Casino'
import UndoIcon from '@mui/icons-material/Undo'
import AddIcon from '@mui/icons-material/Add'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import {
  DEFAULT_RULES,
  FINISH,
  HOME_CELLS,
  BASE_ORIGIN,
  SAFE,
  START,
  TRACK_CELLS,
  applyLudoMove,
  chooseLudoMove,
  finishedAll,
  legalMoves,
  tokenCell,
  type LudoLevel,
  type LudoMove,
  type LudoRules,
  type Tokens,
} from './ludo.ts'
import { Die, RulesBox } from './shared.tsx'
import { isObj, reducedMotion, rollDie, useStored, wait } from './util.ts'

type Seat = 'off' | 'human' | 'ai'
type Phase = 'roll' | 'move' | 'pass' | 'over'
type EventKind = 'capture' | 'forfeit' | 'nomove' | 'bonus' | null

interface Game {
  seats: Seat[]
  rules: LudoRules
  tokens: Tokens
  turn: number
  roll: number | null
  sixes: number
  phase: Phase
  winner: number | null
  rollId: number
  event: EventKind
  /** Lượt sau vẫn là màu này (đổ 6 / đá quân) */
  extra: boolean
}

interface Settings {
  seats: Seat[]
  rules: LudoRules
  level: LudoLevel
}

const GAME_KEY = 'game-ludo'
const SETTINGS_KEY = 'game-ludo-settings'
const COLORS = ['#d32f2f', '#2e7d32', '#f9a825', '#1565c0']
const CELL = 40
const SIZE = CELL * 15

const colorName = (c: number) => [t('Đỏ'), t('Xanh lá'), t('Vàng'), t('Xanh dương')][c]
const activeOf = (seats: Seat[]) => seats.flatMap((s, i) => (s === 'off' ? [] : [i]))

function nextColor(g: Game, from: number): number {
  for (let k = 1; k <= 4; k++) {
    const c = (from + k) % 4
    if (g.seats[c] !== 'off') return c
  }
  return from
}

function newGame(s: Settings): Game {
  const active = activeOf(s.seats)
  return {
    seats: [...s.seats],
    rules: { ...s.rules },
    tokens: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]),
    turn: active[0] ?? 0,
    roll: null,
    sixes: 0,
    phase: 'roll',
    winner: null,
    rollId: 0,
    event: null,
    extra: false,
  }
}

/** Đổ xúc xắc: chuyển sang 'move' (có nước đi) hoặc 'pass' (mất lượt / không đi được). */
function doRoll(g: Game, roll: number): Game {
  const sixes = roll === 6 ? g.sixes + 1 : 0
  const base = { ...g, roll, sixes, rollId: g.rollId + 1, event: null as EventKind }
  if (g.rules.threeSixes && sixes >= 3) return { ...base, phase: 'pass', event: 'forfeit', extra: false }
  const moves = legalMoves(g.tokens, g.turn, roll, g.rules, activeOf(g.seats))
  if (!moves.length) return { ...base, phase: 'pass', event: 'nomove', extra: roll === 6 && g.rules.bonusSix }
  return { ...base, phase: 'move' }
}

function afterMove(g: Game, m: LudoMove): Game {
  const tokens = applyLudoMove(g.tokens, g.turn, m)
  if (finishedAll(tokens, g.turn)) return { ...g, tokens, phase: 'over', winner: g.turn, event: null }
  const capt = m.captures.length > 0
  const extra = (g.roll === 6 && g.rules.bonusSix) || (capt && g.rules.captureBonus)
  const next = { ...g, tokens, event: capt ? ('capture' as const) : extra ? ('bonus' as const) : null, extra }
  return advance(next)
}

/** Sang lượt kế tiếp (hoặc cùng màu nếu được thêm lượt). */
function advance(g: Game): Game {
  if (g.extra) return { ...g, phase: 'roll', roll: null, extra: false }
  return { ...g, phase: 'roll', roll: null, turn: nextColor(g, g.turn), sixes: 0, extra: false }
}

const validGame = (v: unknown) =>
  isObj(v) && isObj(v.game) && Array.isArray(v.game.tokens) && v.game.tokens.length === 4 && Array.isArray(v.game.seats) && Array.isArray(v.history)

const pulse = keyframes`
  0% { stroke-opacity: 1; }
  50% { stroke-opacity: 0.25; }
  100% { stroke-opacity: 1; }
`

// ---------------------------------------------------------------- vẽ bàn

function Star({ x, y, color }: { x: number; y: number; color: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 6 : 14
    const a = (Math.PI / 5) * i - Math.PI / 2
    return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}`
  }).join(' ')
  return <polygon points={pts} fill="none" stroke={color} strokeWidth={2} />
}

interface Anim {
  color: number
  token: number
  pos: number
}

function LudoBoard({
  game,
  anim,
  movable,
  onToken,
}: {
  game: Game
  anim: Anim | null
  movable: Map<string, LudoMove>
  onToken: (color: number, token: number) => void
}) {
  const fg = 'var(--mui-palette-text-primary)'
  const line = 'var(--mui-palette-divider)'
  const paper = 'var(--mui-palette-background-paper)'
  const cellRect = (x: number, y: number, fill: string, key: string, opacity = 1) => (
    <rect key={key} x={x * CELL} y={y * CELL} width={CELL} height={CELL} fill={fill} fillOpacity={opacity} stroke={line} />
  )

  const trackCells = TRACK_CELLS.map(([x, y], i) => {
    const startOf = START.indexOf(i as (typeof START)[number])
    return (
      <g key={`t${i}`}>
        {cellRect(x, y, startOf >= 0 ? COLORS[startOf] : paper, `c${i}`, startOf >= 0 ? 0.75 : 1)}
        {game.rules.safeSquares && SAFE.has(i) && <Star x={x * CELL + CELL / 2} y={y * CELL + CELL / 2} color={startOf >= 0 ? '#fff' : fg} />}
      </g>
    )
  })
  const homeCells = HOME_CELLS.flatMap((cells, c) => cells.map(([x, y], i) => cellRect(x, y, COLORS[c], `h${c}-${i}`, 0.55)))
  const bases = BASE_ORIGIN.map(([bx, by], c) => (
    <g key={`b${c}`} opacity={game.seats[c] === 'off' ? 0.35 : 1}>
      <rect x={bx * CELL} y={by * CELL} width={CELL * 6} height={CELL * 6} fill={COLORS[c]} stroke={line} />
      <rect x={bx * CELL + CELL} y={by * CELL + CELL} width={CELL * 4} height={CELL * 4} rx={10} fill={paper} />
      {[0, 1, 2, 3].map((k) => (
        <circle
          key={k}
          cx={(bx + 2 + (k % 2) * 2) * CELL}
          cy={(by + 2 + Math.floor(k / 2) * 2) * CELL}
          r={CELL * 0.45}
          fill={COLORS[c]}
          fillOpacity={0.25}
          stroke={COLORS[c]}
        />
      ))}
    </g>
  ))
  const c0 = 6 * CELL
  const c1 = 9 * CELL
  const mid = 7.5 * CELL
  const center = (
    <g>
      <polygon points={`${c0},${c0} ${c0},${c1} ${mid},${mid}`} fill={COLORS[0]} stroke={line} />
      <polygon points={`${c0},${c0} ${c1},${c0} ${mid},${mid}`} fill={COLORS[1]} stroke={line} />
      <polygon points={`${c1},${c0} ${c1},${c1} ${mid},${mid}`} fill={COLORS[2]} stroke={line} />
      <polygon points={`${c0},${c1} ${c1},${c1} ${mid},${mid}`} fill={COLORS[3]} stroke={line} />
    </g>
  )

  // quân: gom các quân cùng ô để xếp lệch nhau
  const items: { color: number; token: number; x: number; y: number }[] = []
  game.tokens.forEach((arr, color) => {
    if (game.seats[color] === 'off') return
    arr.forEach((p, token) => {
      const pos = anim && anim.color === color && anim.token === token ? anim.pos : p
      const [x, y] = tokenCell(color, token, pos)
      items.push({ color, token, x, y })
    })
  })
  const groups = new Map<string, number[]>()
  items.forEach((it, i) => {
    const k = `${it.x},${it.y}`
    groups.set(k, [...(groups.get(k) ?? []), i])
  })
  const offsets = (n: number, i: number): [number, number] => {
    if (n <= 1) return [0, 0]
    const a = (Math.PI * 2 * i) / n
    const r = n === 2 ? 7 : 9
    return [Math.cos(a) * r, Math.sin(a) * r]
  }
  const motion = reducedMotion() ? 'none' : 'transform 150ms ease-out'
  const tokens = items.map((it, i) => {
    const grp = groups.get(`${it.x},${it.y}`)!
    const [ox, oy] = offsets(grp.length, grp.indexOf(i))
    const px = (it.x + 0.5) * CELL + ox
    const py = (it.y + 0.5) * CELL + oy
    const mv = movable.get(`${it.color}-${it.token}`)
    const small = grp.length > 1
    const r = small ? 11 : 14
    return (
      <g
        key={`${it.color}-${it.token}`}
        style={{ transform: `translate(${px}px, ${py}px)`, transition: motion, cursor: mv ? 'pointer' : 'default', outline: 'none' }}
        role={mv ? 'button' : undefined}
        tabIndex={mv ? 0 : undefined}
        aria-label={t('Quân {n} màu {color}', { n: it.token + 1, color: colorName(it.color) })}
        onClick={() => mv && onToken(it.color, it.token)}
        onKeyDown={(e) => {
          if (mv && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            onToken(it.color, it.token)
          }
        }}
        className="ludo-token"
      >
        {mv && <circle r={r + 5} fill="none" stroke={fg} strokeWidth={3} className="ludo-ring" />}
        <circle r={r} fill={COLORS[it.color]} stroke="#fff" strokeWidth={2.5} />
        <circle r={r * 0.45} fill="#fff" fillOpacity={0.35} />
        <text y={4.5} textAnchor="middle" fontSize={small ? 10 : 13} fontWeight={700} fill="#fff">
          {it.token + 1}
        </text>
      </g>
    )
  })

  // đưa quân đi được lên trên cùng
  const ordered = [...tokens].sort((a, b) => Number(movable.has(String(a.key))) - Number(movable.has(String(b.key))))

  return (
    <Box
      component="svg"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="group"
      aria-label={t('Bàn cá ngựa')}
      sx={{
        width: '100%',
        maxWidth: 600,
        display: 'block',
        mx: 'auto',
        userSelect: 'none',
        touchAction: 'manipulation',
        '& .ludo-ring': { animation: `${pulse} 1s ease-in-out infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } },
        '& .ludo-token:focus-visible .ludo-ring': { strokeWidth: 5 },
      }}
    >
      <rect x={0} y={0} width={SIZE} height={SIZE} fill={paper} stroke={line} />
      {bases}
      {trackCells}
      {homeCells}
      {center}
      {ordered}
    </Box>
  )
}

// ---------------------------------------------------------------- trang

const defaultSettings = (): Settings => ({ seats: ['human', 'off', 'ai', 'off'], rules: { ...DEFAULT_RULES }, level: 'hard' })

export default function LudoPage() {
  const [settings, setSettings] = useStored<Settings>(SETTINGS_KEY, defaultSettings, (v) => isObj(v) && Array.isArray(v.seats) && isObj(v.rules))
  const [saved, setSaved] = useStored<{ game: Game; history: Game[] }>(GAME_KEY, () => ({ game: newGame(defaultSettings()), history: [] }), validGame)
  const { game, history } = saved
  const [anim, setAnim] = useState<Anim | null>(null)
  const epoch = useRef(0)
  const busy = useRef(false)
  const gameRef = useRef(game)
  const levelRef = useRef(settings.level)
  useLayoutEffect(() => {
    gameRef.current = game
    levelRef.current = settings.level
  })

  const active = activeOf(game.seats)
  const seat = game.seats[game.turn]
  const humanTurn = seat === 'human'
  const enoughPlayers = activeOf(settings.seats).length >= 2

  const setGame = useCallback((g: Game, snapshot?: Game) => {
    setSaved((s) => ({ game: g, history: snapshot ? [...s.history, snapshot].slice(-80) : s.history }))
  }, [setSaved])

  const moves = useMemo(
    () => (game.phase === 'move' && game.roll ? legalMoves(game.tokens, game.turn, game.roll, game.rules, active) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game],
  )
  const movable = useMemo(() => {
    const m = new Map<string, LudoMove>()
    if (!humanTurn || anim) return m
    for (const mv of moves) {
      // quân trùng vị trí: mọi quân ở đó đều bấm được, cùng một nước đi
      game.tokens[game.turn].forEach((p, k) => {
        if (p === mv.from) m.set(`${game.turn}-${k}`, { ...mv, token: k })
      })
    }
    return m
  }, [moves, humanTurn, anim, game])

  /** Đi quân có hoạt hình từng ô, rồi chốt kết quả. */
  const animateMove = useCallback(
    async (g: Game, m: LudoMove, alive: () => boolean) => {
      const path = m.from === -1 ? [0] : Array.from({ length: m.to - m.from }, (_, i) => m.from + i + 1)
      const stepMs = reducedMotion() ? 0 : 170
      for (const pos of path) {
        if (!alive()) return null
        setAnim({ color: g.turn, token: m.token, pos })
        if (stepMs) await wait(stepMs)
      }
      if (!alive()) return null
      setAnim(null)
      return afterMove(g, m)
    },
    [],
  )

  const reset = () => {
    epoch.current++
    busy.current = false
    setAnim(null)
  }

  const startNew = () => {
    if (!enoughPlayers) return
    reset()
    setSaved({ game: newGame(settings), history: [] })
  }

  const undo = () => {
    if (!history.length) return
    reset()
    setSaved({ game: history[history.length - 1], history: history.slice(0, -1) })
  }

  const humanRoll = () => {
    if (!humanTurn || game.phase !== 'roll' || busy.current) return
    setGame(doRoll(game, rollDie()))
  }

  const humanMove = (color: number, token: number) => {
    const m = movable.get(`${color}-${token}`)
    if (!m || busy.current) return
    busy.current = true
    const my = epoch.current
    const alive = () => epoch.current === my
    const before = game
    void animateMove(game, m, alive).then((g) => {
      if (g && alive()) {
        setGame(g, before)
        busy.current = false
      }
    })
  }

  // máy đổ / đi, và tự chuyển lượt khi không đi được
  useEffect(() => {
    if (busy.current || anim) return
    const g = game
    const ai = g.seats[g.turn] === 'ai'
    if (g.phase === 'over') return
    if (!(g.phase === 'pass' || (ai && (g.phase === 'roll' || g.phase === 'move')))) return
    busy.current = true
    const my = epoch.current
    const alive = () => epoch.current === my
    void (async () => {
      try {
        let cur = gameRef.current
        if (cur.phase === 'pass') {
          await wait(1100)
          if (!alive()) return
          setGame(advance(gameRef.current))
          return
        }
        if (cur.phase === 'roll') {
          await wait(650)
          if (!alive()) return
          cur = doRoll(cur, rollDie())
          setGame(cur)
          if (cur.phase !== 'move') return
          await wait(600)
          if (!alive()) return
        }
        const ms = legalMoves(cur.tokens, cur.turn, cur.roll!, cur.rules, activeOf(cur.seats))
        const m = chooseLudoMove(cur.tokens, cur.turn, ms, cur.rules, activeOf(cur.seats), levelRef.current)
        const next = await animateMove(cur, m, alive)
        if (next && alive()) setGame(next)
      } finally {
        if (alive()) busy.current = false
      }
    })()
  }, [game, anim, setGame, animateMove])

  // pháo giấy khi có người thắng
  const prevPhase = useRef(game.phase)
  useEffect(() => {
    if (game.phase === 'over' && prevPhase.current !== 'over' && game.winner !== null && game.seats[game.winner] === 'human')
      celebrate({ intensity: 0.8, colors: [COLORS[game.winner]] })
    prevPhase.current = game.phase
  }, [game.phase, game.winner, game.seats])

  // phím tắt: R / Space = đổ, 1–4 = đi quân số đó
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'r' || e.key === 'R') {
        humanRoll()
      } else if (/^[1-4]$/.test(e.key)) {
        humanMove(game.turn, Number(e.key) - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const who = (c: number) => (game.seats[c] === 'ai' ? t('{color} (máy)', { color: colorName(c) }) : colorName(c))

  const status = (() => {
    if (game.phase === 'over' && game.winner !== null) return t('{name} đưa đủ 4 quân về đích và thắng!', { name: who(game.winner) })
    const name = who(game.turn)
    if (game.phase === 'pass') {
      if (game.event === 'forfeit') return t('{name} đổ ba lần 6 liên tiếp — mất lượt.', { name })
      return game.extra
        ? t('{name} đổ {roll} nhưng không có quân nào đi được — được đổ lại.', { name, roll: game.roll ?? 0 })
        : t('{name} đổ {roll} nhưng không có quân nào đi được.', { name, roll: game.roll ?? 0 })
    }
    if (game.phase === 'move')
      return humanTurn
        ? t('{name} đổ {roll}: chọn quân đang nhấp nháy (hoặc bấm phím 1–4).', { name, roll: game.roll ?? 0 })
        : t('{name} đổ {roll}…', { name, roll: game.roll ?? 0 })
    const pre = game.event === 'capture' ? t('Đá quân!') : game.event === 'bonus' ? t('Được thêm lượt.') : ''
    const main = humanTurn ? t('Lượt của {name}: bấm “Đổ xúc xắc” (hoặc phím R).', { name }) : t('Lượt của {name}…', { name })
    return pre ? `${pre} ${main}` : main
  })()

  const progress = (c: number) => game.tokens[c].filter((p) => p === FINISH).length

  const ruleSwitch = (key: keyof LudoRules, label: string) => (
    <FormControlLabel
      key={key}
      control={
        <Switch checked={settings.rules[key]} onChange={(e) => setSettings({ ...settings, rules: { ...settings.rules, [key]: e.target.checked } })} />
      }
      label={label}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Cá ngựa (Ludo)')}
        description={t('Cá ngựa cho 2–4 người, chơi với máy hoặc với nhau trên cùng một máy. Tuỳ chỉnh luật: cần 6 để ra quân, thêm lượt khi đổ 6, ba lần 6 mất lượt, đá quân, ô an toàn.')}
      />

      <Section
        title={t('Ván đấu')}
        action={
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button startIcon={<UndoIcon />} onClick={undo} disabled={!history.length}>
              {t('Hoàn tác')}
            </Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={startNew} disabled={!enoughPlayers}>
              {t('Ván mới')}
            </Button>
          </Stack>
        }
      >
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
          <LudoBoard game={game} anim={anim} movable={movable} onToken={humanMove} />
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minHeight: 64 }}>
              {game.roll !== null && (
                <Die value={game.roll} rollKey={game.rollId} size={56} face={COLORS[game.turn]} pip="#fff" />
              )}
              {humanTurn && game.phase === 'roll' && (
                <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={humanRoll}>
                  {t('Đổ xúc xắc')}
                </Button>
              )}
            </Stack>
            <Box
              role="status"
              aria-live="polite"
              sx={{ p: 1.5, borderRadius: 1, border: 1, borderColor: game.phase === 'over' ? 'success.main' : 'divider', bgcolor: 'action.hover' }}
            >
              <Typography sx={{ fontWeight: 600 }}>{status}</Typography>
            </Box>
            <Stack spacing={1}>
              {active.map((c) => (
                <Stack key={c} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: COLORS[c], flexShrink: 0, outline: c === game.turn ? 2 : 0, outlineOffset: 2, outlineColor: 'text.primary', outlineStyle: 'solid' }} />
                  <Typography sx={{ fontWeight: c === game.turn ? 700 : 400, flexGrow: 1 }}>{who(c)}</Typography>
                  <Typography color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {t('{n}/4 về đích', { n: progress(c) })}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Box>
      </Section>

      <Section title={t('Người chơi & luật')}>
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {[0, 1, 2, 3].map((c) => (
              <Stack key={c} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: COLORS[c], flexShrink: 0 }} />
                <Typography sx={{ width: '6.5rem', flexShrink: 0 }}>{colorName(c)}</Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={settings.seats[c]}
                  onChange={(_, v: Seat | null) => {
                    if (!v) return
                    const seats = [...settings.seats]
                    seats[c] = v
                    setSettings({ ...settings, seats })
                  }}
                >
                  <ToggleButton value="off">{t('Không chơi')}</ToggleButton>
                  <ToggleButton value="human">{t('Người')}</ToggleButton>
                  <ToggleButton value="ai">{t('Máy')}</ToggleButton>
                </ToggleButtonGroup>
              </Stack>
            ))}
          </Box>
          {!enoughPlayers && <Alert severity="warning">{t('Cần ít nhất 2 người chơi.')}</Alert>}
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <Typography>{t('Máy chơi')}</Typography>
            <ToggleButtonGroup exclusive size="small" value={settings.level} onChange={(_, v: LudoLevel | null) => v && setSettings({ ...settings, level: v })}>
              <ToggleButton value="easy">{t('Dễ')}</ToggleButton>
              <ToggleButton value="hard">{t('Khó')}</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {ruleSwitch('needSix', t('Chỉ ra quân khi đổ 6 (tắt: 1 hoặc 6)'))}
            {ruleSwitch('bonusSix', t('Đổ 6 được thêm lượt'))}
            {ruleSwitch('threeSixes', t('Ba lần 6 liên tiếp thì mất lượt'))}
            {ruleSwitch('capture', t('Đá quân đối phương về chuồng'))}
            {ruleSwitch('captureBonus', t('Đá được quân thì thêm lượt'))}
            {ruleSwitch('safeSquares', t('Ô ngôi sao và ô xuất phát là ô an toàn'))}
          </Box>
          <Typography variant="body2" color="text.secondary">
            {t('Người chơi và luật mới áp dụng khi bấm “Ván mới”; mức của máy đổi ngay.')}
          </Typography>
        </Stack>
      </Section>

      <RulesBox>
        <Typography>
          {t('Mỗi màu có 4 quân trong chuồng. Lần lượt đổ xúc xắc, đi quân theo chiều kim đồng hồ quanh bàn rồi vào đường màu của mình tới đích ở giữa. Ai đưa đủ 4 quân về đích trước thì thắng.')}
        </Typography>
        <ul>
          <li>{t('Ra quân: đổ 6 (hoặc 1 hay 6 nếu tắt tuỳ chọn) để đưa một quân ra ô xuất phát.')}</li>
          <li>{t('Mỗi lượt đi một quân đúng số chấm. Không có quân nào đi được thì mất lượt.')}</li>
          <li>{t('Về đích phải đổ đúng số bước còn lại, đổ dư thì không đi được quân đó.')}</li>
          <li>{t('Dừng đúng ô có quân đối phương thì đá quân đó về chuồng — trừ khi nó đứng trên ô an toàn (ngôi sao hoặc ô xuất phát).')}</li>
          <li>{t('Đổ 6 hoặc đá được quân thì được đổ tiếp; đổ 6 ba lần liền thì mất lượt (tuỳ chọn).')}</li>
        </ul>
        <Typography>
          {t('Cách chơi: bấm “Đổ xúc xắc” (phím R), rồi bấm vào quân có vòng nhấp nháy (hoặc phím 1–4 theo số trên quân).')}
        </Typography>
      </RulesBox>
    </Stack>
  )
}
