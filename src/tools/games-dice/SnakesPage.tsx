import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CasinoIcon from '@mui/icons-material/Casino'
import UndoIcon from '@mui/icons-material/Undo'
import AddIcon from '@mui/icons-material/Add'
import ShuffleIcon from '@mui/icons-material/Shuffle'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import {
  CLASSIC,
  GOAL,
  cellXY,
  expectedRolls,
  generateBoard,
  jumpMap,
  stepPath,
  stepTarget,
  validBoard,
  type BoardLevel,
  type FinishRule,
  type SnlBoard,
} from './snakes.ts'
import { Die, RulesBox } from './shared.tsx'
import { isObj, reducedMotion, rollDie, useStored, wait } from './util.ts'

interface Player {
  name: string
  kind: 'human' | 'ai'
}

interface Game {
  board: SnlBoard
  boardName: 'classic' | 'random'
  players: Player[]
  pos: number[]
  turn: number
  roll: number | null
  rollId: number
  winner: number | null
  rule: FinishRule
  bonusSix: boolean
  /** Sự kiện của lượt vừa rồi để hiện thông báo */
  last: { player: number; roll: number; from: number; to: number; jump: 'ladder' | 'snake' | null; stuck: boolean } | null
}

interface Settings {
  players: Player[]
  rule: FinishRule
  bonusSix: boolean
  layout: 'classic' | BoardLevel
}

