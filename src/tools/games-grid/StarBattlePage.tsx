import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { celebrate } from '../random/celebrate.ts'
import { Clock, PuzzleActions, RulesSection } from './ui.tsx'
import { loadJson, saveJson, tint, useGenerator, useStopwatch } from './hooks.ts'
import { kingNeighbors, starUnits, type StarPuzzle } from './starbattle.ts'

const STORAGE_KEY = 'game-star-battle'
const CELL = 40

/** 0 trống, 1 chấm (chắc chắn không có sao), 2 sao */
type Mark = 0 | 1 | 2

interface Preset {
  id: string
  n: number
  k: number
  label: string
}

const PRESETS: Preset[] = [
  { id: '5-1', n: 5, k: 1, label: `5×5 · 1★ · ${t('Rất dễ')}` },
  { id: '6-1', n: 6, k: 1, label: `6×6 · 1★ · ${t('Dễ')}` },
  { id: '7-1', n: 7, k: 1, label: `7×7 · 1★ · ${t('Vừa')}` },
  { id: '8-1', n: 8, k: 1, label: `8×8 · 1★ · ${t('Khó')}` },
  { id: '10-2', n: 10, k: 2, label: `10×10 · 2★ · ${t('Rất khó')}` },
]

type Status = 'playing' | 'won' | 'revealed'

interface Saved {
  preset: string
  puzzle: StarPuzzle
  marks: Mark[]
  elapsed: number
  status: Status
  hints: number
}

const STAR_PATH = (() => {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 6.2 : 14
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
})()

function isSaved(x: Saved | null): x is Saved {
  return !!x && !!x.puzzle && Array.isArray(x.marks) && x.marks.length === x.puzzle.n * x.puzzle.n
}

