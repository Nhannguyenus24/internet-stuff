import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import BackspaceIcon from '@mui/icons-material/BackspaceOutlined'
import EditIcon from '@mui/icons-material/EditOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined'
import LightbulbIcon from '@mui/icons-material/LightbulbOutlined'
import ReplayIcon from '@mui/icons-material/Replay'
import UndoIcon from '@mui/icons-material/Undo'
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import Board from './Board.tsx'
import type { Kind, Level, Puzzle } from './model.ts'
import { findConflicts, peersOf } from './rules.ts'
import type { GenRequest, GenResponse } from './generate.worker.ts'

export interface Settings {
  n: number
  level: Level
  hideOps: boolean
}

interface Game {
  puzzle: Puzzle
  values: number[]
  notes: number[]
  done: boolean
  revealed: boolean
  hints: number
}

interface Saved extends Game {
  v: 1
  elapsed: number
}

export interface ExtraContext {
  puzzle: Puzzle
  selected: number | null
  values: number[]
}

interface Props {
  kind: Kind
  storageKey: string
  title: string
  description: string
  sizes: number[]
  defaultSize: number
  /** Có công tắc "ẩn phép tính" (Calcudoku) */
  hideOpsOption?: boolean
  rules: ReactNode
  /** Khối phụ dưới bàn phím số (vd. bảng tổ hợp lồng của Killer) */
  extra?: (ctx: ExtraContext) => ReactNode
}

const LEVELS: { id: Level; label: string }[] = [
  { id: 'easy', label: t('Dễ') },
  { id: 'medium', label: t('Vừa') },
  { id: 'hard', label: t('Khó') },
]

const HISTORY = 400

function formatTime(ms: number) {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // hết dung lượng / chế độ riêng tư — bỏ qua
  }
}

/** Đồng hồ bấm giờ: cộng dồn thời gian chạy, dừng khi tab ẩn hoặc đã xong. */
function useStopwatch(running: boolean, initialMs: number) {
  const base = useRef(initialMs)
  const since = useRef<number | null>(null)
  const get = useCallback(() => base.current + (since.current === null ? 0 : performance.now() - since.current), [])
  const reset = useCallback((ms: number) => {
    base.current = ms
    since.current = since.current === null ? null : performance.now()
  }, [])
  useEffect(() => {
    const sync = () => {
      const active = running && document.visibilityState === 'visible'
      if (active && since.current === null) since.current = performance.now()
      if (!active && since.current !== null) {
        base.current += performance.now() - since.current
        since.current = null
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      if (since.current !== null) {
        base.current += performance.now() - since.current
        since.current = null
      }
    }
  }, [running])
  return useMemo(() => ({ get, reset }), [get, reset])
}

function Clock({ get }: { get: () => number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 500)
    return () => clearInterval(id)
  }, [])
  return <>{formatTime(get())}</>
}

