import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { useDark, usePuzzleGame } from './game.ts'
import { BoardFrame, GameBar, GameStatus, RulesSection } from './ui.tsx'
import type { NumberlinkPuzzle } from './numberlink.ts'

const SIZES = [5, 6, 7, 8, 9, 10, 11, 12]
const CELL = 40

/** Màu từng cặp: dễ phân biệt, đủ tương phản trên nền sáng; nền tối dùng bản sáng hơn. Số luôn hiện kèm màu. */
const COLORS_LIGHT = [
  '#d32f2f', '#1565c0', '#2e7d32', '#f9a825', '#7b1fa2', '#ef6c00', '#00838f', '#c2185b',
  '#689f38', '#3949ab', '#8d6e63', '#00695c', '#e91e63', '#5d4037', '#9e9d24', '#0288d1',
  '#455a64', '#ab47bc', '#26a69a', '#ff7043', '#827717', '#283593', '#b71c1c', '#1b5e20',
]
const COLORS_DARK = [
  '#ef6b6b', '#64a8f0', '#66bb6a', '#ffd54f', '#ba68c8', '#ffa040', '#4dd0e1', '#f06292',
  '#aed581', '#7986cb', '#bcaaa4', '#4db6ac', '#ff80ab', '#a1887f', '#dce775', '#4fc3f7',
  '#90a4ae', '#ce93d8', '#80cbc4', '#ff8a65', '#c0ca33', '#9fa8da', '#e57373', '#81c784',
]

function textOn(hex: string): string {
  const v = parseInt(hex.slice(1), 16)
  const lin = (x: number) => {
    const c = x / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin(v >> 16) + 0.7152 * lin((v >> 8) & 255) + 0.0722 * lin(v & 255)
  return L > 0.3 ? '#111111' : '#ffffff'
}

type Paths = number[][]

const initState = (p: NumberlinkPuzzle): Paths => p.pairs.map(() => [])

const isSolved = (p: NumberlinkPuzzle, paths: Paths): boolean => {
  let cells = 0
  for (let k = 0; k < p.pairs.length; k++) {
    const path = paths[k]
    if (!path || path.length < 2) return false
    const [a, b] = p.pairs[k]
    const s = path[0]
    const e = path[path.length - 1]
    if (!((s === a && e === b) || (s === b && e === a))) return false
    cells += path.length
  }
  return cells === p.w * p.h
}

const adjacent = (w: number, a: number, b: number) =>
  Math.abs(a - b) === w || (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w))

/** Các cạnh (cặp ô liền nhau) của lời giải, theo từng cặp. */
function solutionEdges(p: NumberlinkPuzzle): Set<string>[] {
  return p.paths.map((path) => {
    const s = new Set<string>()
    for (let i = 1; i < path.length; i++) s.add(`${Math.min(path[i - 1], path[i])}-${Math.max(path[i - 1], path[i])}`)
    return s
  })
}

/** Đường của các cặp khác bị đường đang vẽ đè lên thì cắt tại ô bị đè. */
function withActive(base: Paths, k: number, active: number[]): Paths {
  const used = new Set(active)
  return base.map((path, i) => {
    if (i === k) return active
    const cut = path.findIndex((x) => used.has(x))
    return cut < 0 ? path : path.slice(0, cut)
  })
}