export default function StarBattlePage() {
  const generate = useGenerator()
  const [saved] = useState(() => {
    const s = loadJson<Saved>(STORAGE_KEY)
    return isSaved(s) ? s : null
  })
  const [preset, setPreset] = useState(saved?.preset ?? '6-1')
  const [puzzle, setPuzzle] = useState<StarPuzzle | null>(saved?.puzzle ?? null)
  const [marks, setMarks] = useState<Mark[]>(saved?.marks ?? [])
  const [status, setStatus] = useState<Status>(saved?.status ?? 'playing')
  const [hints, setHints] = useState(saved?.hints ?? 0)
  const [history, setHistory] = useState<Mark[][]>([])
  const [busy, setBusy] = useState(!saved)
  const [showErrors, setShowErrors] = useState(true)
  const [message, setMessage] = useState<{ kind: 'info' | 'success' | 'warning'; text: string } | null>(null)
  const [flash, setFlash] = useState<Set<number>>(new Set())
  const [cursor, setCursor] = useState(0)
  const [focused, setFocused] = useState(false)
  const [elapsed, setElapsed] = useStopwatch(!!puzzle && status === 'playing' && !busy, saved?.elapsed ?? 0)
  const svgRef = useRef<SVGSVGElement>(null)
  const stroke = useRef<{ paint: Mark | null; last: number; before: Mark[] } | null>(null)

  const n = puzzle?.n ?? 0
  const k = puzzle?.k ?? 1

  const newGame = (id = preset) => {
    setBusy(true)
    setMessage(null)
    load(id)
  }

  /** Sinh đề trong worker; mọi cập nhật trạng thái nằm trong callback. */
  function load(id: string) {
    const p = PRESETS.find((x) => x.id === id) ?? PRESETS[1]
    void generate({ kind: 'star', n: p.n, k: p.k }).then((res) => {
      setBusy(false)
      if (res.kind !== 'star') {
        setMessage({ kind: 'warning', text: t('Không tạo được đề, hãy thử lại.') })
        return
      }
      setPuzzle(res.puzzle)
      setMarks(new Array<Mark>(p.n * p.n).fill(0))
      setStatus('playing')
      setHints(0)
      setHistory([])
      setFlash(new Set())
      setElapsed(0)
      setCursor(0)
    })
  }

  // Lần đầu vào trang chưa có ván nào → tạo ngay
  useEffect(() => {
    if (!saved) load(preset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Lưu ván (thời gian làm tròn theo giây để không ghi quá dày)
  const sec = Math.floor(elapsed / 1000)
  useEffect(() => {
    if (puzzle) saveJson(STORAGE_KEY, { preset, puzzle, marks, elapsed, status, hints } satisfies Saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, puzzle, marks, status, hints, sec])

  const solutionSet = useMemo(() => new Set(puzzle?.solution ?? []), [puzzle])
  const nb = useMemo(() => kingNeighbors(n), [n])
  const units = useMemo(() => (puzzle ? starUnits(n, puzzle.regions) : []), [puzzle, n])

  /** Ô sao vi phạm luật: chạm sao khác, hoặc hàng/cột/vùng quá k sao. Đơn vị đã kín mà thiếu sao cũng tô. */
  const conflicts = useMemo(() => {
    const bad = new Set<number>()
    if (!puzzle) return bad
    marks.forEach((m, i) => {
      if (m === 2 && nb[i].some((x) => marks[x] === 2)) bad.add(i)
    })
    for (const u of units) {
      const stars = u.filter((c) => marks[c] === 2)
      if (stars.length > k) stars.forEach((c) => bad.add(c))
      else if (stars.length < k && u.every((c) => marks[c] !== 0)) u.forEach((c) => bad.add(c))
    }
    return bad
  }, [marks, nb, units, k, puzzle])

  const commit = (next: Mark[], before: Mark[] = marks) => {
    setHistory((h) => [...h.slice(-199), before])
    setMarks(next)
    setFlash(new Set())
    setMessage(null)
    checkWin(next)
  }

  const checkWin = (next: Mark[]) => {
    if (!puzzle || status !== 'playing') return
    const stars = next.flatMap((m, i) => (m === 2 ? [i] : []))
    if (stars.length === puzzle.solution.length && stars.every((c) => solutionSet.has(c))) {
      setStatus('won')
      setMessage({ kind: 'success', text: t('Chính xác! Bạn đã giải xong.') })
      celebrate()
    }
  }

  const cellAt = (e: PointerEvent<SVGSVGElement>): number => {
    const rect = svgRef.current!.getBoundingClientRect()
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * n)
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * n)
    return r >= 0 && r < n && c >= 0 && c < n ? r * n + c : -1
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (status !== 'playing' || busy) return
    if (e.button !== 0 && e.button !== 2) return
    const i = cellAt(e)
    if (i < 0) return
    e.preventDefault()
    svgRef.current?.setPointerCapture(e.pointerId)
    setCursor(i)
    // Chuột phải: bật/tắt chấm. Bấm thường: trống → chấm → sao → trống.
    const cur = marks[i]
    const nextMark: Mark = e.button === 2 ? (cur === 1 ? 0 : 1) : (((cur + 1) % 3) as Mark)
    const next = [...marks]
    next[i] = nextMark
    stroke.current = { paint: nextMark === 2 ? null : nextMark, last: i, before: marks }
    setMarks(next)
    setFlash(new Set())
    setMessage(null)
    if (nextMark === 2) checkWin(next)
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const s = stroke.current
    if (!s || s.paint === null) return
    const i = cellAt(e)
    if (i < 0 || i === s.last) return
    s.last = i
    // Kéo qua các ô để tô / xoá chấm hàng loạt (không đè lên sao)
    setMarks((m) => {
      if (m[i] === 2 || m[i] === s.paint) return m
      const next = [...m]
      next[i] = s.paint!
      return next
    })
  }

  const onPointerUp = () => {
    const s = stroke.current
    if (!s) return
    stroke.current = null
    setHistory((h) => [...h.slice(-199), s.before])
  }

  const setCell = (i: number, m: Mark) => {
    if (marks[i] === m) return
    const next = [...marks]
    next[i] = m
    commit(next)
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!puzzle) return
    const r = Math.floor(cursor / n)
    const c = cursor % n
    const move = (dr: number, dc: number) => {
      e.preventDefault()
      setCursor(((r + dr + n) % n) * n + ((c + dc + n) % n))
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
    }
    if (status !== 'playing') return
    const key = e.key.toLowerCase()
    if (key === ' ' || key === 'enter') {
      e.preventDefault()
      setCell(cursor, ((marks[cursor] + 1) % 3) as Mark)
    } else if (key === 's' || key === '*') setCell(cursor, marks[cursor] === 2 ? 0 : 2)
    else if (key === 'x' || key === '.' || key === 'd') setCell(cursor, marks[cursor] === 1 ? 0 : 1)
    else if (key === 'backspace' || key === 'delete' || key === '0') setCell(cursor, 0)
  }

  const undo = () => {
    if (!history.length || status !== 'playing') return
    setMarks(history[history.length - 1])
    setHistory((h) => h.slice(0, -1))
    setFlash(new Set())
  }

  const restart = () => {
    if (!puzzle) return
    if (marks.some((m) => m)) setHistory((h) => [...h.slice(-199), marks])
    setMarks(new Array<Mark>(n * n).fill(0))
    setStatus('playing')
    setHints(0)
    setElapsed(0)
    setFlash(new Set())
    setMessage(null)
  }

  const wrongCells = () =>
    marks.flatMap((m, i) => ((m === 2 && !solutionSet.has(i)) || (m === 1 && solutionSet.has(i)) ? [i] : []))

  const hint = () => {
    if (!puzzle) return
    const wrong = wrongCells()
    const next = [...marks]
    let cell: number
    if (wrong.length) {
      cell = wrong[0]
      next[cell] = 0
      setMessage({
        kind: 'info',
        text: marks[cell] === 2 ? t('Ô được tô sáng không thể có sao — đã xoá.') : t('Ô được tô sáng thực ra có sao — đã xoá dấu chấm.'),
      })
    } else {
      cell = puzzle.solution.find((c) => marks[c] !== 2) ?? -1
      if (cell < 0) return
      next[cell] = 2
      setMessage({ kind: 'info', text: t('Đã đặt một ngôi sao đúng (ô được tô sáng).') })
    }
    setHistory((h) => [...h.slice(-199), marks])
    setMarks(next)
    setHints((x) => x + 1)
    setFlash(new Set([cell]))
    setCursor(cell)
    checkWin(next)
  }

  const check = () => {
    const wrong = wrongCells()
    setFlash(new Set(wrong))
    setMessage(
      wrong.length
        ? { kind: 'warning', text: t('Có {n} ô đánh dấu sai (đang tô sáng).', { n: wrong.length }) }
        : { kind: 'success', text: t('Chưa thấy sai sót nào — tiếp tục nhé!') },
    )
  }

  const reveal = () => {
    if (!puzzle) return
    setHistory([])
    setMarks(marks.map((_, i) => (solutionSet.has(i) ? 2 : 1)))
    setStatus('revealed')
    setFlash(new Set())
    setMessage({ kind: 'info', text: t('Đáp án đã hiện. Bấm "Ván mới" để chơi đề khác.') })
  }

  const starsPlaced = marks.filter((m) => m === 2).length

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Star Battle — đặt sao')}
        description={t(
          'Đặt sao sao cho mỗi hàng, mỗi cột và mỗi vùng màu có đúng số sao yêu cầu, hai ngôi sao không được chạm nhau kể cả chéo. Đề luôn có đúng một lời giải.',
        )}
        note={t('Chơi ngay trên trình duyệt, ván đang chơi được lưu trên máy bạn.')}
      />

      <Section
        title={t('Bàn chơi')}
        action={
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <TextField
              select
              size="small"
              label={t('Cỡ & độ khó')}
              value={preset}
              onChange={(e) => {
                setPreset(e.target.value)
                newGame(e.target.value)
              }}
              sx={{ minWidth: 200 }}
            >
              {PRESETS.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.label}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => newGame()} disabled={busy}>
              {t('Ván mới')}
            </Button>
          </Stack>
        }
      >
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Clock ms={elapsed} />
            {puzzle && (
              <Typography color="text.secondary">
                {t('Sao: {placed}/{total}', { placed: starsPlaced, total: n * k })} · {t('Mỗi hàng, cột, vùng: {k} sao', { k })}
              </Typography>
            )}
            {hints > 0 && <Typography color="text.secondary">{t('Đã dùng {n} gợi ý', { n: hints })}</Typography>}
          </Stack>

          <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
            {puzzle ? (
              <Box
                component="svg"
                ref={svgRef}
                viewBox={`-2 -2 ${n * CELL + 4} ${n * CELL + 4}`}
                tabIndex={0}
                role="grid"
                aria-label={t('Bàn chơi Star Battle')}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={onKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                sx={(theme) => {
                  const v = theme.vars ?? theme
                  return {
                    width: '100%',
                    maxWidth: n * 56,
                    touchAction: 'none',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    cursor: status === 'playing' ? 'pointer' : 'default',
                    opacity: busy ? 0.4 : 1,
                    outline: 'none',
                    '& .grid': { stroke: v.palette.divider, strokeWidth: 1 },
                    '& .wall': { stroke: v.palette.text.primary, strokeWidth: 3, strokeLinecap: 'round' },
                    '& .star': { fill: v.palette.secondary.main },
                    '& .star.bad': { fill: v.palette.error.main },
                    '& .dot': { fill: v.palette.text.secondary },
                    '& .bad-bg': { fill: v.palette.error.main, opacity: 0.18 },
                    '& .flash': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 4 },
                    '& .cursor': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 2.5, strokeDasharray: '5 3' },
                  }
                }}
              >
                {puzzle.regions.map((g, i) => (
                  <rect key={`bg${i}`} x={(i % n) * CELL} y={Math.floor(i / n) * CELL} width={CELL} height={CELL} fill={tint(g)} />
                ))}
                {showErrors &&
                  [...conflicts].map((i) => (
                    <rect key={`e${i}`} className="bad-bg" x={(i % n) * CELL} y={Math.floor(i / n) * CELL} width={CELL} height={CELL} />
                  ))}
                {Array.from({ length: n + 1 }, (_, i) => (
                  <g key={`l${i}`}>
                    <line className="grid" x1={i * CELL} y1={0} x2={i * CELL} y2={n * CELL} />
                    <line className="grid" x1={0} y1={i * CELL} x2={n * CELL} y2={i * CELL} />
                  </g>
                ))}
                {puzzle.regions.map((g, i) => {
                  const r = Math.floor(i / n)
                  const c = i % n
                  return (
                    <g key={`w${i}`}>
                      {c < n - 1 && puzzle.regions[i + 1] !== g && (
                        <line className="wall" x1={(c + 1) * CELL} y1={r * CELL} x2={(c + 1) * CELL} y2={(r + 1) * CELL} />
                      )}
                      {r < n - 1 && puzzle.regions[i + n] !== g && (
                        <line className="wall" x1={c * CELL} y1={(r + 1) * CELL} x2={(c + 1) * CELL} y2={(r + 1) * CELL} />
                      )}
                    </g>
                  )
                })}
                <rect className="wall" x={0} y={0} width={n * CELL} height={n * CELL} fill="none" />
                {marks.map((m, i) => {
                  const x = (i % n) * CELL + CELL / 2
                  const y = Math.floor(i / n) * CELL + CELL / 2
                  if (m === 2)
                    return (
                      <polygon
                        key={`m${i}`}
                        className={showErrors && conflicts.has(i) ? 'star bad' : 'star'}
                        points={STAR_PATH}
                        transform={`translate(${x} ${y})`}
                      />
                    )
                  if (m === 1) return <circle key={`m${i}`} className="dot" cx={x} cy={y} r={3.5} />
                  return null
                })}
                {[...flash].map((i) => (
                  <rect key={`f${i}`} className="flash" x={(i % n) * CELL + 3} y={Math.floor(i / n) * CELL + 3} width={CELL - 6} height={CELL - 6} rx={6} />
                ))}
                {focused && (
                  <rect className="cursor" x={(cursor % n) * CELL + 2} y={Math.floor(cursor / n) * CELL + 2} width={CELL - 4} height={CELL - 4} rx={5} />
                )}
              </Box>
            ) : (
              <Box sx={{ height: 240 }} />
            )}
            {busy && (
              <Stack spacing={1} sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
                <CircularProgress />
                <Typography>{t('Đang tạo đề có lời giải duy nhất…')}</Typography>
              </Stack>
            )}
          </Box>

          {message && <Alert severity={message.kind}>{message.text}</Alert>}

          <PuzzleActions
            canUndo={history.length > 0}
            onUndo={undo}
            onRestart={restart}
            onHint={hint}
            onCheck={check}
            onReveal={reveal}
            showErrors={showErrors}
            onShowErrors={setShowErrors}
            done={status !== 'playing' || busy || !puzzle}
          />
          <Typography variant="body2" color="text.secondary">
            {t(
              'Bấm một ô để đổi: trống → chấm → sao. Chuột phải (hoặc kéo sau khi đặt chấm) để chấm nhanh nhiều ô. Bàn phím: phím mũi tên, Space đổi ô, S đặt sao, X đặt chấm, Ctrl+Z hoàn tác.',
            )}
          </Typography>
        </Stack>
      </Section>

      <RulesSection>
        <Typography>
          {t('Lưới vuông được chia thành các vùng màu, số vùng bằng số hàng. Bạn cần đặt sao sao cho:')}
        </Typography>
        <ul>
          <li>{t('Mỗi hàng, mỗi cột và mỗi vùng có đúng 1 sao (bản 10×10: đúng 2 sao).')}</li>
          <li>{t('Hai ngôi sao không được nằm ở hai ô kề nhau — kể cả kề chéo.')}</li>
        </ul>
        <Typography>
          {t(
            'Dấu chấm là ghi chú "ô này chắc chắn không có sao" — dùng để loại trừ dần. Mẹo: một vùng nằm gọn trong một hàng thì các ô khác của hàng đó không thể có sao; quanh mỗi ngôi sao, 8 ô xung quanh luôn trống.',
          )}
        </Typography>
        <Typography>
          {t(
            'Bật "Tô đỏ lỗi" để thấy ngay sao chạm nhau hoặc hàng/cột/vùng thừa sao. "Kiểm tra" so với đáp án, "Gợi ý" sửa một ô sai hoặc đặt giúp một ngôi sao.',
          )}
        </Typography>
      </RulesSection>
    </Stack>
  )
}