function useGenerator() {
  const worker = useRef<Worker | null>(null)
  const seq = useRef(0)
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )
  return useCallback((req: Omit<GenRequest, 'id'>) => {
    // mỗi lần sinh mới thì huỷ lần cũ đang chạy dở
    worker.current?.terminate()
    const w = new Worker(new URL('./generate.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    const id = ++seq.current
    return new Promise<Puzzle>((resolve, reject) => {
      w.onmessage = (ev: MessageEvent<GenResponse>) => {
        if (ev.data.id !== id) return
        w.terminate()
        if (worker.current === w) worker.current = null
        if ('error' in ev.data) reject(new Error(ev.data.error))
        else resolve(ev.data.puzzle)
      }
      w.onerror = (e) => {
        w.terminate()
        reject(new Error(e.message || 'worker error'))
      }
      w.postMessage({ id, ...req } satisfies GenRequest)
    })
  }, [])
}

const fresh = (puzzle: Puzzle): Game => ({
  puzzle,
  values: [...puzzle.givens],
  notes: new Array(puzzle.n * puzzle.n).fill(0),
  done: false,
  revealed: false,
  hints: 0,
})

const bestKey = (s: Settings, kind: Kind) => `${s.n}-${s.level}${kind === 'calcudoku' && s.hideOps ? '-h' : ''}`

/** Vỏ trò chơi dùng chung: chọn kích cỡ & độ khó, bàn cờ, bàn phím số, ghi chú, hoàn tác, gợi ý, kiểm tra, đồng hồ. */
export default function LatinGame({ kind, storageKey, title, description, sizes, defaultSize, hideOpsOption, rules, extra }: Props) {
  const gameKey = `${storageKey}-game`
  const settingsKey = `${storageKey}-settings`
  const bestStoreKey = `${storageKey}-best`

  const [settings, setSettings] = useState<Settings>(() => {
    const s = load<Settings>(settingsKey)
    return s && sizes.includes(s.n) ? s : { n: defaultSize, level: 'easy', hideOps: false }
  })
  const saved = useMemo(() => {
    const g = load<Saved>(gameKey)
    return g && g.v === 1 && g.puzzle?.kind === kind && g.values?.length === g.puzzle.n ** 2 ? g : null
  }, [gameKey, kind])
  const [game, setGame] = useState<Game | null>(saved)
  const [history, setHistory] = useState<Pick<Game, 'values' | 'notes'>[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [pencil, setPencil] = useState(false)
  const [autoCheck, setAutoCheck] = useState(() => load<boolean>(`${storageKey}-autocheck`) ?? false)
  const [flash, setFlash] = useState<Set<number>>(new Set())
  const [message, setMessage] = useState<{ severity: 'success' | 'info' | 'warning' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(!saved)
  const [confirmReveal, setConfirmReveal] = useState(false)
  const [best, setBest] = useState<Record<string, number>>(() => load<Record<string, number>>(bestStoreKey) ?? {})
  const generate = useGenerator()
  const watch = useStopwatch(!!game && !game.done && !busy, saved?.elapsed ?? 0)

  const apply = useCallback(
    (puzzle: Puzzle) => {
      setGame(fresh(puzzle))
      setHistory([])
      setSelected(null)
      setFlash(new Set())
      watch.reset(0)
      setBusy(false)
    },
    [watch],
  )
  const fail = useCallback((e: unknown) => {
    setMessage({ severity: 'error', text: t('Không tạo được câu đố: {error}', { error: e instanceof Error ? e.message : String(e) }) })
    setBusy(false)
  }, [])
  const newGame = useCallback(
    (s: Settings) => generate({ kind, n: s.n, level: s.level, hideOps: s.hideOps }).then(apply, fail),
    [generate, kind, apply, fail],
  )

  // lần đầu (chưa có ván lưu) thì tự tạo ván mới
  const initial = useRef(settings)
  useEffect(() => {
    const s = initial.current
    if (!saved) generate({ kind, n: s.n, level: s.level, hideOps: s.hideOps }).then(apply, fail)
  }, [saved, generate, kind, apply, fail])

  const startNew = () => {
    setBusy(true)
    setMessage(null)
    void newGame(settings)
  }

  // lưu ván đang chơi
  const gameRef = useRef(game)
  const persist = useCallback(() => {
    if (gameRef.current) store(gameKey, { v: 1, ...gameRef.current, elapsed: watch.get() } satisfies Saved)
  }, [gameKey, watch])
  useEffect(() => {
    gameRef.current = game
    persist()
  }, [game, persist])
  useEffect(() => {
    const id = setInterval(persist, 5000)
    window.addEventListener('pagehide', persist)
    return () => {
      clearInterval(id)
      window.removeEventListener('pagehide', persist)
      persist()
    }
  }, [persist])
  useEffect(() => store(settingsKey, settings), [settings, settingsKey])
  useEffect(() => store(`${storageKey}-autocheck`, autoCheck), [autoCheck, storageKey])

  const puzzle = game?.puzzle
  const conflicts = useMemo(
    () => (game ? findConflicts(game.puzzle, game.values) : { cells: new Set<number>(), cages: new Set<number>(), clues: new Set<number>() }),
    [game],
  )
  const wrong = useMemo(() => {
    if (!game) return flash
    if (!autoCheck && !game.revealed) return flash
    const out = new Set(flash)
    game.values.forEach((v, i) => v && !game.puzzle.givens[i] && v !== game.puzzle.solution[i] && out.add(i))
    return out
  }, [game, autoCheck, flash])

  const finish = useCallback(
    (g: Game): Game => {
      if (g.done || g.values.some((v, i) => v !== g.puzzle.solution[i])) return g
      const ms = watch.get()
      const key = bestKey({ n: g.puzzle.n, level: g.puzzle.level, hideOps: g.puzzle.hideOps }, kind)
      const prev = best[key]
      const record = !g.hints && (prev === undefined || ms < prev)
      if (record) {
        const next = { ...best, [key]: ms }
        setBest(next)
        store(bestStoreKey, next)
      }
      celebrate()
      setMessage({
        severity: 'success',
        text: record
          ? t('Giải xong trong {time} — kỷ lục mới!', { time: formatTime(ms) })
          : g.hints
            ? t('Giải xong trong {time} (dùng {hints} gợi ý).', { time: formatTime(ms), hints: g.hints })
            : t('Giải xong trong {time}!', { time: formatTime(ms) }),
      })
      return { ...g, done: true }
    },
    [best, bestStoreKey, kind, watch],
  )

  const update = useCallback(
    (fn: (g: Game) => Game | null) => {
      if (!game || game.done || busy) return
      const next = fn(game)
      if (!next) return
      setHistory((h) => [...h.slice(-HISTORY + 1), { values: game.values, notes: game.notes }])
      setFlash(new Set())
      setMessage(null)
      setGame(finish(next))
    },
    [game, busy, finish],
  )

  const input = useCallback(
    (v: number, asNote: boolean) => {
      if (selected === null) return
      update((g) => {
        const i = selected
        if (g.puzzle.givens[i]) return null
        const values = [...g.values]
        const notes = [...g.notes]
        if (asNote) {
          if (values[i]) return null
          notes[i] ^= 1 << v
          return { ...g, notes }
        }
        if (values[i] === v) {
          values[i] = 0
          return { ...g, values }
        }
        values[i] = v
        notes[i] = 0
        // bỏ ghi chú số này ở các ô cùng hàng/cột/khối
        for (const p of peersOf(g.puzzle, i)) notes[p] &= ~(1 << v)
        return { ...g, values, notes }
      })
    },
    [selected, update],
  )

  const erase = useCallback(() => {
    if (selected === null) return
    update((g) => {
      const i = selected
      if (g.puzzle.givens[i] || (!g.values[i] && !g.notes[i])) return null
      const values = [...g.values]
      const notes = [...g.notes]
      if (values[i]) values[i] = 0
      else notes[i] = 0
      return { ...g, values, notes }
    })
  }, [selected, update])

  const undo = useCallback(() => {
    if (!game || game.done || !history.length) return
    const last = history[history.length - 1]
    setHistory((h) => h.slice(0, -1))
    setGame({ ...game, ...last })
    setFlash(new Set())
    setMessage(null)
  }, [game, history])

  const restart = () =>
    update((g) => ({ ...g, values: [...g.puzzle.givens], notes: new Array(g.puzzle.n ** 2).fill(0) }))

  const hint = () => {
    if (!game) return
    const { puzzle: p, values } = game
    const need = (i: number) => !p.givens[i] && values[i] !== p.solution[i]
    let cell = selected !== null && need(selected) ? selected : -1
    if (cell < 0) {
      // ưu tiên ô đang sai, rồi tới ô trống ít ghi chú nhất
      const bad = values.map((v, i) => (v && need(i) ? i : -1)).filter((i) => i >= 0)
      const empty = values.map((v, i) => (!v && need(i) ? i : -1)).filter((i) => i >= 0)
      const pool = bad.length ? bad : empty
      if (!pool.length) return
      cell = pool[Math.floor(Math.random() * pool.length)]
    }
    const target = cell
    setSelected(target)
    update((g) => {
      const vals = [...g.values]
      const notes = [...g.notes]
      const v = g.puzzle.solution[target]
      vals[target] = v
      notes[target] = 0
      for (const q of peersOf(g.puzzle, target)) notes[q] &= ~(1 << v)
      return { ...g, values: vals, notes, hints: g.hints + 1 }
    })
  }

  const check = () => {
    if (!game) return
    const bad = new Set<number>()
    game.values.forEach((v, i) => v && !game.puzzle.givens[i] && v !== game.puzzle.solution[i] && bad.add(i))
    const empty = game.values.filter((v) => !v).length
    setFlash(bad)
    setMessage(
      bad.size
        ? { severity: 'warning', text: t('Có {count} ô điền sai (tô đỏ).', { count: bad.size }) }
        : { severity: 'info', text: t('Chưa có ô nào sai — còn {count} ô trống.', { count: empty }) },
    )
  }

  const reveal = () => {
    setConfirmReveal(false)
    if (!game) return
    setHistory([])
    setGame({ ...game, values: [...game.puzzle.solution], notes: game.notes.map(() => 0), done: true, revealed: true })
    setMessage({ severity: 'info', text: t('Đã hiện lời giải. Bấm "Ván mới" để chơi tiếp.') })
  }

  // bàn phím
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.closest('[role="dialog"], [role="listbox"]'))) return
      if (!game) return
      const n = game.puzzle.n
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code)
      const digit = m ? Number(m[1]) : /^\d$/.test(e.key) ? Number(e.key) : -1
      if (digit >= 1 && digit <= n) {
        e.preventDefault()
        input(digit, pencil !== e.shiftKey)
        return
      }
      if (digit === 0 || e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        erase()
        return
      }
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
      if (moves[e.key] && selected !== null) {
        e.preventDefault()
        const [dr, dc] = moves[e.key]
        const r = (Math.floor(selected / n) + dr + n) % n
        const c = ((selected % n) + dc + n) % n
        setSelected(r * n + c)
        return
      }
      if (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'n') {
        setPencil((x) => !x)
      } else if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game, selected, pencil, input, erase, undo])

  const changeSettings = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))
  const counts = useMemo(() => {
    const c = new Array<number>(10).fill(0)
    game?.values.forEach((v) => c[v]++)
    return c
  }, [game])
  const n = puzzle?.n ?? settings.n
  const bestTime = puzzle ? best[bestKey({ n: puzzle.n, level: puzzle.level, hideOps: puzzle.hideOps }, kind)] : undefined
  const levelLabel = (l: Level) => LEVELS.find((x) => x.id === l)?.label ?? l
  const sizeText = (k: number) => `${k}×${k}`

  return (
    <Stack spacing={3}>
      <ToolHeader title={title} description={description} />

      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          {sizes.length > 1 && (
            <TextField select size="small" label={t('Kích cỡ')} value={settings.n} onChange={(e) => changeSettings({ n: Number(e.target.value) })} sx={{ minWidth: 110 }}>
              {sizes.map((k) => (
                <MenuItem key={k} value={k}>
                  {sizeText(k)}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField select size="small" label={t('Độ khó')} value={settings.level} onChange={(e) => changeSettings({ level: e.target.value as Level })} sx={{ minWidth: 120 }}>
            {LEVELS.map((l) => (
              <MenuItem key={l.id} value={l.id}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>
          {hideOpsOption && (
            <FormControlLabel
              control={<Switch checked={settings.hideOps} onChange={(e) => changeSettings({ hideOps: e.target.checked })} />}
              label={t('Ẩn phép tính')}
            />
          )}
          <Button variant="contained" startIcon={<AddIcon />} onClick={startNew} disabled={busy}>
            {t('Ván mới')}
          </Button>
        </Stack>
        {busy && (
          <Box sx={{ mt: 1.5 }}>
            <LinearProgress />
            <Typography variant="caption" color="text.secondary">
              {t('Đang tạo câu đố có lời giải duy nhất…')}
            </Typography>
          </Box>
        )}
      </Paper>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(280px, 2fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 1, sm: 2 }, minWidth: 0 }}>
          <Stack direction="row" sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, mb: 1, px: 0.5, color: 'text.secondary', alignItems: 'baseline' }}>
            {puzzle && (
              <>
                <Typography sx={{ fontWeight: 700, color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
                  ⏱ <Clock get={watch.get} />
                </Typography>
                <Typography variant="body2">
                  {sizeText(puzzle.n)} · {levelLabel(puzzle.level)}
                  {puzzle.hideOps ? ` · ${t('ẩn phép tính')}` : ''}
                </Typography>
                {game!.hints > 0 && <Typography variant="body2">{t('Gợi ý đã dùng: {count}', { count: game!.hints })}</Typography>}
                {bestTime !== undefined && <Typography variant="body2">{t('Kỷ lục: {time}', { time: formatTime(bestTime) })}</Typography>}
              </>
            )}
          </Stack>
          {game ? (
            <Box sx={{ opacity: busy ? 0.4 : 1, transition: 'opacity 200ms' }}>
              <Board
                puzzle={game.puzzle}
                values={game.values}
                notes={game.notes}
                selected={game.done ? null : selected}
                conflicts={conflicts}
                wrong={wrong}
                onSelect={setSelected}
                label={title}
              />
            </Box>
          ) : (
            <Box sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
              {busy ? t('Đang tạo câu đố…') : t('Bấm "Ván mới" để bắt đầu.')}
            </Box>
          )}
          {message && (
            <Alert severity={message.severity} sx={{ mt: 1.5 }} role="status">
              {message.text}
            </Alert>
          )}
        </Paper>

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Section title={t('Điền số')}>
            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: `repeat(${n <= 5 ? n + 1 : Math.ceil((n + 1) / 2)}, minmax(0, 1fr))` }}>
              {Array.from({ length: n }, (_, k) => k + 1).map((v) => (
                <Button
                  key={v}
                  variant={pencil ? 'outlined' : 'contained'}
                  color={counts[v] >= n ? 'inherit' : 'primary'}
                  onClick={() => input(v, pencil)}
                  disabled={!game || game.done || busy}
                  sx={{ minWidth: 0, px: 0, fontSize: '1.375rem', fontWeight: 700, flexDirection: 'column', lineHeight: 1.1, minHeight: 52 }}
                  aria-label={pencil ? t('Ghi chú số {value}', { value: v }) : t('Điền số {value}', { value: v })}
                >
                  {v}
                  <Box component="span" sx={{ fontSize: '0.6875rem', fontWeight: 500, opacity: 0.8 }}>
                    {Math.max(0, n - counts[v])}
                  </Box>
                </Button>
              ))}
              <Button variant="outlined" color="inherit" onClick={erase} disabled={!game || game.done || busy} aria-label={t('Xoá ô')} sx={{ minWidth: 0, px: 0, minHeight: 52 }}>
                <BackspaceIcon />
              </Button>
            </Box>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5, alignItems: 'center' }}>
              <ToggleButton value="pencil" selected={pencil} onChange={() => setPencil((x) => !x)} size="small" color="primary" sx={{ px: 1.5, gap: 0.75 }}>
                <EditIcon fontSize="small" />
                {pencil ? t('Ghi chú: bật') : t('Ghi chú: tắt')}
              </ToggleButton>
              <Button size="small" variant="outlined" startIcon={<UndoIcon />} onClick={undo} disabled={!history.length || !game || game.done}>
                {t('Hoàn tác')}
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              {t('Bàn phím: số để điền, Shift + số hoặc phím P để ghi chú, mũi tên để di chuyển, Backspace để xoá, Ctrl+Z để hoàn tác.')}
            </Typography>
          </Section>

          <Section title={t('Trợ giúp')}>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button size="small" variant="outlined" startIcon={<LightbulbIcon />} onClick={hint} disabled={!game || game.done || busy}>
                {t('Gợi ý')}
              </Button>
              <Button size="small" variant="outlined" startIcon={<FactCheckIcon />} onClick={check} disabled={!game || game.done || busy}>
                {t('Kiểm tra')}
              </Button>
              <Button size="small" variant="outlined" startIcon={<ReplayIcon />} onClick={restart} disabled={!game || game.done || busy}>
                {t('Chơi lại từ đầu')}
              </Button>
              <Button size="small" variant="outlined" color="warning" startIcon={<VisibilityIcon />} onClick={() => setConfirmReveal(true)} disabled={!game || game.done || busy}>
                {t('Hiện lời giải')}
              </Button>
            </Stack>
            <FormControlLabel
              sx={{ mt: 1 }}
              control={<Switch checked={autoCheck} onChange={(e) => setAutoCheck(e.target.checked)} />}
              label={t('Tô đỏ ngay ô điền sai')}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {t('Vi phạm luật (trùng số, sai phép tính…) luôn được tô đỏ; công tắc này so thêm với đáp án.')}
            </Typography>
          </Section>

          {game && extra?.({ puzzle: game.puzzle, selected, values: game.values })}
        </Stack>
      </Box>

      <Accordion variant="outlined" disableGutters>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography sx={{ fontWeight: 700 }}>{t('Luật chơi & cách chơi')}</Typography>
        </AccordionSummary>
        <AccordionDetails>{rules}</AccordionDetails>
      </Accordion>

      <Dialog open={confirmReveal} onClose={() => setConfirmReveal(false)}>
        <DialogTitle>{t('Hiện lời giải?')}</DialogTitle>
        <DialogContent>
          <Typography>{t('Ván này sẽ kết thúc và không tính kỷ lục.')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirmReveal(false)}>
            {t('Huỷ')}
          </Button>
          <Button variant="contained" color="warning" onClick={reveal}>
            {t('Hiện lời giải')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

/** Khối luật chơi: danh sách gạch đầu dòng. */
export function RulesList({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 3, '& li': { mb: 0.75 } }}>
      {items.map((it, i) => (
        <Typography component="li" key={i}>
          {it}
        </Typography>
      ))}
    </Box>
  )
}
