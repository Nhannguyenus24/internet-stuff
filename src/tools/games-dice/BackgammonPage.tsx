import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CasinoIcon from '@mui/icons-material/Casino'
import UndoIcon from '@mui/icons-material/Undo'
import AddIcon from '@mui/icons-material/Add'
import DoneIcon from '@mui/icons-material/Done'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import {
  BAR,
  OFF,
  applyMove,
  borneOff,
  chooseTurn,
  destinations,
  expandDice,
  initialBoard,
  legalSteps,
  other,
  pipCount,
  turnRule,
  winChance,
  winKind,
  type Board,
  type Destination,
  type Level,
  type Move,
  type Side,
  type TurnRule,
} from './backgammon.ts'
import type { BgAiRequest } from './bgWorker.ts'
import { Die, RulesBox } from './shared.tsx'
import { isObj, rollDie, useStored, wait } from './util.ts'

type Phase = 'move' | 'roll' | 'doubled' | 'over'
type WinType = 'single' | 'gammon' | 'backgammon' | 'drop'

interface Game {
  board: Board
  turn: Side
  phase: Phase
  dice: [number, number] | null
  remaining: number[]
  used: number
  rule: TurnRule | null
  cube: number
  /** -1 = cược đang ở giữa, ai cũng gấp đôi được */
  cubeOwner: -1 | Side
  winner: Side | null
  points: number
  winType: WinType | null
  /** Xúc xắc ván đầu: [Trắng, Đen] */
  opening: [number, number] | null
  rollId: number
  lastMoves: Move[]
  lastSide: Side
}

interface Settings {
  mode: 'ai' | 'local'
  level: Level
  cube: boolean
}

const GAME_KEY = 'game-backgammon'
const SETTINGS_KEY = 'game-backgammon-settings'
const SCORE_KEY = 'game-backgammon-score'
const AI: Side = 1
const MAX_HISTORY = 120

function startTurn(g: Game, d1: number, d2: number): Game {
  const remaining = expandDice(d1, d2)
  return {
    ...g,
    phase: 'move',
    dice: [d1, d2],
    remaining,
    used: 0,
    rule: turnRule(g.board, g.turn, remaining),
    rollId: g.rollId + 1,
  }
}

function newGame(): Game {
  let a = rollDie()
  let b = rollDie()
  while (a === b) {
    a = rollDie()
    b = rollDie()
  }
  const turn: Side = a > b ? 0 : 1
  const base: Game = {
    board: initialBoard(),
    turn,
    phase: 'roll',
    dice: null,
    remaining: [],
    used: 0,
    rule: null,
    cube: 1,
    cubeOwner: -1,
    winner: null,
    points: 0,
    winType: null,
    opening: [a, b],
    rollId: 0,
    lastMoves: [],
    lastSide: turn,
  }
  // người đi trước dùng luôn hai số vừa đổ
  return startTurn(base, turn === 0 ? a : b, turn === 0 ? b : a)
}

function playMoves(g: Game, moves: Move[]): Game {
  let board = g.board
  const remaining = [...g.remaining]
  for (const m of moves) {
    board = applyMove(board, g.turn, m)
    remaining.splice(remaining.indexOf(m.die), 1)
  }
  const sameTurn = g.lastSide === g.turn && g.used > 0
  const next: Game = {
    ...g,
    board,
    remaining,
    used: g.used + moves.length,
    lastMoves: sameTurn ? [...g.lastMoves, ...moves] : moves,
    lastSide: g.turn,
    opening: g.used + moves.length > 0 ? null : g.opening,
  }
  if (borneOff(board, g.turn) === 15) {
    const k = winKind(board, g.turn)
    return {
      ...next,
      phase: 'over',
      winner: g.turn,
      points: g.cube * k,
      winType: k === 3 ? 'backgammon' : k === 2 ? 'gammon' : 'single',
    }
  }
  return next
}

function endTurn(g: Game): Game {
  return { ...g, turn: other(g.turn), phase: 'roll', dice: null, remaining: [], used: 0, rule: null, opening: null }
}

const canDouble = (g: Game, cubeOn: boolean) =>
  cubeOn && g.phase === 'roll' && (g.cubeOwner === -1 || g.cubeOwner === g.turn) && g.cube < 64

