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
import { rectContains, rectKey, type Rect, type ShikakuPuzzle } from './shikaku.ts'

const STORAGE_KEY = 'game-shikaku'
const CELL = 40
const SIZES = [5, 7, 10, 12, 15]
type Level = 'easy' | 'hard'

/** Diện tích hình lớn nhất theo cỡ lưới và độ khó. */
const maxArea = (size: number, level: Level) =>
  level === 'easy' ? (size <= 5 ? 6 : size <= 7 ? 8 : 10) : size <= 5 ? 8 : size <= 7 ? 12 : size <= 10 ? 16 : 20

type Status = 'playing' | 'won' | 'revealed'

interface Saved {
  size: number
  level: Level
  puzzle: ShikakuPuzzle
  rects: Rect[]
  elapsed: number
  status: Status
  hints: number
}

const overlaps = (a: Rect, b: Rect) => a.r < b.r + b.h && b.r < a.r + a.h && a.c < b.c + b.w && b.c < a.c + a.w

function span(a: number, b: number, w: number): Rect {
  const r1 = Math.floor(a / w)
  const c1 = a % w
  const r2 = Math.floor(b / w)
  const c2 = b % w
  return { r: Math.min(r1, r2), c: Math.min(c1, c2), h: Math.abs(r1 - r2) + 1, w: Math.abs(c1 - c2) + 1 }
}

