import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useColorScheme } from '@mui/material/styles'
import type { AiRequest, AiResponse } from './ai.worker.ts'
import type { Level } from './search.ts'
import { celebrate } from '../random/celebrate.ts'

export type Mode = 'ai' | 'pvp'

export interface Settings {
  mode: Mode
  level: Level
  /** Bên người chơi cầm khi đấu với máy: 0 = bên đi trước, 1 = bên đi sau */
  human: 0 | 1
}

const DEFAULT_SETTINGS: Settings = { mode: 'ai', level: 'medium', human: 0 }

export interface GameSpec<C, S> {
  storageKey: string
  game: AiRequest['game']
  defaultCfg: C
  sanitize: (c: Partial<C> | undefined) => C
  init: (c: C) => S
  /** Trả về đúng đối tượng cũ nếu nước đi không hợp lệ */
  apply: (s: S, move: number) => S
  /** Bên đến lượt: 0 (bên đi trước) hoặc 1; -1 khi ván đã hết */
  side: (s: S) => number
}

interface Saved<C> {
  cfg: C
  next: C
  settings: Settings
  moves: number[]
}

function load<C>(spec: GameSpec<C, unknown>): Saved<C> {
  try {
    const raw = localStorage.getItem(spec.storageKey)
    if (raw) {
      const v = JSON.parse(raw) as Partial<Saved<C>>
      const s = v.settings
      return {
        cfg: spec.sanitize(v.cfg),
        next: spec.sanitize(v.next ?? v.cfg),
        settings: {
          mode: s?.mode === 'pvp' ? 'pvp' : 'ai',
          level: s?.level === 'easy' || s?.level === 'hard' ? s.level : 'medium',
          human: s?.human === 1 ? 1 : 0,
        },
        moves: Array.isArray(v.moves) ? v.moves.filter((m) => Number.isInteger(m)) : [],
      }
    }
  } catch {
    // dữ liệu hỏng hoặc localStorage bị chặn: bắt đầu ván mới
  }
  return { cfg: spec.defaultCfg, next: spec.defaultCfg, settings: DEFAULT_SETTINGS, moves: [] }
}