const GAME_KEY = 'game-snakes'
const SETTINGS_KEY = 'game-snakes-settings'
const COLORS = ['#d32f2f', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#ef6c00']
const SNAKE_COLORS = ['#2e7d32', '#6a1b9a', '#00838f', '#ad1457', '#558b2f', '#4527a0']
const CELL = 60
const SIZE = CELL * 10

const defaultPlayers = (): Player[] => [
  { name: t('Bạn'), kind: 'human' },
  { name: t('Máy 1'), kind: 'ai' },
]
const defaultSettings = (): Settings => ({ players: defaultPlayers(), rule: 'exact', bonusSix: false, layout: 'classic' })

function newGame(s: Settings): Game {
  const board = s.layout === 'classic' ? CLASSIC : generateBoard(s.layout, s.rule).board
  return {
    board,
    boardName: s.layout === 'classic' ? 'classic' : 'random',
    players: s.players.map((p, i) => ({ ...p, name: p.name.trim() || t('Người {n}', { n: i + 1 }) })),
    pos: s.players.map(() => 0),
    turn: 0,
    roll: null,
    rollId: 0,
    winner: null,
    rule: s.rule,
    bonusSix: s.bonusSix,
    last: null,
  }
}

const validGame = (v: unknown) =>
  isObj(v) && isObj(v.game) && isObj(v.game.board) && Array.isArray(v.game.pos) && Array.isArray(v.game.players) && validBoard(v.game.board as unknown as SnlBoard) && Array.isArray(v.history)

const center = (n: number): [number, number] => {
  const [x, y] = cellXY(n)
  return [(x + 0.5) * CELL, (y + 0.5) * CELL]
}

// ---------------------------------------------------------------- vẽ

function snakePath(head: number, tail: number): string {
  const [x1, y1] = center(head)
  const [x2, y2] = center(tail)
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  const nx = -dy / len
  const ny = dx / len
  const waves = Math.max(2, Math.round(len / 110))
  const amp = Math.min(16, 6 + len / 40)
  const pts: string[] = []
  const N = 40
  for (let i = 0; i <= N; i++) {
    const s = i / N
    // biên độ nhỏ dần về phía đuôi
    const off = Math.sin(s * Math.PI * waves) * amp * (1 - s * 0.6)
    pts.push(`${(x1 + dx * s + nx * off).toFixed(1)},${(y1 + dy * s + ny * off).toFixed(1)}`)
  }
  return `M${pts.join(' L')}`
}

function Snake({ head, tail, color }: { head: number; tail: number; color: string }) {
  const [hx, hy] = center(head)
  const [tx, ty] = center(tail)
  const a = Math.atan2(ty - hy, tx - hx)
  const d = snakePath(head, tail)
  return (
    <g opacity={0.92}>
      <path d={d} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" />
      <g transform={`translate(${hx} ${hy}) rotate(${(a * 180) / Math.PI})`}>
        <ellipse cx={-2} cy={0} rx={13} ry={10} fill={color} stroke="rgba(0,0,0,0.35)" strokeWidth={1.5} />
        <circle cx={-6} cy={-4.5} r={2.6} fill="#fff" />
        <circle cx={-6} cy={4.5} r={2.6} fill="#fff" />
        <circle cx={-6.6} cy={-4.5} r={1.2} fill="#111" />
        <circle cx={-6.6} cy={4.5} r={1.2} fill="#111" />
        <path d="M-15,0 l-6,-2.5 M-15,0 l-6,2.5" stroke="#c62828" strokeWidth={1.6} />
      </g>
    </g>
  )
}

function Ladder({ from, to }: { from: number; to: number }) {
  const [x1, y1] = center(from)
  const [x2, y2] = center(to)
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  const nx = (-dy / len) * 10
  const ny = (dx / len) * 10
  const rungs = Math.max(2, Math.floor(len / 22))
  return (
    <g opacity={0.95}>
      {[1, -1].map((s) => (
        <line key={s} x1={x1 + nx * s} y1={y1 + ny * s} x2={x2 + nx * s} y2={y2 + ny * s} stroke="#6d4c41" strokeWidth={5} strokeLinecap="round" />
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const s = (i + 0.5) / rungs
        const cx = x1 + dx * s
        const cy = y1 + dy * s
        return <line key={i} x1={cx + nx} y1={cy + ny} x2={cx - nx} y2={cy - ny} stroke="#a1887f" strokeWidth={4} strokeLinecap="round" />
      })}
    </g>
  )
}

function SnlBoardSvg({ game, shown }: { game: Game; shown: number[] }) {
  const line = 'var(--mui-palette-divider)'
  const cells = Array.from({ length: 100 }, (_, i) => {
    const n = i + 1
    const [x, y] = cellXY(n)
    return (
      <g key={n}>
        <rect
          x={x * CELL}
          y={y * CELL}
          width={CELL}
          height={CELL}
          fill={(x + y) % 2 ? 'var(--mui-palette-background-paper)' : 'var(--mui-palette-action-selected)'}
          stroke={line}
        />
        <text x={x * CELL + 5} y={y * CELL + 15} fontSize={13} fontWeight={n === GOAL ? 800 : 500} fill="var(--mui-palette-text-secondary)">
          {n}
        </text>
      </g>
    )
  })
  const motion = reducedMotion() ? 'none' : 'transform 160ms ease-out'
  // gom quân cùng ô
  const groups = new Map<number, number[]>()
  shown.forEach((p, i) => groups.set(p, [...(groups.get(p) ?? []), i]))
  const tokens = shown.map((p, i) => {
    const grp = groups.get(p)!
    const k = grp.indexOf(i)
    const n = grp.length
    let x: number
    let y: number
    if (p <= 0) {
      // chưa vào bàn: xếp bên dưới ô 1
      ;[x, y] = center(1)
      x = 10 + i * 15
      y = y + CELL * 0.18
    } else {
      ;[x, y] = center(p)
      if (n > 1) {
        const a = (Math.PI * 2 * k) / n
        x += Math.cos(a) * 13
        y += Math.sin(a) * 13 + 4
      } else y += 4
    }
    return (
      <g key={i} style={{ transform: `translate(${x}px, ${y}px)`, transition: motion }} aria-hidden="true">
        <circle r={n > 1 ? 11 : 14} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2.5} />
        <text y={4.5} textAnchor="middle" fontSize={n > 1 ? 11 : 13} fontWeight={700} fill="#fff">
          {i + 1}
        </text>
      </g>
    )
  })
  return (
    <Box
      component="svg"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={t('Bàn rắn và thang')}
      sx={{ width: '100%', maxWidth: 620, display: 'block', mx: 'auto', userSelect: 'none' }}
    >
      {cells}
      {game.board.ladders.map(([a, c]) => (
        <Ladder key={`l${a}`} from={a} to={c} />
      ))}
      {game.board.snakes.map(([a, c], i) => (
        <Snake key={`s${a}`} head={a} tail={c} color={SNAKE_COLORS[i % SNAKE_COLORS.length]} />
      ))}
      {tokens}
    </Box>
  )
}