const validGame = (v: unknown) =>
  isObj(v) && isObj(v.game) && Array.isArray(v.game.board) && v.game.board.length === 2 && Array.isArray(v.history)

// ---------------------------------------------------------------- máy (Web Worker)

let worker: Worker | null = null
let workerFailed = false
let reqSeq = 0

function askAi(board: Board, side: Side, dice: [number, number], level: Level): Promise<Move[]> {
  if (!worker && !workerFailed) {
    try {
      worker = new Worker(new URL('./bgWorker.ts', import.meta.url), { type: 'module' })
    } catch {
      workerFailed = true
    }
  }
  const w = worker
  if (!w) return Promise.resolve(chooseTurn(board, side, dice[0], dice[1], level))
  const id = ++reqSeq
  return new Promise((resolve) => {
    const onMsg = (e: MessageEvent<{ id: number; moves: Move[] }>) => {
      if (e.data.id !== id) return
      cleanup()
      resolve(e.data.moves)
    }
    const onErr = () => {
      cleanup()
      workerFailed = true
      worker?.terminate()
      worker = null
      resolve(chooseTurn(board, side, dice[0], dice[1], level))
    }
    const cleanup = () => {
      w.removeEventListener('message', onMsg)
      w.removeEventListener('error', onErr)
    }
    w.addEventListener('message', onMsg)
    w.addEventListener('error', onErr)
    const req: BgAiRequest = { id, board, side, dice, level }
    w.postMessage(req)
  })
}

// ---------------------------------------------------------------- vẽ bàn cờ

const PW = 44
const BARW = 44
const PADX = 10
const PADY = 20
const HALF = 200
const MID = 56
const TRAY = 54
const W = PADX * 2 + PW * 12 + BARW + TRAY
const H = PADY * 2 + HALF * 2 + MID
const R = 19
const BOARD_RIGHT = PADX + PW * 12 + BARW
const BAR_X = PADX + PW * 6 + BARW / 2

const C = {
  frame: '#5a3b26',
  felt: '#2f5b4d',
  ptA: '#e7d4a7',
  ptB: '#b4533b',
  white: '#f7f2e4',
  whiteEdge: '#77736a',
  black: '#2b2b30',
  blackEdge: '#a6a6ad',
  hi: '#ffd54f',
  last: '#7fd1ff',
}

/** Toạ độ cột (0…11, trái sang phải) và nửa trên/dưới của ô theo góc nhìn Trắng (0…23). */
function pointGeom(abs: number) {
  const bottom = abs < 12
  const col = bottom ? 11 - abs : abs - 12
  const x = PADX + col * PW + (col >= 6 ? BARW : 0)
  return { bottom, x, cx: x + PW / 2 }
}

const absOf = (side: Side, rel: number) => (side === 0 ? rel : 23 - rel)

function Checker({ cx, cy, side, label, ring }: { cx: number; cy: number; side: Side; label?: string; ring?: boolean }) {
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={R}
        fill={side === 0 ? C.white : C.black}
        stroke={ring ? C.hi : side === 0 ? C.whiteEdge : C.blackEdge}
        strokeWidth={ring ? 4 : 1.5}
      />
      <circle cx={cx} cy={cy} r={R * 0.62} fill="none" stroke={side === 0 ? C.whiteEdge : C.blackEdge} strokeOpacity={0.45} />
      {label && (
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill={side === 0 ? '#222' : '#f2f2f2'}>
          {label}
        </text>
      )}
    </g>
  )
}

interface BoardProps {
  board: Board
  selected: number | null
  /** Theo góc nhìn Trắng: ô đích (0…23), 'bar' hoặc 'off' */
  targets: Set<number | 'off'>
  movable: Set<number | 'bar'>
  lastTo: Set<number>
  onPoint: (abs: number | 'bar' | 'off') => void
}

