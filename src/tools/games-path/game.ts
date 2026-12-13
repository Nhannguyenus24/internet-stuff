import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useColorScheme } from '@mui/material/styles'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import { randomSeed } from './rng.ts'
import type { GenKind, GenRequest, GenResponse, Level } from './gen.worker.ts'

export type { Level }

export const LEVELS: Level[] = ['easy', 'medium', 'hard']

export const levelLabel = (l: Level) => (l === 'easy' ? t('Dễ') : l === 'medium' ? t('Vừa') : t('Khó'))

export function useDark(): boolean {
  const { mode, systemMode } = useColorScheme()
  return (mode === 'system' ? systemMode : mode) === 'dark'
}

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (x: number) => String(x).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

/** Đồng hồ bấm giờ: chỉ chạy khi `running` và trang đang hiện (chuyển tab thì tạm dừng). */
function useStopwatch(initial: number, running: boolean) {
  const base = useRef(initial)
  const since = useRef<number | null>(null)
  const [, setTick] = useState(0)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)

  useEffect(() => {
    const onVis = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (!running || !visible) return
    since.current = performance.now()
    const id = window.setInterval(() => setTick((x) => x + 1), 1000)
    return () => {
      window.clearInterval(id)
      if (since.current !== null) base.current += performance.now() - since.current
      since.current = null
    }
  }, [running, visible])

  const get = useCallback(() => base.current + (since.current !== null ? performance.now() - since.current : 0), [])
  const reset = useCallback((v = 0) => {
    base.current = v
    if (since.current !== null) since.current = performance.now()
    setTick((x) => x + 1)
  }, [])
  return { get, reset }
}

/** Tạo đề trong Web Worker (bảng lớn mất vài giây, giao diện vẫn mượt). */
function useGenerator() {
  const workerRef = useRef<Worker | null>(null)
  const seq = useRef(0)
  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )
  return useCallback((kind: GenKind, size: number, level: Level) => {
    // chỉ một yêu cầu một lúc: yêu cầu mới thì bỏ worker cũ đang chạy dở
    workerRef.current?.terminate()
    const w = new Worker(new URL('./gen.worker.ts', import.meta.url), { type: 'module' })
    workerRef.current = w
    const id = ++seq.current
    return new Promise<unknown>((resolve, reject) => {
      w.onmessage = (ev: MessageEvent<GenResponse>) => {
        if (ev.data.id !== id) return
        w.terminate()
        if (workerRef.current === w) workerRef.current = null
        if ('error' in ev.data) reject(new Error(ev.data.error))
        else resolve(ev.data.puzzle)
      }
      w.onerror = (e) => reject(new Error(e.message))
      w.postMessage({ id, kind, size, level, seed: randomSeed() } satisfies GenRequest)
    })
  }, [])
}

interface Saved<P, S> {
  v: 1
  size: number
  level: Level
  puzzle: P
  state: S
  history: S[]
  elapsed: number
  revealed: boolean
  hints: number
  showErrors: boolean
}

const MAX_HISTORY = 300

function load<P, S>(key: string, sizes: number[]): Saved<P, S> | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null') as Saved<P, S> | null
    if (!v || v.v !== 1 || !v.puzzle || !v.state || !sizes.includes(v.size) || !LEVELS.includes(v.level)) return null
    return { ...v, history: Array.isArray(v.history) ? v.history : [] }
  } catch {
    return null
  }
}

export interface CheckMessage {
  severity: 'success' | 'info' | 'warning'
  text: string
}

interface Options<P, S> {
  storageKey: string
  kind: GenKind
  sizes: number[]
  defaultSize: number
  initState: (p: P) => S
  isSolved: (p: P, s: S) => boolean
}

/**
 * Phần chung của mọi trò giải đố: đề hiện tại, trạng thái người chơi, hoàn tác, đồng hồ, lưu vào localStorage,
 * tạo đề mới (Web Worker), phát hiện thắng.
 */