export default function ShikakuPage() {
  const generate = useGenerator()
  const [saved] = useState(() => {
    const s = loadJson<Saved>(STORAGE_KEY)
    return s && s.puzzle && Array.isArray(s.rects) ? s : null
  })
  const [size, setSize] = useState(saved?.size ?? 7)
  const [level, setLevel] = useState<Level>(saved?.level ?? 'easy')
  const [puzzle, setPuzzle] = useState<ShikakuPuzzle | null>(saved?.puzzle ?? null)
  const [rects, setRects] = useState<Rect[]>(saved?.rects ?? [])
  const [status, setStatus] = useState<Status>(saved?.status ?? 'playing')
  const [hints, setHints] = useState(saved?.hints ?? 0)
  const [history, setHistory] = useState<Rect[][]>([])
  const [busy, setBusy] = useState(!saved)
  const [showErrors, setShowErrors] = useState(true)
  const [message, setMessage] = useState<{ kind: 'info' | 'success' | 'warning'; text: string } | null>(null)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const [cursor, setCursor] = useState(0)
  const [anchor, setAnchor] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  const [elapsed, setElapsed] = useStopwatch(!!puzzle && status === 'playing' && !busy, saved?.elapsed ?? 0)
  const svgRef = useRef<SVGSVGElement>(null)

  const W = puzzle?.w ?? 0
  const H = puzzle?.h ?? 0

  const newGame = (s = size, l = level) => {
    setBusy(true)
    setMessage(null)
    load(s, l)
  }

  /** Sinh đề trong worker; mọi cập nhật trạng thái nằm trong callback. */
  function load(s: number, l: Level) {
    void generate({ kind: 'shikaku', w: s, h: s, maxArea: maxArea(s, l) }).then((res) => {
      setBusy(false)
      if (res.kind !== 'shikaku') {
        setMessage({ kind: 'warning', text: t('Không tạo được đề, hãy thử lại.') })
        return
      }
      setPuzzle(res.puzzle)
      setRects([])
      setStatus('playing')
      setHints(0)
      setHistory([])
      setFlash(new Set())
      setElapsed(0)
      setCursor(0)
      setAnchor(null)
    })
  }

  useEffect(() => {
    if (!saved) load(size, level)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const sec = Math.floor(elapsed / 1000)
  useEffect(() => {
    if (puzzle) saveJson(STORAGE_KEY, { size, level, puzzle, rects, elapsed, status, hints } satisfies Saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, level, puzzle, rects, status, hints, sec])

  const solutionKeys = useMemo(() => new Set(puzzle?.solution.map(rectKey) ?? []), [puzzle])

  /** Hình hợp lệ: chứa đúng một số và số đó bằng diện tích. */
  const valid = (q: Rect) => {
    if (!puzzle) return false
    const inside = puzzle.clues.filter((cl) => rectContains(q, Math.floor(cl.cell / W), cl.cell % W))
    return inside.length === 1 && inside[0].value === q.h * q.w
  }

  const covered = useMemo(() => rects.reduce((s, q) => s + q.h * q.w, 0), [rects])

  const apply = (next: Rect[]) => {
    setHistory((h) => [...h.slice(-199), rects])
    setRects(next)
    setFlash(new Set())
    setMessage(null)
    if (puzzle && status === 'playing') {
      const area = next.reduce((s, q) => s + q.h * q.w, 0)
      if (area === W * H && next.every(valid)) {
        setStatus('won')
        setMessage({ kind: 'success', text: t('Chính xác! Bạn đã giải xong.') })
        celebrate()
      }
    }
  }

  /** Vẽ hình mới: hình cũ đè lên bị bỏ. Chạm một ô thuộc hình có sẵn (không kéo) thì xoá hình đó. */
  const place = (from: number, to: number) => {
    if (from === to) {
      const r = Math.floor(from / W)
      const c = from % W
      const hit = rects.find((q) => rectContains(q, r, c))
      if (hit) {
        apply(rects.filter((q) => q !== hit))
        return
      }
    }
    const q = span(from, to, W)
    apply([...rects.filter((x) => !overlaps(x, q)), q])
  }

  const cellAt = (e: PointerEvent<SVGSVGElement>): number => {
    const box = svgRef.current!.getBoundingClientRect()
    const c = Math.min(W - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * W)))
    const r = Math.min(H - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * H)))
    return r * W + c
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (status !== 'playing' || busy || e.button !== 0) return
    e.preventDefault()
    svgRef.current?.setPointerCapture(e.pointerId)
    const i = cellAt(e)
    setCursor(i)
    setAnchor(null)
    setDrag({ from: i, to: i })
  }
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return
    const i = cellAt(e)
    if (i !== drag.to) setDrag({ ...drag, to: i })
  }
  const onPointerUp = () => {
    if (!drag) return
    place(drag.from, drag.to)
    setDrag(null)
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!puzzle) return
    const r = Math.floor(cursor / W)
    const c = cursor % W
    const move = (dr: number, dc: number) => {
      e.preventDefault()
      setCursor(Math.min(H - 1, Math.max(0, r + dr)) * W + Math.min(W - 1, Math.max(0, c + dc)))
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
      case 'Escape':
        setAnchor(null)
        return
    }
    if (status !== 'playing') return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (anchor === null) setAnchor(cursor)
      else {
        place(anchor, cursor)
        setAnchor(null)
      }
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      const hit = rects.find((q) => rectContains(q, r, c))
      if (hit) apply(rects.filter((q) => q !== hit))
    }
  }

  const undo = () => {
    if (!history.length || status !== 'playing') return
    setRects(history[history.length - 1])
    setHistory((h) => h.slice(0, -1))
    setFlash(new Set())
  }

  const restart = () => {
    if (!puzzle) return
    if (rects.length) setHistory((h) => [...h.slice(-199), rects])
    setRects([])
    setStatus('playing')
    setHints(0)
    setElapsed(0)
    setFlash(new Set())
    setMessage(null)
  }

  const hint = () => {
    if (!puzzle) return
    const wrong = rects.filter((q) => !solutionKeys.has(rectKey(q)))
    // Ưu tiên chỉ ra một hình sai; nếu không có thì vẽ giúp một hình đúng (ưu tiên hình ở ô số có ít cách đặt)
    if (wrong.length) {
      const q = wrong[0]
      apply(rects.filter((x) => x !== q))
      setMessage({ kind: 'info', text: t('Đã xoá một hình đặt sai.') })
      setHints((x) => x + 1)
      return
    }
    const have = new Set(rects.map(rectKey))
    const missing = puzzle.solution.filter((q) => !have.has(rectKey(q)))
    if (!missing.length) return
    const q = missing.reduce((a, b) => (a.h * a.w <= b.h * b.w ? a : b))
    const next = [...rects.filter((x) => !overlaps(x, q)), q]
    apply(next)
    setFlash(new Set([rectKey(q)]))
    setMessage({ kind: 'info', text: t('Đã vẽ giúp một hình đúng (viền sáng).') })
    setHints((x) => x + 1)
  }

  const check = () => {
    const wrong = rects.filter((q) => !solutionKeys.has(rectKey(q)))
    setFlash(new Set(wrong.map(rectKey)))
    setMessage(
      wrong.length
        ? { kind: 'warning', text: t('Có {n} hình chưa đúng (viền sáng).', { n: wrong.length }) }
        : { kind: 'success', text: t('Chưa thấy sai sót nào — tiếp tục nhé!') },
    )
  }

  const reveal = () => {
    if (!puzzle) return
    setHistory([])
    setRects(puzzle.solution)
    setStatus('revealed')
    setFlash(new Set())
    setMessage({ kind: 'info', text: t('Đáp án đã hiện. Bấm "Ván mới" để chơi đề khác.') })
  }

  const preview = drag ? span(drag.from, drag.to, W) : anchor !== null ? span(anchor, cursor, W) : null
  const pad = 3

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Shikaku — chia hình chữ nhật')}
        description={t(
          'Chia lưới thành các hình chữ nhật, mỗi hình chứa đúng một con số bằng số ô của nó. Kéo để vẽ hình; đề luôn có đúng một lời giải.',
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
              label={t('Cỡ lưới')}
              value={size}
              onChange={(e) => {
                const s = Number(e.target.value)
                setSize(s)
                newGame(s, level)
              }}
              sx={{ minWidth: 110 }}
            >
              {SIZES.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}×{s}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label={t('Độ khó')}
              value={level}
              onChange={(e) => {
                const l = e.target.value as Level
                setLevel(l)
                newGame(size, l)
              }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="easy">{t('Dễ — hình nhỏ')}</MenuItem>
              <MenuItem value="hard">{t('Khó — hình lớn')}</MenuItem>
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
              <Typography color="text.secondary">{t('Đã phủ {done}/{total} ô', { done: covered, total: W * H })}</Typography>
            )}
            {hints > 0 && <Typography color="text.secondary">{t('Đã dùng {n} gợi ý', { n: hints })}</Typography>}
          </Stack>

          <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
            {puzzle ? (
              <Box
                component="svg"
                ref={svgRef}
                viewBox={`-2 -2 ${W * CELL + 4} ${H * CELL + 4}`}
                tabIndex={0}
                role="grid"
                aria-label={t('Bàn chơi Shikaku')}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={onKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false)
                  setAnchor(null)
                }}
                sx={(theme) => {
                  const v = theme.vars ?? theme
                  return {
                    width: '100%',
                    maxWidth: W * 52,
                    touchAction: 'none',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    cursor: status === 'playing' ? 'crosshair' : 'default',
                    opacity: busy ? 0.4 : 1,
                    outline: 'none',
                    '& .grid': { stroke: v.palette.divider, strokeWidth: 1 },
                    '& .frame': { fill: 'none', stroke: v.palette.text.primary, strokeWidth: 2.5 },
                    '& .rect': { stroke: v.palette.text.primary, strokeWidth: 2 },
                    '& .rect.bad': { fill: v.palette.error.main, fillOpacity: 0.16, stroke: v.palette.error.main, strokeDasharray: '6 4' },
                    '& .rect.plain': { fill: v.palette.action.selected },
                    '& .preview': { fill: v.palette.primary.main, fillOpacity: 0.2, stroke: v.palette.primary.main, strokeWidth: 2.5, strokeDasharray: '6 4' },
                    '& .flash': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 4 },
                    '& .clue': { fill: v.palette.text.primary, fontWeight: 700, fontSize: 20, textAnchor: 'middle', dominantBaseline: 'central' },
                    '& .cursor': { fill: 'none', stroke: v.palette.primary.main, strokeWidth: 2.5, strokeDasharray: '5 3' },
                    '& .size': { fill: v.palette.primary.main, fontWeight: 700, fontSize: 14, textAnchor: 'middle', dominantBaseline: 'central' },
                  }
                }}
              >
                {Array.from({ length: W + 1 }, (_, i) => (
                  <line key={`v${i}`} className="grid" x1={i * CELL} y1={0} x2={i * CELL} y2={H * CELL} />
                ))}
                {Array.from({ length: H + 1 }, (_, i) => (
                  <line key={`h${i}`} className="grid" x1={0} y1={i * CELL} x2={W * CELL} y2={i * CELL} />
                ))}
                {rects.map((q, i) => {
                  const ok = valid(q)
                  const cls = ok ? 'rect' : showErrors ? 'rect bad' : 'rect plain'
                  return (
                    <rect
                      key={rectKey(q)}
                      className={cls}
                      x={q.c * CELL + pad}
                      y={q.r * CELL + pad}
                      width={q.w * CELL - 2 * pad}
                      height={q.h * CELL - 2 * pad}
                      rx={6}
                      fill={ok ? tint(i, 0.32) : undefined}
                    />
                  )
                })}
                {[...flash].map((key) => {
                  const [r, c, h, w] = key.split(',').map(Number)
                  return <rect key={`f${key}`} className="flash" x={c * CELL + 1} y={r * CELL + 1} width={w * CELL - 2} height={h * CELL - 2} rx={7} />
                })}
                <rect className="frame" x={0} y={0} width={W * CELL} height={H * CELL} />
                {puzzle.clues.map((cl) => (
                  <text key={cl.cell} className="clue" x={(cl.cell % W) * CELL + CELL / 2} y={Math.floor(cl.cell / W) * CELL + CELL / 2}>
                    {cl.value}
                  </text>
                ))}
                {preview && (
                  <>
                    <rect
                      className="preview"
                      x={preview.c * CELL + pad}
                      y={preview.r * CELL + pad}
                      width={preview.w * CELL - 2 * pad}
                      height={preview.h * CELL - 2 * pad}
                      rx={6}
                    />
                    <text className="size" x={(preview.c + preview.w) * CELL - 14} y={(preview.r + preview.h) * CELL - 13}>
                      {preview.h * preview.w}
                    </text>
                  </>
                )}
                {focused && (
                  <rect className="cursor" x={(cursor % W) * CELL + 2} y={Math.floor(cursor / W) * CELL + 2} width={CELL - 4} height={CELL - 4} rx={5} />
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
              'Kéo từ một góc sang góc đối diện để vẽ hình; hình mới đè lên hình cũ sẽ thay thế. Chạm vào một hình để xoá. Bàn phím: phím mũi tên di chuyển, Enter đánh dấu góc thứ nhất rồi Enter lần nữa ở góc đối diện, Delete xoá hình, Ctrl+Z hoàn tác.',
            )}
          </Typography>
        </Stack>
      </Section>

      <RulesSection>
        <Typography>{t('Chia toàn bộ lưới thành các hình chữ nhật (hoặc hình vuông) sao cho:')}</Typography>
        <ul>
          <li>{t('Mỗi hình chứa đúng một con số.')}</li>
          <li>{t('Con số bằng diện tích của hình — số ô nằm trong hình.')}</li>
          <li>{t('Các hình không chồng lên nhau và phủ kín mọi ô.')}</li>
        </ul>
        <Typography>
          {t(
            'Mẹo: bắt đầu từ các số lớn nằm sát mép hoặc các số nguyên tố (chỉ có thể là một dải 1×n), rồi tới các ô chỉ một số duy nhất "với tới" được.',
          )}
        </Typography>
        <Typography>
          {t(
            'Hình hợp lệ được tô màu; khi bật "Tô đỏ lỗi", hình không chứa số, chứa nhiều số hoặc sai diện tích sẽ có viền đỏ đứt nét. "Kiểm tra" so với đáp án, "Gợi ý" xoá một hình sai hoặc vẽ giúp một hình đúng.',
          )}
        </Typography>
      </RulesSection>
    </Stack>
  )
}
