import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import UndoIcon from '@mui/icons-material/Undo'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import LightbulbIcon from '@mui/icons-material/LightbulbOutlined'
import FlagIcon from '@mui/icons-material/Flag'
import TouchAppIcon from '@mui/icons-material/TouchApp'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import { Clock, RulesSection } from './ui.tsx'
import { formatClock, loadJson, saveJson, useGenerator, useStopwatch } from './hooks.ts'
import { buildNeighbors, countNumbers, deduce, floodReveal, placeMines, type Topology } from './mines.ts'

const STORAGE_KEY = 'game-minesweeper'
const BEST_KEY = 'game-minesweeper-best'
const S = 32
const HEX_R = 18
const SQ3 = Math.sqrt(3)

type Level = 'beginner' | 'intermediate' | 'expert' | 'custom'
const PRESET: Record<Exclude<Level, 'custom'>, { w: number; h: number; m: number }> = {
  beginner: { w: 9, h: 9, m: 10 },
  intermediate: { w: 16, h: 16, m: 40 },
  expert: { w: 30, h: 16, m: 99 },
}
const LEVEL_LABEL: Record<Level, string> = {
  beginner: t('Dễ — 9×9, 10 mìn'),
  intermediate: t('Vừa — 16×16, 40 mìn'),
  expert: t('Khó — 30×16, 99 mìn'),
  custom: t('Tuỳ chỉnh'),
}
const TOPO_LABEL: Record<Topology, string> = {
  square: t('Ô vuông cổ điển'),
  hex: t('Lục giác'),
  torus: t('Hình xuyến (tràn viền)'),
}

/** 0 đang úp, 1 đã mở, 2 cắm cờ */
type Cell = 0 | 1 | 2
type Status = 'ready' | 'playing' | 'won' | 'lost'

interface Game {
  topo: Topology
  level: Level
  noGuess: boolean
  w: number
  h: number
  count: number
  /** Ô có mìn; null khi chưa bấm lượt đầu */
  mines: number[] | null
  cells: Cell[]
  status: Status
  exploded: number
  /** Đã dùng hoàn tác / gợi ý / chơi lại → không tính kỷ lục */
  assisted: boolean
}

interface Settings {
  topo: Topology
  level: Level
  noGuess: boolean
  cw: number
  ch: number
  cm: number
}

interface Saved {
  settings: Settings
  game: Game
  elapsed: number
}

type Best = Record<string, number[]>
const bestKey = (g: { topo: Topology; level: Level; noGuess: boolean }) => `${g.topo}|${g.level}|${g.noGuess ? 1 : 0}`

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v) || lo))

function freshGame(s: Settings): Game {
  let w: number
  let h: number
  let count: number
  if (s.level === 'custom') {
    w = clamp(s.cw, 5, 40)
    h = clamp(s.ch, 5, 30)
    count = clamp(s.cm, 1, w * h - 1)
  } else {
    ;({ w, h, m: count } = PRESET[s.level])
    // Màn hình hẹp: bàn khó xoay dọc 16×30 cho dễ bấm
    if (s.level === 'expert' && typeof window !== 'undefined' && window.innerWidth < 760) [w, h] = [h, w]
  }
  return {
    topo: s.topo,
    level: s.level,
    noGuess: s.noGuess,
    w,
    h,
    count,
    mines: null,
    cells: new Array<Cell>(w * h).fill(0),
    status: 'ready',
    exploded: -1,
    assisted: false,
  }
}

/** Toạ độ tâm và hình dạng ô. */
function geometry(topo: Topology, w: number, h: number) {
  if (topo === 'hex') {
    const cw = SQ3 * HEX_R
    const center = (i: number) => {
      const r = Math.floor(i / w)
      const c = i % w
      return { x: cw * (c + 0.5 * (r % 2)) + cw / 2, y: HEX_R + 1.5 * HEX_R * r }
    }
    const corners = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6
      return [Math.cos(a) * (HEX_R - 0.8), Math.sin(a) * (HEX_R - 0.8)]
    })
    const shape = (i: number) => {
      const { x, y } = center(i)
      return corners.map(([dx, dy]) => `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`).join(' ')
    }
    return { width: cw * (w + 0.5), height: 1.5 * HEX_R * (h - 1) + 2 * HEX_R, center, shape, unit: cw }
  }
  const center = (i: number) => ({ x: (i % w) * S + S / 2, y: Math.floor(i / w) * S + S / 2 })
  return { width: w * S, height: h * S, center, shape: null, unit: S }
}