export function usePuzzleGame<P, S>({ storageKey, kind, sizes, defaultSize, initState, isSolved }: Options<P, S>) {
  const [saved] = useState(() => load<P, S>(storageKey, sizes))
  const [size, setSize] = useState(saved?.size ?? defaultSize)
  const [level, setLevel] = useState<Level>(saved?.level ?? 'easy')
  const [puzzle, setPuzzle] = useState<P | null>(saved?.puzzle ?? null)
  const [state, setState] = useState<S | null>(saved?.state ?? null)
  const [history, setHistory] = useState<S[]>(saved?.history ?? [])
  const [revealed, setRevealed] = useState(saved?.revealed ?? false)
  const [hints, setHints] = useState(saved?.hints ?? 0)
  const [showErrors, setShowErrors] = useState(saved?.showErrors ?? false)
  const [generating, setGenerating] = useState(!saved)
  const [error, setError] = useState('')
  const [message, setMessage] = useState<CheckMessage | null>(null)
  const won = useMemo(() => !!puzzle && !!state && isSolved(puzzle, state), [puzzle, state, isSolved])
  const solved = won || revealed
  const timer = useStopwatch(saved?.elapsed ?? 0, !!puzzle && !solved && !generating)
  const generate = useGenerator()
  const stateRef = useRef(state)
  useLayoutEffect(() => {
    stateRef.current = state
  })

  /** Chạy bộ tạo đề; chỉ đổi state khi có kết quả (gọi được từ effect). */
  const run = useCallback(
    (s: number, l: Level) => {
      generate(kind, s, l).then(
        (p) => {
          const pz = p as P
          setPuzzle(pz)
          setState(initState(pz))
          setHistory([])
          setRevealed(false)
          setHints(0)
          timer.reset(0)
          setGenerating(false)
        },
        (e: Error) => {
          setError(e.message)
          setGenerating(false)
        },
      )
    },
    [generate, initState, kind, timer],
  )

  const newGame = useCallback(
    (s: number, l: Level) => {
      setSize(s)
      setLevel(l)
      setGenerating(true)
      setError('')
      setMessage(null)
      run(s, l)
    },
    [run],
  )

  // lần đầu mở trang chưa có ván lưu
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!saved) run(defaultSize, 'easy')
  }, [saved, run, defaultSize])

  // lưu ván
  const persist = useCallback(() => {
    if (!puzzle || !state) return
    const data: Saved<P, S> = {
      v: 1,
      size,
      level,
      puzzle,
      state,
      history: history.slice(-MAX_HISTORY),
      elapsed: timer.get(),
      revealed,
      hints,
      showErrors,
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      // localStorage bị chặn hoặc đầy — chơi tiếp bình thường, chỉ không lưu
    }
  }, [puzzle, state, size, level, history, timer, revealed, hints, showErrors, storageKey])
  useEffect(() => {
    persist()
    window.addEventListener('pagehide', persist)
    document.addEventListener('visibilitychange', persist)
    return () => {
      window.removeEventListener('pagehide', persist)
      document.removeEventListener('visibilitychange', persist)
    }
  }, [persist])

  // pháo giấy khi vừa giải xong (không bắn lại khi mở ván đã xong, hay khi xem lời giải)
  const celebrated = useRef<boolean | null>(null)
  useEffect(() => {
    if (celebrated.current === null) celebrated.current = won
    if (won && !revealed && !celebrated.current) celebrate({ intensity: 0.6 })
    celebrated.current = won
  }, [won, revealed])

  /** Đổi trạng thái; `record` = lưu bước cũ để hoàn tác. Không nhận thay đổi khi ván đã xong. */
  const update = useCallback(
    (next: S, record = true) => {
      if (solved) return
      const prev = stateRef.current
      if (record && prev) setHistory((h) => [...h.slice(-MAX_HISTORY + 1), prev])
      stateRef.current = next
      setState(next)
      setMessage(null)
    },
    [solved],
  )

  /** Kết thúc một nét kéo: ghi `before` vào lịch sử nếu nét đó có thay đổi gì. */
  const commit = useCallback((before: S) => {
    if (JSON.stringify(before) !== JSON.stringify(stateRef.current)) setHistory((h) => [...h.slice(-MAX_HISTORY + 1), before])
  }, [])

  const undo = useCallback(() => {
    if (solved || !history.length) return
    setState(history[history.length - 1])
    setHistory((h) => h.slice(0, -1))
    setMessage(null)
  }, [history, solved])

  const restart = useCallback(() => {
    if (!puzzle) return
    setState(initState(puzzle))
    setHistory([])
    setRevealed(false)
    setHints(0)
    setMessage(null)
    timer.reset(0)
  }, [puzzle, initState, timer])

  const reveal = useCallback((sol: S) => {
    setState(sol)
    setRevealed(true)
    setMessage(null)
  }, [])

  const hint = useCallback(
    (next: S | null, text?: string) => {
      if (solved) return
      if (!next) {
        setMessage({ severity: 'info', text: text ?? t('Không còn gợi ý nào.') })
        return
      }
      update(next)
      setHints((x) => x + 1)
      if (text) setMessage({ severity: 'info', text })
    },
    [solved, update],
  )

  return {
    size,
    level,
    puzzle,
    state,
    solved,
    revealed,
    hints,
    showErrors,
    setShowErrors,
    generating,
    error,
    message,
    setMessage,
    canUndo: history.length > 0 && !solved,
    elapsed: timer.get,
    newGame,
    update,
    commit,
    undo,
    restart,
    reveal,
    hint,
  }
}

export type PuzzleGame<P, S> = ReturnType<typeof usePuzzleGame<P, S>>