function BoardSvg({ board, selected, targets, movable, lastTo, onPoint }: BoardProps) {
  const key = (k: number | 'bar' | 'off') => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onPoint(k)
    }
  }
  const points = Array.from({ length: 24 }, (_, abs) => {
    const { bottom, x, cx } = pointGeom(abs)
    const tipY = bottom ? H - PADY - HALF + 14 : PADY + HALF - 14
    const baseY = bottom ? H - PADY : PADY
    const white = board[0][abs]
    const black = board[1][23 - abs]
    const n = white || black
    const side: Side = white ? 0 : 1
    const isTarget = targets.has(abs)
    const isSel = selected === abs
    const checkers = Array.from({ length: Math.min(n, 5) }, (_, j) => (
      <Checker
        key={j}
        cx={cx}
        cy={bottom ? H - PADY - R - 1 - j * (R * 2) : PADY + R + 1 + j * (R * 2)}
        side={side}
        ring={isSel && j === Math.min(n, 5) - 1}
        label={j === 4 && n > 5 ? String(n) : undefined}
      />
    ))
    return (
      <g
        key={abs}
        role="button"
        tabIndex={0}
        aria-label={t('Ô {n}, {count} quân', { n: abs + 1, count: n })}
        onClick={() => onPoint(abs)}
        onKeyDown={key(abs)}
        style={{ cursor: movable.has(abs) || isTarget ? 'pointer' : 'default', outline: 'none' }}
        className="bg-point"
      >
        <rect x={x} y={bottom ? H - PADY - HALF : PADY} width={PW} height={HALF} fill="transparent" />
        <polygon
          points={`${x + 1},${baseY} ${x + PW - 1},${baseY} ${cx},${tipY}`}
          fill={abs % 2 ? C.ptA : C.ptB}
          stroke={isTarget ? C.hi : lastTo.has(abs) ? C.last : 'none'}
          strokeWidth={isTarget ? 4 : 2.5}
        />
        {movable.has(abs) && !isSel && (
          <circle cx={cx} cy={bottom ? H - PADY - HALF + 4 : PADY + HALF - 4} r={3.5} fill={C.hi} />
        )}
        {checkers}
        {isTarget && (
          <circle
            cx={cx}
            cy={bottom ? H - PADY - R - 1 - Math.min(n, 5) * R * 2 + (n >= 5 ? R * 2 : 0) : PADY + R + 1 + Math.min(n, 5) * R * 2 - (n >= 5 ? R * 2 : 0)}
            r={R - 3}
            fill={C.hi}
            fillOpacity={0.45}
            stroke={C.hi}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
        <text x={cx} y={bottom ? H - 5 : 14} textAnchor="middle" fontSize={11} fill="#efe6d2">
          {abs + 1}
        </text>
      </g>
    )
  })

  // quân trên bar: Trắng ở nửa trên (vào bàn ở góc trên phải), Đen ở nửa dưới
  const barCheckers = ([0, 1] as Side[]).flatMap((side) => {
    const n = board[side][BAR]
    return Array.from({ length: Math.min(n, 4) }, (_, j) => (
      <Checker
        key={`${side}-${j}`}
        cx={BAR_X}
        cy={side === 0 ? H / 2 - MID / 2 - R - 4 - j * R * 2 : H / 2 + MID / 2 + R + 4 + j * R * 2}
        side={side}
        ring={j === 0 && ((selected === -2 && side === 0) || (selected === -3 && side === 1))}
        label={j === 0 && n > 1 ? String(n) : undefined}
      />
    ))
  })

  const offTarget = targets.has('off')
  const trayX = BOARD_RIGHT + PADX + 4
  const trayW = TRAY - 8
  const offStacks = [0, 1].map((s) => {
    const n = borneOff(board, s as Side)
    return Array.from({ length: n }, (_, j) => (
      <rect
        key={`${s}-${j}`}
        x={trayX + 4}
        y={s === 0 ? H - PADY - 4 - (j + 1) * 12 : PADY + 4 + j * 12}
        width={trayW - 8}
        height={10}
        rx={3}
        fill={s === 0 ? C.white : C.black}
        stroke={s === 0 ? C.whiteEdge : C.blackEdge}
      />
    ))
  })

  return (
    <Box
      component="svg"
      viewBox={`0 0 ${W} ${H}`}
      sx={{
        width: '100%',
        maxWidth: 820,
        display: 'block',
        mx: 'auto',
        userSelect: 'none',
        touchAction: 'manipulation',
        '& .bg-point:focus-visible polygon': { stroke: '#ffffff', strokeWidth: 3 },
      }}
      role="group"
      aria-label={t('Bàn cờ Backgammon')}
    >
      <rect x={0} y={0} width={W} height={H} rx={12} fill={C.frame} />
      <rect x={PADX} y={PADY} width={PW * 6} height={H - PADY * 2} fill={C.felt} />
      <rect x={PADX + PW * 6 + BARW} y={PADY} width={PW * 6} height={H - PADY * 2} fill={C.felt} />
      <rect x={PADX + PW * 6} y={PADY} width={BARW} height={H - PADY * 2} fill="#4a3020" />
      {points}
      <g
        role="button"
        tabIndex={0}
        aria-label={t('Thanh giữa (bar)')}
        onClick={() => onPoint('bar')}
        onKeyDown={key('bar')}
        style={{ cursor: movable.has('bar') ? 'pointer' : 'default', outline: 'none' }}
      >
        <rect x={PADX + PW * 6} y={PADY} width={BARW} height={H - PADY * 2} fill="transparent" />
        {barCheckers}
      </g>
      <g
        role="button"
        tabIndex={0}
        aria-label={t('Khay quân đã ra')}
        onClick={() => onPoint('off')}
        onKeyDown={key('off')}
        style={{ cursor: offTarget ? 'pointer' : 'default', outline: 'none' }}
      >
        <rect
          x={trayX}
          y={PADY}
          width={trayW}
          height={H - PADY * 2}
          rx={6}
          fill="#3d281a"
          stroke={offTarget ? C.hi : 'none'}
          strokeWidth={4}
        />
        {offStacks}
      </g>
    </Box>
  )
}

// ---------------------------------------------------------------- trang

export default function BackgammonPage() {
  const [settings, setSettings] = useStored<Settings>(SETTINGS_KEY, () => ({ mode: 'ai', level: 'hard', cube: true }), isObj)
  const [score, setScore] = useStored<[number, number]>(SCORE_KEY, () => [0, 0], Array.isArray)
  const [saved, setSaved] = useStored<{ game: Game; history: Game[] }>(GAME_KEY, () => ({ game: newGame(), history: [] }), validGame)
  const { game, history } = saved
  const [selected, setSelected] = useState<number | null>(null) // tương đối theo bên đang đi; 24 = bar
  const epoch = useRef(0)
  const busy = useRef(false)

  const vsAi = settings.mode === 'ai'
  const isAi = (s: Side) => vsAi && s === AI
  const name = (s: Side) => (vsAi ? (s === AI ? t('Máy') : t('Bạn')) : s === 0 ? t('Trắng') : t('Đen'))
  const humanTurn = !isAi(game.turn)
  // máy đang đổ / đi / trả lời đề nghị gấp đôi
  const thinking = (isAi(game.turn) && (game.phase === 'roll' || game.phase === 'move')) || (vsAi && game.phase === 'doubled' && game.turn !== AI)

  const setGame = useCallback(
    (g: Game, snapshot?: Game) => {
      setSaved((s) => ({ game: g, history: snapshot ? [...s.history, snapshot].slice(-MAX_HISTORY) : s.history }))
      if (g.phase === 'over' && g.winner !== null) {
        const w = g.winner
        setScore((sc) => (w === 0 ? [sc[0] + g.points, sc[1]] : [sc[0], sc[1] + g.points]))
      }
    },
    [setSaved, setScore],
  )

  // ván kết thúc: chúc mừng khi người thắng
  const prevPhase = useRef(game.phase)
  useEffect(() => {
    if (game.phase === 'over' && prevPhase.current !== 'over' && game.winner !== null && !isAi(game.winner)) celebrate({ intensity: 0.7 })
    prevPhase.current = game.phase
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase])

  const reset = () => {
    epoch.current++
    busy.current = false
    setSelected(null)
  }

  const startNew = () => {
    reset()
    setSaved({ game: newGame(), history: [] })
  }

  const undo = () => {
    if (!history.length) return
    reset()
    const prev = history[history.length - 1]
    if (game.phase === 'over' && game.winner !== null) {
      const w = game.winner
      setScore((sc) => (w === 0 ? [Math.max(0, sc[0] - game.points), sc[1]] : [sc[0], Math.max(0, sc[1] - game.points)]))
    }
    setSaved({ game: prev, history: history.slice(0, -1) })
  }

  // ---------------------------------------------------------------- máy đi
  const gameRef = useRef(game)
  const settingsRef = useRef(settings)
  useLayoutEffect(() => {
    gameRef.current = game
    settingsRef.current = settings
  })

  useEffect(() => {
    if (busy.current) return
    const g = game
    const aiRoll = isAi(g.turn) && g.phase === 'roll'
    const aiMove = isAi(g.turn) && g.phase === 'move'
    const aiRespond = vsAi && g.phase === 'doubled' && g.turn !== AI
    if (!aiRoll && !aiMove && !aiRespond) return
    busy.current = true
    const my = epoch.current
    const alive = () => epoch.current === my
    void (async () => {
      try {
        if (aiRespond) {
          await wait(900)
          if (!alive()) return
          const cur = gameRef.current
          const chance = 1 - winChance(cur.board, cur.turn)
          if (chance >= 0.24) setGame({ ...cur, phase: 'roll', cube: cur.cube * 2, cubeOwner: AI })
          else setGame({ ...cur, phase: 'over', winner: cur.turn, points: cur.cube, winType: 'drop' })
          return
        }
        let cur = gameRef.current
        if (aiRoll) {
          await wait(650)
          if (!alive()) return
          if (canDouble(cur, settingsRef.current.cube) && settingsRef.current.level === 'hard' && winChance(cur.board, AI) > 0.72) {
            setGame({ ...cur, phase: 'doubled' })
            return
          }
          cur = startTurn(cur, rollDie(), rollDie())
          setGame(cur)
          await wait(700)
          if (!alive()) return
        }
        const dice = cur.dice!
        // phần lượt còn lại (vd. đang giữa lượt sau khi tải lại trang): tìm nước cho số mặt còn lại
        const moves =
          cur.used === 0
            ? await askAi(cur.board, AI, dice, settingsRef.current.level)
            : await (async () => {
                const out: Move[] = []
                let b = cur.board
                let rem = [...cur.remaining]
                let used = cur.used
                for (;;) {
                  const st = legalSteps(b, AI, rem, used, cur.rule!)
                  if (!st.length) break
                  out.push(st[0])
                  b = applyMove(b, AI, st[0])
                  rem.splice(rem.indexOf(st[0].die), 1)
                  used++
                }
                return out
              })()
        if (!alive()) return
        for (const m of moves) {
          cur = playMoves(cur, [m])
          setGame(cur)
          await wait(480)
          if (!alive()) return
          if (cur.phase === 'over') return
        }
        if (!moves.length) await wait(600)
        if (!alive()) return
        setGame(endTurn(cur))
      } finally {
        if (alive()) busy.current = false
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, vsAi])

  // ---------------------------------------------------------------- người đi
  const steps = useMemo(
    () => (game.phase === 'move' && game.rule ? legalSteps(game.board, game.turn, game.remaining, game.used, game.rule) : []),
    [game],
  )
  const turnDone = game.phase === 'move' && steps.length === 0
  const canAct = humanTurn && game.phase === 'move' && !thinking

  const dests: Destination[] = useMemo(
    () =>
      canAct && selected !== null && game.rule
        ? destinations(game.board, game.turn, game.remaining, game.used, game.rule, selected)
        : [],
    [canAct, selected, game],
  )

  const movableAbs = useMemo(() => {
    const s = new Set<number | 'bar'>()
    if (!canAct) return s
    for (const m of steps) s.add(m.from === BAR ? 'bar' : absOf(game.turn, m.from))
    return s
  }, [canAct, steps, game.turn])

  const targetsAbs = useMemo(() => {
    const s = new Set<number | 'off'>()
    for (const d of dests) s.add(d.to === OFF ? 'off' : absOf(game.turn, d.to))
    return s
  }, [dests, game.turn])

  const lastTo = useMemo(() => {
    const s = new Set<number>()
    if (game.lastSide !== game.turn || game.phase !== 'move') for (const m of game.lastMoves) if (m.to >= 0) s.add(absOf(game.lastSide, m.to))
    return s
  }, [game])

  const doMove = (d: Destination) => {
    const next = playMoves(game, d.moves)
    setGame(next, game)
    setSelected(null)
  }

  const onPoint = (k: number | 'bar' | 'off') => {
    if (!canAct) return
    const side = game.turn
    const rel = k === 'bar' ? BAR : k === 'off' ? OFF : side === 0 ? k : 23 - k
    if (selected !== null) {
      const d = dests.find((x) => x.to === rel)
      if (d) return doMove(d)
    }
    if (k === 'off') {
      // bấm khay khi chưa chọn quân: nếu chỉ có một quân ra được thì đi luôn
      const offs = steps.filter((m) => m.to === OFF)
      if (offs.length === 1) doMove({ to: OFF, moves: [offs[0]] })
      return
    }
    if (rel !== selected && steps.some((m) => m.from === rel)) setSelected(rel)
    else setSelected(null)
  }

  const humanRoll = () => {
    if (!humanTurn || game.phase !== 'roll') return
    setSelected(null)
    setGame(startTurn(game, rollDie(), rollDie()))
  }
  const offerDouble = () => {
    if (!humanTurn || !canDouble(game, settings.cube)) return
    setGame({ ...game, phase: 'doubled' }, game)
  }
  const respondDouble = (take: boolean) => {
    if (take) setGame({ ...game, phase: 'roll', cube: game.cube * 2, cubeOwner: other(game.turn) })
    else setGame({ ...game, phase: 'over', winner: game.turn, points: game.cube, winType: 'drop' })
  }
  const finishTurn = () => {
    if (!turnDone || !humanTurn) return
    setSelected(null)
    setGame(endTurn(game))
  }

  // ---------------------------------------------------------------- hiển thị
  const status = (() => {
    if (game.phase === 'over' && game.winner !== null) {
      const w = name(game.winner)
      if (game.winType === 'drop') return t('{name} thắng {points} điểm (đối thủ bỏ cược).', { name: w, points: game.points })
      if (game.winType === 'backgammon') return t('{name} thắng backgammon — {points} điểm!', { name: w, points: game.points })
      if (game.winType === 'gammon') return t('{name} thắng gammon — {points} điểm!', { name: w, points: game.points })
      return t('{name} thắng — {points} điểm!', { name: w, points: game.points })
    }
    if (game.phase === 'doubled') return t('{name} đề nghị gấp đôi cược lên {cube}.', { name: name(game.turn), cube: game.cube * 2 })
    if (game.phase === 'roll') return isAi(game.turn) ? t('Máy đang đổ xúc xắc…') : t('Lượt của {name}: đổ xúc xắc.', { name: name(game.turn) })
    if (isAi(game.turn)) return t('Máy đang đi…')
    if (game.rule?.total === 0) return t('{name} không có nước đi hợp lệ — bấm “Xong lượt”.', { name: name(game.turn) })
    if (turnDone) return t('{name} đã đi xong — bấm “Xong lượt” hoặc “Hoàn tác”.', { name: name(game.turn) })
    if (game.rule && game.rule.total < game.remaining.length + game.used)
      return t('{name}: chỉ dùng được {n} mặt xúc xắc trong lượt này.', { name: name(game.turn), n: game.rule.total })
    return selected === null
      ? t('{name}: chọn một quân có chấm vàng để đi.', { name: name(game.turn) })
      : t('{name}: chọn ô viền vàng để đặt quân.', { name: name(game.turn) })
  })()

  const opening =
    game.opening && game.used === 0
      ? t('Đổ chọn lượt: Trắng {a}, Đen {b} — {name} đi trước bằng hai số này.', {
          a: game.opening[0],
          b: game.opening[1],
          name: name(game.turn),
        })
      : null

  const diceFace = game.turn === 0 ? { face: C.white, pip: '#1d232b' } : { face: C.black, pip: '#f7f2e4' }
  const diceList = game.dice ? (game.dice[0] === game.dice[1] ? [game.dice[0], game.dice[0], game.dice[0], game.dice[0]] : game.dice) : []
  // mặt đã dùng: đếm theo giá trị
  const usedFlags = (() => {
    const rem = [...game.remaining]
    return diceList.map((v) => {
      const k = rem.indexOf(v)
      if (k >= 0) {
        rem.splice(k, 1)
        return false
      }
      return true
    })
  })()

  const humanDoubleDialog = game.phase === 'doubled' && !isAi(other(game.turn))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Backgammon')}
        description={t('Cờ Backgammon đủ luật: vào quân từ bar, đánh quân lẻ, đưa quân ra, gammon/backgammon và cược gấp đôi. Chơi với máy (2 mức) hoặc hai người trên một máy.')}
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
        <Stack spacing={2}>
          <BoardSvg
            board={game.board}
            selected={selected === null ? null : selected === BAR ? (game.turn === 0 ? -2 : -3) : absOf(game.turn, selected)}
            targets={targetsAbs}
            movable={movableAbs}
            lastTo={lastTo}
            onPoint={onPoint}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 56 }}>
              {diceList.map((v, i) => (
                <Die key={i} value={v} rollKey={`${game.rollId}-${i}`} size={diceList.length > 2 ? 40 : 48} used={usedFlags[i]} {...diceFace} />
              ))}
              {game.phase === 'roll' && humanTurn && (
                <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={humanRoll} disabled={thinking}>
                  {t('Đổ xúc xắc')}
                </Button>
              )}
              {game.phase === 'roll' && humanTurn && canDouble(game, settings.cube) && (
                <Button variant="outlined" onClick={offerDouble} disabled={thinking}>
                  {t('Gấp đôi')}
                </Button>
              )}
              {turnDone && humanTurn && (
                <Button variant="contained" startIcon={<DoneIcon />} onClick={finishTurn}>
                  {t('Xong lượt')}
                </Button>
              )}
            </Stack>
            <Stack spacing={0.25} sx={{ textAlign: { sm: 'right' } }}>
              <Typography variant="body2" color="text.secondary">
                {t('Số bước còn lại — {white}: {wp} · {black}: {bp}', {
                  white: name(0),
                  wp: pipCount(game.board, 0),
                  black: name(1),
                  bp: pipCount(game.board, 1),
                })}
              </Typography>
              {settings.cube && (
                <Typography variant="body2" color="text.secondary">
                  {game.cubeOwner === -1
                    ? t('Cược: {cube} (ở giữa)', { cube: game.cube })
                    : t('Cược: {cube} — {name} giữ', { cube: game.cube, name: name(game.cubeOwner) })}
                </Typography>
              )}
            </Stack>
          </Stack>

          <Box
            role="status"
            aria-live="polite"
            sx={{
              p: 1.5,
              borderRadius: 1,
              border: 1,
              borderColor: game.phase === 'over' ? 'success.main' : 'divider',
              bgcolor: 'action.hover',
            }}
          >
            {opening && (
              <Typography variant="body2" color="text.secondary">
                {opening}
              </Typography>
            )}
            <Typography sx={{ fontWeight: 600 }}>{status}</Typography>
          </Box>
        </Stack>
      </Section>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Section title={t('Tuỳ chọn')}>
          <Stack spacing={2}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={settings.mode}
              onChange={(_, v: Settings['mode'] | null) => v && setSettings({ ...settings, mode: v })}
            >
              <ToggleButton value="ai">{t('Chơi với máy')}</ToggleButton>
              <ToggleButton value="local">{t('Hai người')}</ToggleButton>
            </ToggleButtonGroup>
            {vsAi && (
              <ToggleButtonGroup
                exclusive
                size="small"
                value={settings.level}
                onChange={(_, v: Level | null) => v && setSettings({ ...settings, level: v })}
              >
                <ToggleButton value="easy">{t('Dễ')}</ToggleButton>
                <ToggleButton value="hard">{t('Khó')}</ToggleButton>
              </ToggleButtonGroup>
            )}
            <FormControlLabel
              control={<Switch checked={settings.cube} onChange={(e) => setSettings({ ...settings, cube: e.target.checked })} />}
              label={t('Dùng khối cược gấp đôi')}
            />
            <Typography variant="body2" color="text.secondary">
              {vsAi
                ? t('Bạn cầm quân Trắng (đi về góc dưới bên phải). Mức Khó tính trước mọi cách đổ của đối thủ.')
                : t('Trắng đi về góc dưới bên phải, Đen đi về góc trên bên phải. Hai người lần lượt dùng chung một máy.')}
            </Typography>
          </Stack>
        </Section>
        <Section
          title={t('Tỉ số')}
          action={
            (score[0] > 0 || score[1] > 0) && (
              <Button size="small" color="inherit" onClick={() => setScore([0, 0])}>
                {t('Đặt lại')}
              </Button>
            )
          }
        >
          <Stack direction="row" spacing={3} sx={{ alignItems: 'baseline' }}>
            {[0, 1].map((s) => (
              <Box key={s}>
                <Typography variant="body2" color="text.secondary">
                  {name(s as Side)}
                </Typography>
                <Typography sx={{ fontSize: '2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{score[s]}</Typography>
              </Box>
            ))}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t('Điểm mỗi ván = giá trị cược × 1 (thường), × 2 (gammon) hoặc × 3 (backgammon).')}
          </Typography>
        </Section>
      </Box>

      <RulesBox>
        <Typography>
          {t('Mỗi bên có 15 quân. Trắng đi ngược chiều kim đồng hồ từ ô 24 về ô 1 (góc dưới bên phải là nhà), Đen đi theo chiều ngược lại. Ai đưa hết 15 quân ra khỏi bàn trước thì thắng.')}
        </Typography>
        <ul>
          <li>{t('Đầu ván mỗi bên đổ một viên; số lớn hơn đi trước và dùng luôn hai số đó.')}</li>
          <li>{t('Mỗi mặt xúc xắc là một nước đi riêng; đổ đôi (hai mặt bằng nhau) thì được đi bốn lần.')}</li>
          <li>{t('Không được dừng ở ô có từ 2 quân đối phương trở lên. Dừng ở ô chỉ có 1 quân đối phương (quân lẻ) thì đánh quân đó lên thanh giữa.')}</li>
          <li>{t('Có quân trên thanh giữa thì phải đưa nó vào nhà đối phương trước khi đi quân khác.')}</li>
          <li>{t('Phải dùng cả hai mặt nếu có thể; nếu chỉ dùng được một mặt thì phải dùng mặt lớn hơn (nếu đi được).')}</li>
          <li>{t('Khi cả 15 quân đã về nhà thì được đưa quân ra. Mặt lớn hơn khoảng cách chỉ được dùng cho quân ở ô xa nhất.')}</li>
          <li>{t('Thắng khi đối thủ chưa đưa quân nào ra là gammon (×2); nếu đối thủ còn quân trên thanh giữa hoặc trong nhà bạn là backgammon (×3).')}</li>
          <li>{t('Khối cược: trước khi đổ, người giữ cược (hoặc bất kỳ ai khi cược ở giữa) có thể đề nghị gấp đôi. Đối thủ nhận thì giữ cược, bỏ thì thua ngay số điểm hiện tại.')}</li>
        </ul>
        <Typography>
          {t('Cách chơi: bấm (hoặc chạm, hoặc Tab rồi Enter) vào quân có chấm vàng, rồi bấm ô viền vàng. Có thể đi liền nhiều mặt bằng một quân. Bấm vào khay bên phải để đưa quân ra.')}
        </Typography>
      </RulesBox>

      <Dialog open={humanDoubleDialog} aria-labelledby="bg-double-title">
        <DialogTitle id="bg-double-title">{t('Đề nghị gấp đôi')}</DialogTitle>
        <DialogContent>
          <Typography>
            {t('{name} muốn gấp đôi cược lên {cube}. {other} nhận cược hay bỏ ván (thua {points} điểm)?', {
              name: name(game.turn),
              cube: game.cube * 2,
              other: name(other(game.turn)),
              points: game.cube,
            })}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => respondDouble(false)}>
            {t('Bỏ ván')}
          </Button>
          <Button variant="contained" onClick={() => respondDouble(true)} autoFocus>
            {t('Nhận cược')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