export default function MinesweeperPage() {
  const generate = useGenerator()
  const [saved] = useState(() => {
    const s = loadJson<Saved>(STORAGE_KEY)
    return s && s.game && Array.isArray(s.game.cells) && s.game.cells.length === s.game.w * s.game.h ? s : null
  })
  const [settings, setSettings] = useState<Settings>(
    saved?.settings ?? { topo: 'square', level: 'beginner', noGuess: false, cw: 20, ch: 12, cm: 40 },
  )
  const [game, setGame] = useState<Game>(() => saved?.game ?? freshGame(settings))
  const [history, setHistory] = useState<Game[]>([])
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'open' | 'flag'>('open')
  const [message, setMessage] = useState<{ kind: 'info' | 'success' | 'warning' | 'error'; text: string } | null>(null)
  const [hintCell, setHintCell] = useState(-1)
  const [cursor, setCursor] = useState(0)
  const [focused, setFocused] = useState(false)
  const [best, setBest] = useState<Best>(() => loadJson<Best>(BEST_KEY) ?? {})
  const [elapsed, setElapsed] = useStopwatch(game.status === 'playing', saved?.elapsed ?? 0)
  const press = useRef<{ i: number; x: number; y: number; timer: number; fired: boolean } | null>(null)

  const { w, h } = game
  const nb = useMemo(() => buildNeighbors(game.topo, w, h), [game.topo, w, h])
  const mineMask = useMemo(() => {
    const m = new Uint8Array(w * h)
    game.mines?.forEach((i) => (m[i] = 1))
    return m
  }, [game.mines, w, h])
  const numbers = useMemo(() => countNumbers(nb, mineMask), [nb, mineMask])
  const geo = useMemo(() => geometry(game.topo, w, h), [game.topo, w, h])

  const sec = Math.floor(elapsed / 1000)
  useEffect(() => {
    saveJson(STORAGE_KEY, { settings, game, elapsed } satisfies Saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, game, sec])

  const start = (s: Settings = settings) => {
    setSettings(s)
    setGame(freshGame(s))
    setHistory([])
    setElapsed(0)
    setMessage(null)
    setHintCell(-1)
    setBusy(false)
  }

  const finish = (g: Game): Game => {
    if (g.status !== 'playing') return g
    const opened = g.cells.filter((c) => c === 1).length
    if (opened !== g.w * g.h - g.count) return g
    const done: Game = { ...g, status: 'won', cells: g.cells.map((c) => (c === 1 ? 1 : 2)) }
    const key = bestKey(g)
    let record = false
    if (!g.assisted && g.level !== 'custom') {
      const list = [...(best[key] ?? []), Math.round(elapsed)].sort((a, b) => a - b).slice(0, 5)
      record = list[0] === Math.round(elapsed)
      const next = { ...best, [key]: list }
      setBest(next)
      saveJson(BEST_KEY, next)
    }
    setMessage({
      kind: 'success',
      text: record
        ? t('Thắng rồi! Kỷ lục mới: {time}.', { time: formatClock(elapsed) })
        : t('Thắng rồi! Thời gian: {time}.', { time: formatClock(elapsed) }),
    })
    celebrate()
    return done
  }

  /** Mở một loạt ô (đã biết bàn mìn). Trúng mìn → thua. */
  const openCells = (g: Game, list: number[], mask: Uint8Array, nums: Int8Array): Game => {
    const cells = [...g.cells]
    const open = new Uint8Array(cells.map((c) => (c === 1 ? 1 : 0)))
    const flags = new Uint8Array(cells.map((c) => (c === 2 ? 1 : 0)))
    for (const i of list) {
      if (cells[i] !== 0) continue
      if (mask[i]) {
        setMessage({ kind: 'error', text: t('Bùm! Trúng mìn rồi. Bấm "Hoàn tác" để thử lại nước vừa rồi, hoặc chơi ván mới.') })
        cells[i] = 1
        return { ...g, cells, status: 'lost', exploded: i }
      }
      for (const x of floodReveal(nb, nums, open, i, flags)) cells[x] = 1
    }
    return finish({ ...g, cells, status: 'playing' })
  }

  const commit = (next: Game) => {
    if (next === game) return
    setHistory((hs) => [...hs.slice(-99), game])
    setGame(next)
    setHintCell(-1)
  }

  const reveal = (i: number) => {
    if (busy || game.cells[i] !== 0) return
    if (game.status === 'won' || game.status === 'lost') return
    if (!game.mines) {
      if (game.noGuess) {
        setBusy(true)
        setMessage({ kind: 'info', text: t('Đang tạo bàn chơi giải được bằng logic…') })
        const g0 = game
        void generate({ kind: 'mines', topo: g0.topo, w: g0.w, h: g0.h, count: g0.count, first: i }).then((res) => {
          setBusy(false)
          let mines = res.kind === 'mines' ? res.mines : null
          if (mines) setMessage(null)
          else {
            const m = placeMines(nb, g0.count, i)
            mines = [...m.keys()].filter((x) => m[x])
            setMessage({ kind: 'warning', text: t('Không tạo được bàn "không cần đoán" với mật độ mìn này — đã chuyển sang bàn ngẫu nhiên thường.') })
          }
          const mask = new Uint8Array(g0.w * g0.h)
          mines.forEach((x) => (mask[x] = 1))
          const g1 = { ...g0, mines, noGuess: !!res && res.kind === 'mines' && !!res.mines }
          setElapsed(0)
          commit(openCells(g1, [i], mask, countNumbers(nb, mask)))
        })
        return
      }
      const mask = placeMines(nb, game.count, i)
      const g1 = { ...game, mines: [...mask.keys()].filter((x) => mask[x]) }
      setElapsed(0)
      commit(openCells(g1, [i], mask, countNumbers(nb, mask)))
      return
    }
    setMessage(null)
    commit(openCells(game, [i], mineMask, numbers))
  }

  /** Bấm vào số đã mở: đủ cờ xung quanh thì mở hết các ô còn lại quanh nó. */
  const chord = (i: number) => {
    if (game.status !== 'playing' || game.cells[i] !== 1 || numbers[i] <= 0) return
    const flags = nb[i].filter((x) => game.cells[x] === 2).length
    const hidden = nb[i].filter((x) => game.cells[x] === 0)
    if (flags !== numbers[i] || !hidden.length) return
    commit(openCells(game, hidden, mineMask, numbers))
  }

  const toggleFlag = (i: number) => {
    if (game.status !== 'playing' || game.cells[i] === 1) return
    const cells = [...game.cells]
    cells[i] = cells[i] === 2 ? 0 : 2
    commit({ ...game, cells })
  }

  const primary = (i: number) => {
    if (game.cells[i] === 1) chord(i)
    else if (mode === 'flag' && game.status === 'playing') toggleFlag(i)
    else if (game.cells[i] === 0) reveal(i)
  }
  const secondary = (i: number) => {
    if (game.cells[i] === 1) chord(i)
    else if (mode === 'flag') reveal(i)
    else toggleFlag(i)
  }

  const cellOf = (e: PointerEvent) => {
    const el = (e.target as Element).closest('[data-i]')
    return el ? Number(el.getAttribute('data-i')) : -1
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const i = cellOf(e)
    if (i < 0) return
    setCursor(i)
    if (e.button === 2) {
      toggleFlag(i)
      return
    }
    if (e.button === 1) {
      e.preventDefault()
      chord(i)
      return
    }
    if (e.button !== 0) return
    const p = { i, x: e.clientX, y: e.clientY, timer: 0, fired: false }
    if (e.pointerType !== 'mouse') {
      p.timer = window.setTimeout(() => {
        p.fired = true
        navigator.vibrate?.(25)
        secondary(i)
      }, 420)
    }
    press.current = p
  }
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const p = press.current
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) {
      clearTimeout(p.timer)
      press.current = null
    }
  }
  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const p = press.current
    press.current = null
    if (!p) return
    clearTimeout(p.timer)
    if (p.fired || cellOf(e) !== p.i) return
    primary(p.i)
  }
  const onPointerCancel = () => {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    const r = Math.floor(cursor / w)
    const c = cursor % w
    const move = (dr: number, dc: number) => {
      e.preventDefault()
      setCursor(((r + dr + h) % h) * w + ((c + dc + w) % w))
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undo()
      return
    }
    switch (e.key) {
      case 'ArrowUp':
        return move(-1, 0)
      case 'ArrowDown':
        return move(1, 0)
      case 'ArrowLeft':
        return move(0, -1)
      case 'ArrowRight':
        return move(0, 1)
      case ' ':
      case 'Enter':
        e.preventDefault()
        return game.cells[cursor] === 1 ? chord(cursor) : reveal(cursor)
      case 'f':
      case 'F':
        return toggleFlag(cursor)
    }
  }

  const undo = () => {
    if (!history.length) return
    setGame({ ...history[history.length - 1], assisted: true })
    setHistory((hs) => hs.slice(0, -1))
    setMessage(null)
    setHintCell(-1)
  }

  const restart = () => {
    if (!game.mines) return
    setGame({ ...game, cells: new Array<Cell>(w * h).fill(0), status: 'ready', exploded: -1, assisted: true })
    setHistory([])
    setElapsed(0)
    setHintCell(-1)
    setMessage({ kind: 'info', text: t('Chơi lại đúng bàn này — lần này không tính kỷ lục.') })
  }

  const hint = () => {
    if (!game.mines || game.status === 'ready') {
      setMessage({ kind: 'info', text: t('Bấm vào ô bất kỳ — lượt đầu luôn an toàn.') })
      return
    }
    if (game.status !== 'playing') return
    const open = new Uint8Array(game.cells.map((c) => (c === 1 ? 1 : 0)))
    const d = deduce(nb, open, numbers, game.count)
    const safe = d.safe.filter((x) => game.cells[x] !== 1)
    const wrongFlag = game.cells.findIndex((c, i) => c === 2 && !mineMask[i] && d.safe.includes(i))
    setGame((g) => ({ ...g, assisted: true }))
    if (wrongFlag >= 0) {
      setHintCell(wrongFlag)
      setMessage({ kind: 'info', text: t('Ô được tô sáng cắm cờ nhầm — chắc chắn không có mìn.') })
    } else if (safe.length) {
      const pickCell = safe.find((x) => game.cells[x] === 0) ?? safe[0]
      setHintCell(pickCell)
      setCursor(pickCell)
      setMessage({ kind: 'info', text: t('Ô được tô sáng chắc chắn an toàn — suy ra được từ các con số.') })
    } else {
      const m = d.mines.find((x) => game.cells[x] === 0)
      if (m !== undefined) {
        setHintCell(m)
        setMessage({ kind: 'info', text: t('Ô được tô sáng chắc chắn có mìn — hãy cắm cờ.') })
      } else setMessage({ kind: 'warning', text: t('Không còn ô nào suy ra chắc chắn được — đến lúc phải đoán.') })
    }
  }

  const flags = game.cells.filter((c) => c === 2).length
  const lost = game.status === 'lost'
  const done = game.status === 'won' || lost

  const render = (i: number): ReactNode => {
    const st = game.cells[i]
    const { x, y } = geo.center(i)
    const isMine = !!mineMask[i]
    let cls = st === 1 ? 'open' : 'hid'
    if (lost && i === game.exploded) cls = 'boom'
    const shape = geo.shape ? (
      <polygon className={cls} points={geo.shape(i)} />
    ) : (
      <rect className={cls} x={(i % w) * S + 0.75} y={Math.floor(i / w) * S + 0.75} width={S - 1.5} height={S - 1.5} rx={4} />
    )
    let content: ReactNode = null
    if (st === 1 && !isMine && numbers[i] > 0)
      content = (
        <text className={`num n${numbers[i]}`} x={x} y={y + 0.5}>
          {numbers[i]}
        </text>
      )
    else if ((st === 1 || (lost && st === 0)) && isMine) content = <Mine x={x} y={y} />
    else if (st === 2) {
      content = <Flag x={x} y={y} />
      if (lost && !isMine)
        content = (
          <>
            <Mine x={x} y={y} />
            <path className="cross" d={`M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}`} />
          </>
        )
    }
    return (
      <g key={i} data-i={i}>
        {shape}
        {content}
      </g>
    )
  }

  const ring = (i: number, cls: string) => {
    const { x, y } = geo.center(i)
    return geo.shape ? (
      <circle className={cls} cx={x} cy={y} r={HEX_R - 4} />
    ) : (
      <rect className={cls} x={x - S / 2 + 2.5} y={y - S / 2 + 2.5} width={S - 5} height={S - 5} rx={5} />
    )
  }

  const update = (patch: Partial<Settings>) => start({ ...settings, ...patch })
  const curBest = best[bestKey(game)]?.[0]

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Dò mìn — nhiều biến thể')}
        description={t(
          'Dò mìn cổ điển với lượt đầu luôn an toàn, mở nhanh bằng số, cắm cờ — thêm bàn lục giác, bàn hình xuyến tràn viền và chế độ "không cần đoán" giải được hoàn toàn bằng logic.',
        )}
        note={t('Chơi ngay trên trình duyệt, ván đang chơi và kỷ lục được lưu trên máy bạn.')}
      />

      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))' }}>
            <TextField select label={t('Kiểu bàn')} value={settings.topo} onChange={(e) => update({ topo: e.target.value as Topology })}>
              {(Object.keys(TOPO_LABEL) as Topology[]).map((k) => (
                <MenuItem key={k} value={k}>
                  {TOPO_LABEL[k]}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label={t('Độ khó')} value={settings.level} onChange={(e) => update({ level: e.target.value as Level })}>
              {(Object.keys(LEVEL_LABEL) as Level[]).map((k) => (
                <MenuItem key={k} value={k}>
                  {LEVEL_LABEL[k]}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          {settings.level === 'custom' && (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(140px, 100%), 1fr))' }}>
              <TextField
                label={t('Số cột (5–40)')}
                type="number"
                value={settings.cw}
                onChange={(e) => setSettings({ ...settings, cw: Number(e.target.value) })}
              />
              <TextField
                label={t('Số hàng (5–30)')}
                type="number"
                value={settings.ch}
                onChange={(e) => setSettings({ ...settings, ch: Number(e.target.value) })}
              />
              <TextField
                label={t('Số mìn')}
                type="number"
                value={settings.cm}
                onChange={(e) => setSettings({ ...settings, cm: Number(e.target.value) })}
              />
            </Box>
          )}
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <FormControlLabel
              control={<Switch checked={settings.noGuess} onChange={(e) => update({ noGuess: e.target.checked })} />}
              label={t('Không cần đoán (giải được bằng logic)')}
            />
            <Box sx={{ flexGrow: 1 }} />
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => start()}>
              {t('Ván mới')}
            </Button>
          </Stack>
        </Stack>
      </Section>

      <Section
        title={`${TOPO_LABEL[game.topo]} · ${game.w}×${game.h}`}
        action={
          <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)} aria-label={t('Chạm để')}>
            <ToggleButton value="open" aria-label={t('Chạm để mở ô')}>
              <TouchAppIcon fontSize="small" sx={{ mr: 0.5 }} />
              {t('Mở ô')}
            </ToggleButton>
            <ToggleButton value="flag" aria-label={t('Chạm để cắm cờ')}>
              <FlagIcon fontSize="small" sx={{ mr: 0.5 }} />
              {t('Cắm cờ')}
            </ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <FlagIcon fontSize="small" sx={{ color: 'error.main' }} />
              <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{game.count - flags}</Typography>
            </Stack>
            <Clock ms={elapsed} />
            {game.noGuess && <Typography color="text.secondary">{t('Không cần đoán')}</Typography>}
            <Box sx={{ flexGrow: 1 }} />
            <Button size="small" startIcon={<UndoIcon />} onClick={undo} disabled={!history.length || busy}>
              {t('Hoàn tác')}
            </Button>
            <Button size="small" startIcon={<RestartAltIcon />} onClick={restart} disabled={!game.mines || busy}>
              {t('Chơi lại bàn này')}
            </Button>
            <Button size="small" startIcon={<LightbulbIcon />} onClick={hint} disabled={done || busy}>
              {t('Gợi ý')}
            </Button>
          </Stack>

          <Box sx={{ position: 'relative', overflowX: 'auto', display: 'flex', justifyContent: 'safe center' }}>
            <Box
              component="svg"
              viewBox={`-3 -3 ${geo.width + 6} ${geo.height + 6}`}
              tabIndex={0}
              role="grid"
              aria-label={t('Bàn dò mìn')}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              sx={(theme) => {
                const v = theme.vars ?? theme
                return {
                  flexShrink: 0,
                  width: `min(100%, ${Math.round(((geo.width + 6) / geo.unit) * 38)}px)`,
                  minWidth: Math.round(((geo.width + 6) / geo.unit) * 22),
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                  outline: 'none',
                  opacity: busy ? 0.5 : 1,
                  '& .hid': { fill: '#c3cedb', stroke: '#8f9caf', strokeWidth: 1, cursor: done ? 'default' : 'pointer' },
                  '& g:hover .hid': done ? {} : { fill: '#d4dde8' },
                  '& .open': { fill: v.palette.background.default, stroke: v.palette.divider, strokeWidth: 1 },
                  '& .boom': { fill: v.palette.error.main },
                  '& .num': { fontWeight: 800, fontSize: 18, textAnchor: 'middle', dominantBaseline: 'central', pointerEvents: 'none' },
                  '& .n1': { fill: '#1b5fa8' },
                  '& .n2': { fill: '#256b2a' },
                  '& .n3': { fill: '#b3261e' },
                  '& .n4': { fill: '#3b2a8f' },
                  '& .n5': { fill: '#8a3b00' },
                  '& .n6': { fill: '#0f6b6b' },
                  '& .n7': { fill: '#1b222c' },
                  '& .n8': { fill: '#5d6670' },
                  '& .mine': { fill: v.palette.text.primary },
                  '& .mine-line': { stroke: v.palette.text.primary, strokeWidth: 2.2, strokeLinecap: 'round' },
                  '& .flag': { fill: v.palette.error.main },
                  '& .pole': { stroke: v.palette.text.primary, strokeWidth: 2, strokeLinecap: 'round' },
                  '& .cross': { stroke: v.palette.error.main, strokeWidth: 2.5, strokeLinecap: 'round' },
                  '& .hint': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 3.5 },
                  '& .cursor': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 2.5, strokeDasharray: '5 3', pointerEvents: 'none' },
                  '& .wrap': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 2, strokeDasharray: '8 5' },
                  '& .hint, & .wrap, & .mine, & .mine-line, & .flag, & .pole, & .cross': { pointerEvents: 'none' },
                  ...theme.applyStyles('dark', {
                    '& .hid': { fill: '#4a5463', stroke: '#6b7686', strokeWidth: 1 },
                    '& g:hover .hid': done ? {} : { fill: '#576274' },
                    '& .n1': { fill: '#93c0f5' },
                    '& .n2': { fill: '#8fd694' },
                    '& .n3': { fill: '#ff8a80' },
                    '& .n4': { fill: '#c3a9ff' },
                    '& .n5': { fill: '#ffb27a' },
                    '& .n6': { fill: '#7ee0e0' },
                    '& .n7': { fill: '#f2f4f6' },
                    '& .n8': { fill: '#b0b8c2' },
                  }),
                }
              }}
            >
              {game.cells.map((_, i) => render(i))}
              {game.topo === 'torus' && <rect className="wrap" x={-1.5} y={-1.5} width={geo.width + 3} height={geo.height + 3} rx={6} />}
              {hintCell >= 0 && ring(hintCell, 'hint')}
              {focused && ring(cursor, 'cursor')}
            </Box>
            {busy && (
              <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                <CircularProgress />
              </Stack>
            )}
          </Box>

          {game.topo === 'torus' && (
            <Typography variant="body2" color="text.secondary">
              {t('Bàn hình xuyến: mép trái nối liền mép phải, mép trên nối liền mép dưới — ô ở góc cũng có đủ 8 ô xung quanh.')}
            </Typography>
          )}
          {message && <Alert severity={message.kind}>{message.text}</Alert>}
          <Typography variant="body2" color="text.secondary">
            {t(
              'Chuột: bấm trái mở ô, bấm phải cắm cờ, bấm vào số (hoặc bấm giữa) để mở nhanh các ô xung quanh khi đã đủ cờ. Điện thoại: chạm để mở, chạm giữ để cắm cờ (hoặc đổi sang chế độ "Cắm cờ"). Bàn phím: phím mũi tên, Space mở ô, F cắm cờ, Ctrl+Z hoàn tác.',
            )}
          </Typography>
        </Stack>
      </Section>

      <Section title={t('Kỷ lục')}>
        <Stack spacing={1.5}>
          <StatGrid
            items={(['beginner', 'intermediate', 'expert'] as const).map((lv) => {
              const list = best[bestKey({ topo: game.topo, level: lv, noGuess: game.noGuess })] ?? []
              return {
                label: LEVEL_LABEL[lv],
                value: list.length ? formatClock(list[0]) : '—',
                hint: list.length > 1 ? list.slice(1).map(formatClock).join(' · ') : undefined,
                primary: lv === game.level && !!curBest,
              }
            })}
          />
          <Typography variant="body2" color="text.secondary">
            {t('Kỷ lục theo kiểu bàn đang chơi ({mode}). Ván có dùng hoàn tác, gợi ý hoặc chơi lại không được tính.', {
              mode: `${TOPO_LABEL[game.topo]}${game.noGuess ? ` · ${t('Không cần đoán')}` : ''}`,
            })}
          </Typography>
        </Stack>
      </Section>

      <RulesSection>
        <Typography>
          {t('Mục tiêu: mở hết mọi ô không có mìn. Mỗi con số cho biết có bao nhiêu mìn nằm ở các ô xung quanh nó.')}
        </Typography>
        <ul>
          <li>{t('Lượt bấm đầu tiên luôn an toàn và thường mở ra cả một vùng.')}</li>
          <li>{t('Cắm cờ lên ô bạn chắc có mìn. Khi số cờ quanh một con số bằng đúng con số đó, bấm vào số để mở nhanh các ô còn lại.')}</li>
          <li>{t('Bàn lục giác: mỗi ô có 6 ô xung quanh. Bàn hình xuyến: các mép nối vòng với nhau nên ô nào cũng có 8 ô xung quanh.')}</li>
          <li>
            {t(
              'Chế độ "không cần đoán": bàn được tạo sau lượt bấm đầu và được kiểm tra bằng bộ giải logic — luôn có cách đi tiếp mà không phải đoán may rủi (có tính cả tổng số mìn còn lại).',
            )}
          </li>
        </ul>
        <Typography>
          {t('"Gợi ý" chỉ ra một ô chắc chắn an toàn (hoặc chắc chắn có mìn) suy ra từ những gì đang thấy trên bàn.')}
        </Typography>
      </RulesSection>
    </Stack>
  )
}

function Mine({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        className="mine-line"
        d={`M${x - 10} ${y}H${x + 10}M${x} ${y - 10}V${y + 10}M${x - 7} ${y - 7}L${x + 7} ${y + 7}M${x + 7} ${y - 7}L${x - 7} ${y + 7}`}
      />
      <circle className="mine" cx={x} cy={y} r={6.5} />
    </g>
  )
}

function Flag({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path className="pole" d={`M${x - 3} ${y - 9}V${y + 8}M${x - 7} ${y + 9}H${x + 4}`} />
      <polygon className="flag" points={`${x - 3},${y - 10} ${x + 8},${y - 5} ${x - 3},${y}`} />
    </g>
  )
}