export default function NumberlinkPage() {
  const game = usePuzzleGame<NumberlinkPuzzle, Paths>({
    storageKey: 'game-numberlink',
    kind: 'numberlink',
    sizes: SIZES,
    defaultSize: 6,
    initState,
    isSolved,
  })
  const { puzzle, state } = game
  const dark = useDark()
  const colors = dark ? COLORS_DARK : COLORS_LIGHT
  const colorOf = (k: number) => colors[k % colors.length]
  const svgRef = useRef<SVGSVGElement | null>(null)
  const stroke = useRef<{ base: Paths; k: number; active: number[] } | null>(null)
  const [cursor, setCursor] = useState(0)
  const [drawing, setDrawing] = useState(false)

  const endOf = useMemo(() => {
    const m = new Map<number, number>()
    puzzle?.pairs.forEach(([a, b], k) => {
      m.set(a, k)
      m.set(b, k)
    })
    return m
  }, [puzzle])
  const solEdges = useMemo(() => (puzzle ? solutionEdges(puzzle) : []), [puzzle])

  const owner = useMemo(() => {
    const o = new Int32Array(puzzle ? puzzle.w * puzzle.h : 0).fill(-1)
    state?.forEach((path, k) => path.forEach((x) => (o[x] = k)))
    endOf.forEach((k, x) => (o[x] = k))
    return o
  }, [state, endOf, puzzle])

  /** Các ô nằm trên đoạn đi sai so với lời giải (đề có một lời giải nên mọi đoạn khác lời giải đều sai). */
  const wrong = useMemo(() => {
    const bad = new Set<number>()
    if (!puzzle || !state) return bad
    state.forEach((path, k) => {
      for (let i = 1; i < path.length; i++) {
        const key = `${Math.min(path[i - 1], path[i])}-${Math.max(path[i - 1], path[i])}`
        if (!solEdges[k].has(key)) {
          bad.add(path[i - 1])
          bad.add(path[i])
        }
      }
    })
    return bad
  }, [puzzle, state, solEdges])

  /** Bắt đầu vẽ từ ô x: từ một đầu số (vẽ lại từ đầu) hoặc từ giữa một đường đang có (cắt bớt rồi vẽ tiếp). */
  const startAt = useCallback(
    (x: number): boolean => {
      if (!state || game.solved) return false
      const e = endOf.get(x)
      if (e !== undefined) {
        stroke.current = { base: state, k: e, active: [x] }
      } else {
        const k = state.findIndex((p) => p.includes(x))
        if (k < 0) return false
        const path = state[k]
        stroke.current = { base: state, k, active: path.slice(0, path.indexOf(x) + 1) }
      }
      game.update(withActive(stroke.current.base, stroke.current.k, stroke.current.active), false)
      return true
    },
    [state, endOf, game],
  )

  const stepTo = useCallback(
    (z: number) => {
      const s = stroke.current
      if (!s || !puzzle) return
      const { w } = puzzle
      const active = s.active
      const head = active[active.length - 1]
      if (z === head || !adjacent(w, head, z)) return
      const idx = active.indexOf(z)
      if (idx >= 0) {
        s.active = active.slice(0, idx + 1)
      } else {
        const [a, b] = puzzle.pairs[s.k]
        const target = active[0] === a ? b : a
        // đường đã nối xong thì chỉ được lùi lại
        if (active.length > 1 && head === target) return
        const e = endOf.get(z)
        if (e !== undefined && z !== target) return
        s.active = [...active, z]
      }
      game.update(withActive(s.base, s.k, s.active), false)
    },
    [puzzle, endOf, game],
  )

  /** Đi từ đầu đường tới ô y theo từng ô kề (con trỏ di nhanh có thể bỏ qua vài ô). */
  const moveToward = useCallback(
    (y: number) => {
      const s = stroke.current
      if (!s || !puzzle) return
      const { w } = puzzle
      for (let guard = 0; guard < 64; guard++) {
        const head = s.active[s.active.length - 1]
        if (head === y) return
        const hr = Math.floor(head / w)
        const hc = head % w
        const yr = Math.floor(y / w)
        const yc = y % w
        const dr = Math.sign(yr - hr)
        const dc = Math.sign(yc - hc)
        const next = Math.abs(yr - hr) >= Math.abs(yc - hc) ? (hr + dr) * w + hc : hr * w + hc + dc
        stepTo(next)
        if (s.active[s.active.length - 1] === head) return // bị chặn
      }
    },
    [puzzle, stepTo],
  )

  const endStroke = useCallback(() => {
    if (stroke.current) game.commit(stroke.current.base)
    stroke.current = null
  }, [game])

  const cellAt = (ev: PointerEvent) => {
    const svg = svgRef.current
    if (!svg || !puzzle) return -1
    const rect = svg.getBoundingClientRect()
    const c = Math.floor(((ev.clientX - rect.left) / rect.width) * puzzle.w)
    const r = Math.floor(((ev.clientY - rect.top) / rect.height) * puzzle.h)
    if (r < 0 || c < 0 || r >= puzzle.h || c >= puzzle.w) return -1
    return r * puzzle.w + c
  }

  const onPointerDown = (ev: PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return
    const x = cellAt(ev)
    if (x < 0) return
    setCursor(x)
    setDrawing(false)
    if (startAt(x)) ev.currentTarget.setPointerCapture(ev.pointerId)
  }
  const onPointerMove = (ev: PointerEvent<SVGSVGElement>) => {
    if (!stroke.current) return
    const x = cellAt(ev)
    if (x >= 0) moveToward(x)
  }

  const onKeyDown = (ev: KeyboardEvent<SVGSVGElement>) => {
    if (!puzzle) return
    const { w, h } = puzzle
    const r = Math.floor(cursor / w)
    const c = cursor % w
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    const mv = moves[ev.key]
    if (mv) {
      ev.preventDefault()
      const nr = r + mv[0]
      const nc = c + mv[1]
      if (nr < 0 || nc < 0 || nr >= h || nc >= w) return
      const next = nr * w + nc
      if (drawing && stroke.current) {
        stepTo(next)
        const head = stroke.current.active[stroke.current.active.length - 1]
        setCursor(head)
      } else setCursor(next)
    } else if (ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault()
      if (drawing) {
        endStroke()
        setDrawing(false)
      } else if (startAt(cursor)) setDrawing(true)
    } else if (ev.key === 'Escape') {
      endStroke()
      setDrawing(false)
    } else if ((ev.key === 'Backspace' || ev.key === 'Delete') && state) {
      ev.preventDefault()
      const k = owner[cursor]
      if (k >= 0 && state[k].length) {
        endStroke()
        setDrawing(false)
        game.update(state.map((p, i) => (i === k ? [] : p)))
      }
    }
  }

  const onHint = () => {
    if (!puzzle || !state) return
    // cặp đầu tiên đang sai hoặc chưa nối đúng
    const k = puzzle.paths.findIndex((sol, i) => {
      const p = state[i]
      if (p.length !== sol.length) return true
      return p.some((x, j) => x !== sol[j]) && p.some((x, j) => x !== sol[sol.length - 1 - j])
    })
    if (k < 0) return game.hint(null)
    game.hint(withActive(state, k, puzzle.paths[k]), t('Đã nối giúp cặp số {n}.', { n: k + 1 }))
  }

  const onCheck = () => {
    if (!puzzle || !state) return
    const badPairs = new Set<number>()
    wrong.forEach((x) => badPairs.add(owner[x]))
    if (badPairs.size) {
      game.setShowErrors(true)
      game.setMessage({ severity: 'warning', text: t('Có {n} đường đi sai (tô đỏ).', { n: badPairs.size }) })
    } else {
      game.setMessage({ severity: 'success', text: t('Chưa thấy chỗ sai nào — đi tiếp nhé!') })
    }
  }

  const onReveal = () => puzzle && game.reveal(puzzle.paths.map((p) => [...p]))

  const W = puzzle ? puzzle.w * CELL : 6 * CELL
  const H = puzzle ? puzzle.h * CELL : 6 * CELL
  const center = (x: number) => (puzzle ? [(x % puzzle.w) * CELL + CELL / 2, Math.floor(x / puzzle.w) * CELL + CELL / 2] : [0, 0])
  const errColor = 'var(--mui-palette-error-main)'
  const lineW = puzzle && puzzle.w > 9 ? 12 : 14

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Numberlink — nối số')}
        description={t('Nối các cặp số giống nhau bằng những đường không cắt nhau và phủ kín mọi ô. Bảng 5×5 tới 12×12, đề luôn có đúng một lời giải.')}
      />
      <Section>
        <Stack spacing={2.5}>
          <GameBar game={game} sizes={SIZES} onHint={onHint} onCheck={onCheck} onReveal={onReveal} />
          <BoardFrame busy={game.generating || !puzzle}>
            <Box
              component="svg"
              ref={svgRef}
              viewBox={`-2 -2 ${W + 4} ${H + 4}`}
              role="application"
              aria-label={t('Bảng Numberlink. Dùng phím mũi tên để di chuyển, Enter để bắt đầu / dừng vẽ.')}
              tabIndex={0}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onKeyDown={onKeyDown}
              onBlur={() => {
                endStroke()
                setDrawing(false)
              }}
              sx={{
                display: 'block',
                width: '100%',
                height: 'auto',
                touchAction: 'none',
                userSelect: 'none',
                cursor: 'pointer',
                borderRadius: 1,
                '&:focus-visible': { outlineOffset: 4 },
                '& .kb-cursor': { display: 'none' },
                '&:focus-visible .kb-cursor': { display: 'inline' },
              }}
            >
              <rect x={0} y={0} width={W} height={H} rx={6} fill="var(--mui-palette-background-paper)" stroke="var(--mui-palette-text-secondary)" strokeWidth={2} />
              {puzzle && (
                <>
                  {/* nền ô có đường */}
                  {Array.from(owner).map((k, x) =>
                    k >= 0 && (state?.[k].includes(x) || endOf.has(x)) && state?.[k].length ? (
                      <rect
                        key={`f${x}`}
                        x={(x % puzzle.w) * CELL + 1}
                        y={Math.floor(x / puzzle.w) * CELL + 1}
                        width={CELL - 2}
                        height={CELL - 2}
                        fill={colorOf(k)}
                        opacity={dark ? 0.22 : 0.16}
                      />
                    ) : null,
                  )}
                  {/* lưới */}
                  {Array.from({ length: puzzle.w - 1 }, (_, i) => (
                    <line key={`v${i}`} x1={(i + 1) * CELL} y1={0} x2={(i + 1) * CELL} y2={H} stroke="var(--mui-palette-divider)" strokeWidth={1} />
                  ))}
                  {Array.from({ length: puzzle.h - 1 }, (_, i) => (
                    <line key={`h${i}`} x1={0} y1={(i + 1) * CELL} x2={W} y2={(i + 1) * CELL} stroke="var(--mui-palette-divider)" strokeWidth={1} />
                  ))}
                  {/* ô sai */}
                  {game.showErrors &&
                    [...wrong].map((x) => (
                      <rect
                        key={`e${x}`}
                        x={(x % puzzle.w) * CELL + 3}
                        y={Math.floor(x / puzzle.w) * CELL + 3}
                        width={CELL - 6}
                        height={CELL - 6}
                        rx={4}
                        fill="none"
                        stroke={errColor}
                        strokeWidth={3}
                        strokeDasharray="5 3"
                      />
                    ))}
                  {/* đường */}
                  {state?.map((path, k) =>
                    path.length > 1 ? (
                      <polyline
                        key={`p${k}`}
                        points={path.map((x) => center(x).join(',')).join(' ')}
                        fill="none"
                        stroke={colorOf(k)}
                        strokeWidth={lineW}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : null,
                  )}
                  {/* đầu số */}
                  {puzzle.pairs.flatMap(([a, b], k) =>
                    [a, b].map((x) => {
                      const [cx, cy] = center(x)
                      return (
                        <g key={`n${x}`}>
                          <circle cx={cx} cy={cy} r={CELL * 0.4} fill={colorOf(k)} />
                          <text
                            x={cx}
                            y={cy}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize={k + 1 >= 10 ? 15 : 18}
                            fontWeight={800}
                            fill={textOn(colorOf(k))}
                            style={{ pointerEvents: 'none' }}
                          >
                            {k + 1}
                          </text>
                        </g>
                      )
                    }),
                  )}
                  {/* con trỏ bàn phím */}
                  <rect
                    className="kb-cursor"
                    x={(cursor % puzzle.w) * CELL + 2}
                    y={Math.floor(cursor / puzzle.w) * CELL + 2}
                    width={CELL - 4}
                    height={CELL - 4}
                    rx={5}
                    fill="none"
                    stroke="var(--mui-palette-primary-main)"
                    strokeWidth={drawing ? 4 : 3}
                  />
                </>
              )}
            </Box>
          </BoardFrame>
          <GameStatus game={game} />
        </Stack>
      </Section>
      <RulesSection
        rules={[
          t('Nối mỗi cặp số giống nhau bằng một đường đi qua các ô kề cạnh (ngang hoặc dọc, không đi chéo).'),
          t('Các đường không được cắt nhau, không đi chung ô.'),
          t('Mọi ô trên bảng đều phải có đường đi qua — không bỏ trống ô nào.'),
          t('Đề luôn có đúng một cách nối; đề khó có ít cặp hơn, đường dài và quanh co hơn.'),
        ]}
        controls={[
          t('Kéo từ một số để vẽ đường; kéo ngược lại để xoá bớt. Kéo từ giữa một đường để vẽ tiếp từ chỗ đó.'),
          t('Vẽ đè lên đường khác sẽ cắt đường kia tại chỗ đè. Chạm vào một số để xoá đường của số đó.'),
          t('Bàn phím: mũi tên di chuyển ô chọn, Enter hoặc Space bắt đầu / dừng vẽ, Delete xoá đường ở ô đang chọn.'),
          t('Gợi ý nối giúp một cặp; Kiểm tra cho biết có đường nào đi sai; bật "Tô đỏ chỗ sai" để thấy ngay khi vẽ.'),
        ]}
      />
    </Stack>
  )
}