// ---------------------------------------------------------------- trang

export default function SnakesPage() {
  const [settings, setSettings] = useStored<Settings>(SETTINGS_KEY, defaultSettings, (v) => isObj(v) && Array.isArray(v.players))
  const [saved, setSaved] = useStored<{ game: Game; history: Game[] }>(GAME_KEY, () => ({ game: newGame(defaultSettings()), history: [] }), validGame)
  const { game, history } = saved
  const [shown, setShown] = useState<number[] | null>(null)
  const epoch = useRef(0)
  const busy = useRef(false)
  const gameRef = useRef(game)
  useLayoutEffect(() => {
    gameRef.current = game
  })

  const animating = shown !== null
  const current = game.players[game.turn]
  const humanTurn = current?.kind === 'human' && game.winner === null
  const expected = useMemo(() => expectedRolls(game.board, game.rule), [game.board, game.rule])
  const fmt = (x: number) => x.toLocaleString(locale(), { maximumFractionDigits: 1 })

  const reset = () => {
    epoch.current++
    busy.current = false
    setShown(null)
  }

  /** Một lượt: đổ, đi từng ô, rồi trượt theo thang / rắn. */
  const play = useCallback(async (g: Game, alive: () => boolean): Promise<Game | null> => {
    const roll = rollDie()
    const from = g.pos[g.turn]
    const rolled = { ...g, roll, rollId: g.rollId + 1 }
    setSaved((s) => ({ ...s, game: rolled }))
    const step = reducedMotion() ? 0 : 190
    await wait(step ? 420 : 0)
    if (!alive()) return null
    const pos = [...g.pos]
    for (const p of stepPath(from, roll, g.rule)) {
      pos[g.turn] = p
      setShown([...pos])
      if (step) await wait(step)
      if (!alive()) return null
    }
    const landed = stepTarget(from, roll, g.rule)
    const jm = jumpMap(g.board)
    const to = jm.get(landed) ?? landed
    if (to !== landed) {
      if (step) await wait(250)
      pos[g.turn] = to
      setShown([...pos])
      if (step) await wait(550)
      if (!alive()) return null
    }
    pos[g.turn] = to
    setShown(null)
    const won = to === GOAL
    const again = !won && roll === 6 && g.bonusSix
    return {
      ...rolled,
      pos,
      winner: won ? g.turn : null,
      turn: won || again ? g.turn : (g.turn + 1) % g.players.length,
      last: { player: g.turn, roll, from, to, jump: to > landed ? 'ladder' : to < landed ? 'snake' : null, stuck: landed === from },
    }
  }, [setSaved])

  const runTurn = useCallback(
    (snapshot: boolean) => {
      if (busy.current) return
      busy.current = true
      const my = epoch.current
      const alive = () => epoch.current === my
      const before = gameRef.current
      void play(before, alive).then((next) => {
        if (!next || !alive()) return
        setSaved((s) => ({ game: next, history: snapshot ? [...s.history, before].slice(-200) : s.history }))
        busy.current = false
      })
    },
    [play, setSaved],
  )

  const humanRoll = () => {
    if (!humanTurn || animating || busy.current) return
    runTurn(true)
  }

  // máy tự đổ
  useEffect(() => {
    if (game.winner !== null || animating || busy.current) return
    if (game.players[game.turn]?.kind !== 'ai') return
    const my = epoch.current
    const id = setTimeout(() => {
      if (epoch.current === my) runTurn(false)
    }, 700)
    return () => clearTimeout(id)
  }, [game, animating, runTurn])

  // phím R / Space trên nút
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'r' || e.key === 'R')) humanRoll()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const prevWinner = useRef(game.winner)
  useEffect(() => {
    if (game.winner !== null && prevWinner.current === null && game.players[game.winner]?.kind === 'human')
      celebrate({ intensity: 0.8, colors: [COLORS[game.winner % COLORS.length]] })
    prevWinner.current = game.winner
  }, [game.winner, game.players])

  const startNew = () => {
    reset()
    setSaved({ game: newGame(settings), history: [] })
  }
  const undo = () => {
    if (!history.length) return
    reset()
    setSaved({ game: history[history.length - 1], history: history.slice(0, -1) })
  }

  const setPlayer = (i: number, p: Partial<Player>) =>
    setSettings({ ...settings, players: settings.players.map((x, k) => (k === i ? { ...x, ...p } : x)) })

  const status = (() => {
    if (game.winner !== null) return [t('{name} về ô 100 và thắng!', { name: game.players[game.winner].name })]
    const l = game.last
    const lines: string[] = []
    if (l && !animating) {
      const n = game.players[l.player]?.name ?? ''
      if (l.stuck) lines.push(t('{name} đổ {roll} — cần đúng số để về 100, đứng yên.', { name: n, roll: l.roll }))
      else if (l.jump === 'ladder') lines.push(t('{name} đổ {roll}, leo thang lên ô {to}!', { name: n, roll: l.roll, to: l.to }))
      else if (l.jump === 'snake') lines.push(t('{name} đổ {roll}, bị rắn kéo xuống ô {to}.', { name: n, roll: l.roll, to: l.to }))
      else lines.push(t('{name} đổ {roll}, tới ô {to}.', { name: n, roll: l.roll, to: l.to }))
    }
    if (!animating && current)
      lines.push(humanTurn ? t('Lượt của {name}: bấm “Đổ xúc xắc” (hoặc phím R).', { name: current.name }) : t('Lượt của {name}…', { name: current.name }))
    return lines
  })()

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Rắn và thang')}
        description={t('Cờ rắn và thang cho 2–6 người, có người chơi máy. Bàn mẫu cổ điển hoặc bàn ngẫu nhiên được kiểm tra độ cân bằng, tuỳ chọn phải đổ đúng số để về đích.')}
      />

      <Section
        title={t('Ván đấu')}
        action={
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button startIcon={<UndoIcon />} onClick={undo} disabled={!history.length}>
              {t('Hoàn tác')}
            </Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={startNew}>
              {t('Ván mới')}
            </Button>
          </Stack>
        }
      >
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
          <SnlBoardSvg game={game} shown={shown ?? game.pos} />
          <Stack spacing={2}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minHeight: 64 }}>
              {game.roll !== null && <Die value={game.roll} rollKey={game.rollId} size={56} />}
              {humanTurn && (
                <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={humanRoll} disabled={animating}>
                  {t('Đổ xúc xắc')}
                </Button>
              )}
            </Stack>
            <Box
              role="status"
              aria-live="polite"
              sx={{ p: 1.5, borderRadius: 1, border: 1, borderColor: game.winner !== null ? 'success.main' : 'divider', bgcolor: 'action.hover', minHeight: 56 }}
            >
              {status.map((s, i) => (
                <Typography key={i} sx={{ fontWeight: i === status.length - 1 ? 600 : 400 }}>
                  {s}
                </Typography>
              ))}
            </Box>
            <Stack spacing={1}>
              {game.players.map((p, i) => (
                <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      bgcolor: COLORS[i % COLORS.length],
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      outline: i === game.turn && game.winner === null ? 2 : 0,
                      outlineStyle: 'solid',
                      outlineOffset: 2,
                      outlineColor: 'text.primary',
                    }}
                  >
                    {i + 1}
                  </Box>
                  <Typography sx={{ fontWeight: i === game.turn ? 700 : 400, flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {p.kind === 'ai' ? t('{name} (máy)', { name: p.name }) : p.name}
                  </Typography>
                  <Typography color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {(shown ?? game.pos)[i] > 0 ? t('Ô {n}', { n: (shown ?? game.pos)[i] }) : t('Chưa vào bàn')}
                  </Typography>
                </Stack>
              ))}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t('Bàn này: {ladders} thang, {snakes} rắn — trung bình khoảng {n} lượt đổ để một người về đích.', {
                ladders: game.board.ladders.length,
                snakes: game.board.snakes.length,
                n: fmt(expected),
              })}
            </Typography>
          </Stack>
        </Box>
      </Section>

      <Section title={t('Người chơi & luật')}>
        <Stack spacing={2}>
          {settings.players.map((p, i) => (
            <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
              <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: COLORS[i % COLORS.length], flexShrink: 0 }} />
              <TextField
                size="small"
                label={t('Tên người chơi {n}', { n: i + 1 })}
                value={p.name}
                onChange={(e) => setPlayer(i, { name: e.target.value.slice(0, 30) })}
                sx={{ flex: '1 1 10rem', minWidth: 0 }}
              />
              <ToggleButtonGroup exclusive size="small" value={p.kind} onChange={(_, v: Player['kind'] | null) => v && setPlayer(i, { kind: v })}>
                <ToggleButton value="human">{t('Người')}</ToggleButton>
                <ToggleButton value="ai">{t('Máy')}</ToggleButton>
              </ToggleButtonGroup>
              <IconButton
                aria-label={t('Xoá người chơi')}
                disabled={settings.players.length <= 2}
                onClick={() => setSettings({ ...settings, players: settings.players.filter((_, k) => k !== i) })}
              >
                <DeleteIcon />
              </IconButton>
            </Stack>
          ))}
          <Box>
            <Button
              startIcon={<PersonAddIcon />}
              disabled={settings.players.length >= 6}
              onClick={() =>
                setSettings({ ...settings, players: [...settings.players, { name: t('Máy {n}', { n: settings.players.length }), kind: 'ai' }] })
              }
            >
              {t('Thêm người chơi')}
            </Button>
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField
              select
              label={t('Bàn chơi')}
              value={settings.layout}
              onChange={(e) => setSettings({ ...settings, layout: e.target.value as Settings['layout'] })}
            >
              <MenuItem value="classic">{t('Bàn mẫu cổ điển')}</MenuItem>
              <MenuItem value="easy">{t('Ngẫu nhiên — dễ (nhiều thang)')}</MenuItem>
              <MenuItem value="medium">{t('Ngẫu nhiên — vừa')}</MenuItem>
              <MenuItem value="hard">{t('Ngẫu nhiên — khó (nhiều rắn)')}</MenuItem>
            </TextField>
            <TextField
              select
              label={t('Về đích ô 100')}
              value={settings.rule}
              onChange={(e) => setSettings({ ...settings, rule: e.target.value as FinishRule })}
            >
              <MenuItem value="any">{t('Tới hoặc vượt 100 là thắng')}</MenuItem>
              <MenuItem value="exact">{t('Phải đổ đúng số (dư thì đứng yên)')}</MenuItem>
              <MenuItem value="bounce">{t('Phải đổ đúng số (dư thì lùi lại)')}</MenuItem>
            </TextField>
          </Box>
          <FormControlLabel
            control={<Switch checked={settings.bonusSix} onChange={(e) => setSettings({ ...settings, bonusSix: e.target.checked })} />}
            label={t('Đổ 6 được thêm lượt')}
          />
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="contained" startIcon={settings.layout === 'classic' ? <AddIcon /> : <ShuffleIcon />} onClick={startNew}>
              {settings.layout === 'classic' ? t('Bắt đầu ván mới') : t('Tạo bàn mới & bắt đầu')}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {t('Thay đổi ở đây áp dụng khi bắt đầu ván mới.')}
            </Typography>
          </Stack>
        </Stack>
      </Section>

      <RulesBox>
        <Typography>
          {t('Mọi người bắt đầu ngoài bàn, lần lượt đổ xúc xắc và đi đúng số ô theo đường zíc zắc từ ô 1 lên ô 100. Ai tới ô 100 trước thì thắng.')}
        </Typography>
        <ul>
          <li>{t('Dừng ở chân thang thì leo lên ngọn thang.')}</li>
          <li>{t('Dừng ở đầu rắn thì bị kéo xuống đuôi rắn.')}</li>
          <li>{t('Tuỳ chọn về đích: tới hoặc vượt 100 là thắng, hoặc phải đổ đúng số (dư thì đứng yên hoặc lùi lại số ô dư).')}</li>
          <li>{t('Tuỳ chọn: đổ 6 được đổ thêm một lần.')}</li>
          <li>{t('Bàn ngẫu nhiên: rắn và thang không chung ô, không nằm ở ô 1 hay 100, không cùng hàng, không có 6 đầu rắn liền nhau, và số lượt trung bình (tính chính xác bằng xích Markov) nằm trong khoảng của mức đã chọn.')}</li>
        </ul>
        <Typography>{t('Người chơi máy tự đổ. Trò này hoàn toàn may rủi nên “máy” không có mức khó — chỉ thay bạn đổ xúc xắc.')}</Typography>
      </RulesBox>
    </Stack>
  )
}
