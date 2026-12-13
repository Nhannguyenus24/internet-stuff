import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { usePuzzleGame } from './game.ts'
import { BoardFrame, GameBar, GameStatus, RulesSection } from './ui.tsx'
import { hashiGeom, propagateHashi, type HashiPuzzle } from './hashi.ts'

const SIZES = [7, 9, 11, 13, 15]
const CELL = 40

type Bridges = number[]

const initState = (p: HashiPuzzle): Bridges => p.solution.map(() => 0)
const isSolved = (p: HashiPuzzle, st: Bridges): boolean => p.solution.every((v, k) => st[k] === v)

const DIRS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

export default function HashiPage() {
  const game = usePuzzleGame<HashiPuzzle, Bridges>({
    storageKey: 'game-hashi',
    kind: 'hashi',
    sizes: SIZES,
    defaultSize: 7,
    initState,
    isSolved,
  })
  const { puzzle, state } = game
  const geom = useMemo(() => (puzzle ? hashiGeom(puzzle.size, puzzle.islands) : null), [puzzle])
  const svgRef = useRef<SVGSVGElement | null>(null)
  const drag = useRef<{ from: number; x: number; y: number; moved: boolean } | null>(null)
  const [preview, setPreview] = useState(-1)
  const [selected, setSelected] = useState(-1)
  const [cursor, setCursor] = useState(0)
  const [dragFrom, setDragFrom] = useState(-1)
  const [flash, setFlash] = useState(-1)

  const sums = useMemo(() => {
    const s = puzzle ? puzzle.islands.map(() => 0) : []
    if (geom && state) geom.links.forEach((l, k) => ((s[l.a] += state[k]), (s[l.b] += state[k])))
    return s
  }, [puzzle, geom, state])

  /** Cặp đảo theo hướng (dr, dc) tính từ đảo i, hoặc -1. */
  const linkToward = (i: number, dr: number, dc: number) => {
    if (!geom || !puzzle) return -1
    const p = puzzle.islands[i]
    return geom.islandLinks[i].find((k) => {
      const l = geom.links[k]
      const q = puzzle.islands[l.a === i ? l.b : l.a]
      return Math.sign(q.r - p.r) === dr && Math.sign(q.c - p.c) === dc
    }) ?? -1
  }

  /** Thêm một cầu (2 cầu thì về 0). Không cho cắt ngang cầu đang có. */
  const cycle = (k: number, record = true) => {
    if (!geom || !state || game.solved || k < 0) return
    const next = [...state]
    next[k] = (state[k] + 1) % 3
    if (state[k] === 0 && geom.crosses[k].some((x) => state[x] > 0)) {
      game.setMessage({ severity: 'warning', text: t('Cầu không được cắt ngang cầu khác.') })
      return
    }
    game.update(next, record)
  }

  const toBoard = (ev: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const n = puzzle!.size
    return { x: ((ev.clientX - rect.left) / rect.width) * n, y: ((ev.clientY - rect.top) / rect.height) * n }
  }
  const islandAt = (x: number, y: number) => {
    if (!puzzle) return -1
    return puzzle.islands.findIndex((p) => Math.hypot(p.c + 0.5 - x, p.r + 0.5 - y) < 0.48)
  }
  /** Cặp đảo có khoảng nước chứa điểm (x, y) — chạm vào khoảng giữa hai đảo để bắc cầu. */
  const linkAt = (x: number, y: number) => {
    if (!geom || !puzzle) return -1
    let best = -1
    let bestD = 0.4
    geom.links.forEach((l, k) => {
      const a = puzzle.islands[l.a]
      const b = puzzle.islands[l.b]
      if (l.horizontal) {
        const lo = Math.min(a.c, b.c) + 0.5
        const hi = Math.max(a.c, b.c) + 0.5
        const d = Math.abs(y - (a.r + 0.5))
        if (x > lo && x < hi && d < bestD) {
          bestD = d
          best = k
        }
      } else {
        const lo = Math.min(a.r, b.r) + 0.5
        const hi = Math.max(a.r, b.r) + 0.5
        const d = Math.abs(x - (a.c + 0.5))
        if (y > lo && y < hi && d < bestD) {
          bestD = d
          best = k
        }
      }
    })
    return best
  }

  const onPointerDown = (ev: PointerEvent<SVGSVGElement>) => {
    if (!puzzle || ev.button !== 0) return
    const { x, y } = toBoard(ev)
    const i = islandAt(x, y)
    if (i >= 0) {
      drag.current = { from: i, x, y, moved: false }
      setDragFrom(i)
      setCursor(i)
      ev.currentTarget.setPointerCapture(ev.pointerId)
      return
    }
    setSelected(-1)
    cycle(linkAt(x, y))
  }
  const onPointerMove = (ev: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || !puzzle) return
    const { x, y } = toBoard(ev)
    const dx = x - (puzzle.islands[d.from].c + 0.5)
    const dy = y - (puzzle.islands[d.from].r + 0.5)
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.6) {
      setPreview(-1)
      return
    }
    d.moved = true
    const k = Math.abs(dx) > Math.abs(dy) ? linkToward(d.from, 0, Math.sign(dx)) : linkToward(d.from, Math.sign(dy), 0)
    setPreview(k)
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    setDragFrom(-1)
    if (!d) return
    if (d.moved) {
      if (preview >= 0) cycle(preview)
      setSelected(-1)
    } else if (selected >= 0 && selected !== d.from && geom) {
      // chạm đảo thứ hai: bắc cầu nếu hai đảo nhìn thấy nhau
      const k = geom.linkIndex.get(Math.min(selected, d.from) * 4096 + Math.max(selected, d.from))
      if (k !== undefined) {
        cycle(k)
        setSelected(-1)
      } else setSelected(d.from)
    } else setSelected(selected === d.from ? -1 : d.from)
    setPreview(-1)
  }

  const onKeyDown = (ev: KeyboardEvent<SVGSVGElement>) => {
    if (!puzzle || !geom) return
    const d = DIRS[ev.key]
    if (!d) return
    ev.preventDefault()
    const k = linkToward(cursor, d[0], d[1])
    if (ev.shiftKey) {
      cycle(k)
      return
    }
    if (k >= 0) {
      const l = geom.links[k]
      setCursor(l.a === cursor ? l.b : l.a)
      return
    }
    // không có đảo nhìn thấy theo hướng đó: nhảy tới đảo gần nhất nằm về phía đó
    const p = puzzle.islands[cursor]
    let best = -1
    let bestD = Infinity
    puzzle.islands.forEach((q, j) => {
      const dr = q.r - p.r
      const dc = q.c - p.c
      const along = dr * d[0] + dc * d[1]
      if (along <= 0) return
      const dist = along + 2 * Math.abs(d[0] ? dc : dr)
      if (dist < bestD) {
        bestD = dist
        best = j
      }
    })
    if (best >= 0) setCursor(best)
  }

  const wrong = useMemo(() => {
    const bad = new Set<number>()
    if (puzzle && state) state.forEach((v, k) => v > puzzle.solution[k] && bad.add(k))
    return bad
  }, [puzzle, state])

  const onHint = () => {
    if (!puzzle || !state || !geom) return
    const bad = [...wrong]
    if (bad.length) {
      const next = [...state]
      next[bad[0]] = puzzle.solution[bad[0]]
      return game.hint(next, t('Đã sửa một chỗ bắc cầu sai.'))
    }
    // suy luận từ những cầu đã bắc (đều đúng): lấy một cầu chắc chắn phải có mà chưa bắc
    const lo = Int8Array.from(state)
    const hi = new Int8Array(state.length).fill(2)
    let pick = -1
    if (propagateHashi(geom, puzzle.islands.map((p) => p.n), lo, hi)) {
      pick = state.findIndex((v, k) => lo[k] > v)
    }
    if (pick < 0) pick = state.findIndex((v, k) => v < puzzle.solution[k])
    if (pick < 0) return game.hint(null)
    const next = [...state]
    next[pick] = lo[pick] > state[pick] ? lo[pick] : puzzle.solution[pick]
    game.hint(next, t('Đã bắc thêm cầu (nhấp nháy).'))
    setFlash(pick)
  }

  const onCheck = () => {
    if (!puzzle || !state) return
    const n = wrong.size
    if (n) {
      game.setShowErrors(true)
      game.setMessage({ severity: 'warning', text: t('Có {n} chỗ bắc cầu sai (tô đỏ).', { n }) })
    } else game.setMessage({ severity: 'success', text: t('Chưa thấy chỗ sai nào — đi tiếp nhé!') })
  }

  const onReveal = () => puzzle && game.reveal([...puzzle.solution])

  const n = puzzle?.size ?? 7
  const W = n * CELL
  const ctr = (i: number) => [(puzzle!.islands[i].c + 0.5) * CELL, (puzzle!.islands[i].r + 0.5) * CELL]
  const R = CELL * 0.4

  const bridgeLines = (k: number, count: number, color: string, extra?: { className?: string; opacity?: number; dash?: string }) => {
    const l = geom!.links[k]
    const [x1, y1] = ctr(l.a)
    const [x2, y2] = ctr(l.b)
    const offs = count === 2 ? [-4.5, 4.5] : [0]
    return offs.map((o) => (
      <line
        key={`${k}-${o}`}
        className={extra?.className}
        x1={l.horizontal ? x1 + R : x1 + o}
        y1={l.horizontal ? y1 + o : y1 + R}
        x2={l.horizontal ? x2 - R : x2 + o}
        y2={l.horizontal ? y2 + o : y2 - R}
        stroke={color}
        strokeWidth={3.5}
        strokeLinecap="round"
        opacity={extra?.opacity}
        strokeDasharray={extra?.dash}
      />
    ))
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Hashi — nối cầu')}
        description={t('Bắc cầu ngang / dọc giữa các đảo sao cho số trên mỗi đảo bằng số cầu nối vào nó và mọi đảo liền một khối. Bảng 7×7 tới 15×15.')}
      />
      <Section>
        <Stack spacing={2.5}>
          <GameBar game={game} sizes={SIZES} onHint={onHint} onCheck={onCheck} onReveal={onReveal} />
          <BoardFrame busy={game.generating || !puzzle} maxWidth={680}>
            <Box
              component="svg"
              ref={svgRef}
              viewBox={`0 0 ${W} ${W}`}
              role="application"
              aria-label={t('Bảng Hashi. Mũi tên để chọn đảo, Shift + mũi tên để thêm / bớt cầu về phía đó.')}
              tabIndex={0}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => {
                drag.current = null
                setDragFrom(-1)
                setPreview(-1)
              }}
              onKeyDown={onKeyDown}
              sx={{
                display: 'block',
                width: '100%',
                height: 'auto',
                touchAction: 'none',
                userSelect: 'none',
                cursor: 'pointer',
                '&:focus-visible': { outlineOffset: 4 },
                '& .kb-cursor': { display: 'none' },
                '&:focus-visible .kb-cursor': { display: 'inline' },
                '@keyframes hsFlash': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.15 } },
                '& .flash': { animation: 'hsFlash 0.5s ease-in-out 3' },
                '@media (prefers-reduced-motion: reduce)': { '& .flash': { animation: 'none' } },
              }}
            >
              <rect x={0} y={0} width={W} height={W} rx={8} fill="var(--mui-palette-background-paper)" />
              {/* lưới chấm mờ */}
              {Array.from({ length: n * n }, (_, i) => (
                <circle
                  key={`d${i}`}
                  cx={((i % n) + 0.5) * CELL}
                  cy={(Math.floor(i / n) + 0.5) * CELL}
                  r={1.5}
                  fill="var(--mui-palette-divider)"
                />
              ))}
              {puzzle && geom && state && (
                <>
                  {preview >= 0 && bridgeLines(preview, state[preview] === 2 ? 2 : state[preview] + 1, 'var(--mui-palette-primary-main)', { opacity: 0.45, dash: '6 5' })}
                  {state.map((v, k) =>
                    v > 0
                      ? bridgeLines(k, v, game.showErrors && wrong.has(k) ? 'var(--mui-palette-error-main)' : 'var(--mui-palette-text-primary)', {
                          className: flash === k ? 'flash' : undefined,
                        })
                      : null,
                  )}
                  {puzzle.islands.map((p, i) => {
                    const [cx, cy] = ctr(i)
                    const done = sums[i] === p.n
                    const over = sums[i] > p.n
                    const sel = selected === i || (dragFrom === i && preview >= 0)
                    return (
                      <g key={`i${i}`}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={R}
                          fill={done ? 'var(--mui-palette-action-selected)' : 'var(--mui-palette-background-paper)'}
                          stroke={
                            game.showErrors && over
                              ? 'var(--mui-palette-error-main)'
                              : sel
                                ? 'var(--mui-palette-primary-main)'
                                : 'var(--mui-palette-text-primary)'
                          }
                          strokeWidth={sel || (game.showErrors && over) ? 3.5 : 2}
                        />
                        <text
                          x={cx}
                          y={cy}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={19}
                          fontWeight={800}
                          fill={
                            game.showErrors && over
                              ? 'var(--mui-palette-error-main)'
                              : done
                                ? 'var(--mui-palette-text-secondary)'
                                : 'var(--mui-palette-text-primary)'
                          }
                        >
                          {p.n}
                        </text>
                      </g>
                    )
                  })}
                  {puzzle.islands[cursor] && (
                    <circle
                      className="kb-cursor"
                      cx={ctr(cursor)[0]}
                      cy={ctr(cursor)[1]}
                      r={R + 4}
                      fill="none"
                      stroke="var(--mui-palette-primary-main)"
                      strokeWidth={2.5}
                      strokeDasharray="4 3"
                    />
                  )}
                </>
              )}
            </Box>
          </BoardFrame>
          <GameStatus game={game} />
        </Stack>
      </Section>
      <RulesSection
        rules={[
          t('Mỗi vòng tròn là một đảo; số trên đảo cho biết có bao nhiêu cây cầu nối vào đảo đó.'),
          t('Cầu chỉ đi thẳng theo hàng hoặc cột, nối hai đảo nhìn thấy nhau; giữa hai đảo có tối đa 2 cầu.'),
          t('Cầu không được cắt nhau và không đi xuyên qua đảo khác.'),
          t('Mọi đảo phải được nối thành một khối liền: từ đảo nào cũng đi tới được mọi đảo khác.'),
          t('Đề luôn có đúng một lời giải; đề khó nhiều đảo hơn và cần suy luận nhiều bước.'),
        ]}
        controls={[
          t('Kéo từ một đảo về phía đảo bên cạnh rồi thả để thêm cầu: 1 cầu → 2 cầu → bỏ cầu.'),
          t('Hoặc chạm vào khoảng nước giữa hai đảo, hay chạm lần lượt hai đảo.'),
          t('Bàn phím: mũi tên chọn đảo; Shift + mũi tên thêm / bớt cầu về phía đó.'),
          t('Đảo đủ cầu chuyển màu nhạt. Bật "Tô đỏ chỗ sai" để thấy cầu thừa và đảo bị quá số cầu.'),
        ]}
      />
    </Stack>
  )
}