function sameCfg(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Thời gian tối thiểu máy "suy nghĩ" để người chơi kịp thấy nước vừa đi. */
const MIN_THINK_MS = 450

/**
 * Quản lý một ván cờ hai người: danh sách nước đi (lưu localStorage), đi lại, ván mới,
 * và gọi AI trong Web Worker khi đến lượt máy.
 */
export function useGame<C, S>(spec: GameSpec<C, S>, opts: { paused?: boolean; onMove?: (prev: S, move: number, next: S) => void } = {}) {
  const [saved, setSaved] = useState<Saved<C>>(() => load(spec as GameSpec<C, unknown>))
  const { cfg, next, settings, moves } = saved

  const states = useMemo(() => {
    const list: S[] = [spec.init(cfg)]
    for (const m of moves) {
      const prev = list[list.length - 1]
      const s = spec.apply(prev, m)
      if (s === prev) break
      list.push(s)
    }
    return list
  }, [cfg, moves, spec])
  const state = states[states.length - 1]
  const validMoves = states.length - 1 === moves.length ? moves : moves.slice(0, states.length - 1)
  const side = spec.side(state)
  const over = side < 0
  const aiTurn = settings.mode === 'ai' && !over && side !== settings.human

  useEffect(() => {
    try {
      localStorage.setItem(spec.storageKey, JSON.stringify({ ...saved, moves: validMoves }))
    } catch {
      // bỏ qua
    }
  }, [saved, validMoves, spec.storageKey])

  const onMoveRef = useRef(opts.onMove)
  useEffect(() => {
    onMoveRef.current = opts.onMove
  })

  const play = useCallback(
    (move: number) => {
      const s = spec.apply(state, move)
      if (s === state) return false
      onMoveRef.current?.(state, move, s)
      setSaved((v) => ({ ...v, moves: [...validMoves, move] }))
      return true
    },
    [state, validMoves, spec],
  )

  // ---- AI trong worker
  const workerRef = useRef<Worker | null>(null)
  const busyRef = useRef(false)
  // Lỗi gắn với đúng thế cờ gây lỗi; sang thế khác là tự hết.
  const [aiError, setAiError] = useState<{ state: S; message: string } | null>(null)
  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )
  const playRef = useRef(play)
  useEffect(() => {
    playRef.current = play
  })

  const paused = !!opts.paused
  useEffect(() => {
    if (!aiTurn || paused) return
    let alive = true
    const worker = (workerRef.current ??= new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' }))
    const id = Date.now() + Math.random()
    const started = performance.now()
    busyRef.current = true
    const onMessage = (ev: MessageEvent<AiResponse>) => {
      if (ev.data.id !== id) return
      busyRef.current = false
      if (!alive) return
      const res = ev.data
      const wait = Math.max(0, MIN_THINK_MS - (performance.now() - started))
      setTimeout(() => {
        if (!alive) return
        if ('error' in res) setAiError({ state, message: res.error })
        else if (res.move >= 0) playRef.current(res.move)
      }, wait)
    }
    worker.addEventListener('message', onMessage)
    worker.postMessage({ id, game: spec.game, state, level: settings.level } as AiRequest)
    return () => {
      alive = false
      worker.removeEventListener('message', onMessage)
      // Máy đang tính dở (người chơi bấm đi lại / ván mới): bỏ worker để không phải chờ.
      if (busyRef.current) {
        worker.terminate()
        workerRef.current = null
        busyRef.current = false
      }
    }
  }, [aiTurn, paused, state, settings.level, spec.game])

  // ---- điều khiển
  const humanMoveIndexes = validMoves.map((_, i) => i).filter((i) => settings.mode === 'pvp' || spec.side(states[i]) === settings.human)
  const canUndo = humanMoveIndexes.length > 0
  const undo = () => {
    if (!canUndo) return
    // Đấu với máy: quay về trước nước gần nhất của người chơi (bỏ luôn các nước máy đã đi sau đó).
    const cut = humanMoveIndexes[humanMoveIndexes.length - 1]
    setSaved((v) => ({ ...v, moves: validMoves.slice(0, cut) }))
  }
  const newGame = () => setSaved((v) => ({ ...v, cfg: v.next, moves: [] }))
  const restart = () => setSaved((v) => ({ ...v, moves: [] }))
  const setNext = (c: C) =>
    // Chưa đi nước nào (hoặc ván đã xong) thì áp dụng luôn, không bắt bấm "Ván mới".
    setSaved((v) => (validMoves.length === 0 || over ? { ...v, cfg: c, next: c, moves: [] } : { ...v, next: c }))
  const setSettings = (s: Partial<Settings>) => setSaved((v) => ({ ...v, settings: { ...v.settings, ...s } }))

  return {
    cfg,
    next,
    pending: !sameCfg(cfg, next),
    settings,
    setSettings,
    setNext,
    states,
    state,
    moves: validMoves,
    side,
    over,
    aiTurn,
    humanTurn: !over && !aiTurn,
    thinking: aiTurn && !paused && aiError?.state !== state,
    aiError: aiError?.state === state ? aiError.message : '',
    play,
    undo,
    canUndo,
    newGame,
    restart,
  }
}

export type GameApi<C, S> = ReturnType<typeof useGame<C, S>>

export function useDark() {
  const { mode, systemMode } = useColorScheme()
  return (mode === 'system' ? systemMode : mode) === 'dark'
}

/**
 * Con trỏ bàn phím trên lưới ô: phím mũi tên di chuyển, Enter / Space để đi, Home/End về đầu/cuối hàng.
 * Con trỏ chỉ hiện khi bàn cờ đang được focus bằng bàn phím.
 */
export function useGridCursor(rows: number, cols: number, onActivate: (i: number) => void, start?: number) {
  const [cursor, setCursor] = useState(start ?? Math.floor(rows / 2) * cols + Math.floor(cols / 2))
  const [visible, setVisible] = useState(false)
  const cur = Math.min(cursor, rows * cols - 1)
  const onKeyDown = (e: KeyboardEvent) => {
    const r = Math.floor(cur / cols)
    const c = cur % cols
    let nr = r
    let nc = c
    switch (e.key) {
      case 'ArrowUp':
        nr = Math.max(0, r - 1)
        break
      case 'ArrowDown':
        nr = Math.min(rows - 1, r + 1)
        break
      case 'ArrowLeft':
        nc = Math.max(0, c - 1)
        break
      case 'ArrowRight':
        nc = Math.min(cols - 1, c + 1)
        break
      case 'Home':
        nc = 0
        break
      case 'End':
        nc = cols - 1
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        setVisible(true)
        onActivate(cur)
        return
      default:
        return
    }
    e.preventDefault()
    setVisible(true)
    setCursor(nr * cols + nc)
  }
  return {
    cursor: visible ? cur : -1,
    setCursor,
    bind: {
      tabIndex: 0,
      onKeyDown,
      onBlur: () => setVisible(false),
      onPointerDown: () => setVisible(false),
    },
  }
}

/** Một công tắc bật/tắt nhớ trong localStorage. */
export function useStoredFlag(key: string, initial: boolean): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : raw === '1'
    } catch {
      return initial
    }
  })
  const set = (x: boolean) => {
    setV(x)
    try {
      localStorage.setItem(key, x ? '1' : '0')
    } catch {
      // bỏ qua
    }
  }
  return [v, set]
}

/** Bắn pháo giấy khi ván vừa kết thúc mà người chơi thắng (không bắn khi mở lại một ván đã xong từ trước). */
export function useWinCelebration(over: boolean, celebrateIt: boolean) {
  const prev = useRef(over)
  useEffect(() => {
    if (over && !prev.current && celebrateIt) celebrate({ intensity: 0.8 })
    prev.current = over
  }, [over, celebrateIt])
}
