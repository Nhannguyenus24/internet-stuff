import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { usePuzzleGame } from './game.ts'
import { BoardFrame, GameBar, GameStatus, RulesSection } from './ui.tsx'
import { CROSS, LINE, propagate, slitherGeom, UNKNOWN, type SlitherPuzzle } from './slitherlink.ts'

const SIZES = [5, 6, 7, 8, 9, 10]
const CELL = 40
const PAD = 12

type Edges = number[]

const initState = (p: SlitherPuzzle): Edges => p.solution.map(() => UNKNOWN)

const isSolved = (p: SlitherPuzzle, st: Edges): boolean => p.solution.every((v, e) => (v === 1) === (st[e] === LINE))

/** Cạnh gần điểm (x, y) nhất (đơn vị: ô), hoặc -1 nếu không đủ gần cạnh nào. */
function edgeAt(rows: number, cols: number, x: number, y: number): number {
  const nH = (rows + 1) * cols
  const hr = Math.round(y)
  const hc = Math.floor(x)
  const vr = Math.floor(y)
  const vc = Math.round(x)
  const hd = hr >= 0 && hr <= rows && hc >= 0 && hc < cols ? Math.abs(y - hr) : Infinity
  const vd = vc >= 0 && vc <= cols && vr >= 0 && vr < rows ? Math.abs(x - vc) : Infinity
  if (Math.min(hd, vd) > 0.42) return -1
  return hd <= vd ? hr * cols + hc : nH + vr * (cols + 1) + vc
}

export default function SlitherlinkPage() {
  const game = usePuzzleGame<SlitherPuzzle, Edges>({
    storageKey: 'game-slitherlink',
    kind: 'slitherlink',
    sizes: SIZES,
    defaultSize: 5,
    initState,
    isSolved,
  })
  const { puzzle, state } = game
  const svgRef = useRef<SVGSVGElement | null>(null)
  const stroke = useRef<{ base: Edges; cur: Edges; from: number; to: number; touched: Set<number> } | null>(null)
  const [cursor, setCursor] = useState(0)
  const [flash, setFlash] = useState(-1)
  const g = puzzle ? slitherGeom(puzzle.rows, puzzle.cols) : null

  const wrongEdges = useMemo(() => {
    const bad = new Set<number>()
    if (!puzzle || !state) return bad
    state.forEach((v, e) => {
      if ((v === LINE && puzzle.solution[e] !== 1) || (v === CROSS && puzzle.solution[e] === 1)) bad.add(e)
    })
    return bad
  }, [puzzle, state])

  /** Ô có số mà số đoạn quanh nó đã vượt quá, hoặc đã quyết đủ 4 cạnh mà không khớp. */
  const clueState = useMemo(() => {
    if (!puzzle || !state || !g) return []
    return puzzle.clues.map((k, cell) => {
      if (k < 0) return 'none'
      let lines = 0
      let unk = 0
      for (const e of g.cellEdges[cell]) {
        if (state[e] === LINE) lines++
        else if (state[e] === UNKNOWN) unk++
      }
      if (lines > k || lines + unk < k) return 'bad'
      return lines === k ? 'done' : 'open'
    })
  }, [puzzle, state, g])

  const badVerts = useMemo(() => {
    const bad: number[] = []
    if (!g || !state) return bad
    for (let v = 0; v < g.verts; v++) if (g.vertEdges[v].filter((e) => state[e] === LINE).length > 2) bad.push(v)
    return bad
  }, [g, state])

  const pointToEdge = (ev: { clientX: number; clientY: number }) => {
    const svg = svgRef.current
    if (!svg || !puzzle) return -1
    const rect = svg.getBoundingClientRect()
    const scale = (puzzle.cols * CELL + 2 * PAD) / rect.width
    const x = ((ev.clientX - rect.left) * scale - PAD) / CELL
    const y = ((ev.clientY - rect.top) * scale - PAD) / CELL
    return edgeAt(puzzle.rows, puzzle.cols, x, y)
  }

  const onPointerDown = (ev: PointerEvent<SVGSVGElement>) => {
    if (!state || game.solved || (ev.button !== 0 && ev.button !== 2)) return
    const e = pointToEdge(ev)
    if (e < 0) return
    const cur = state[e]
    // chuột trái: trống → đoạn → × → trống; chuột phải: đặt / bỏ ×
    const to = ev.button === 2 ? (cur === CROSS ? UNKNOWN : CROSS) : (cur + 1) % 3
    const next = [...state]
    next[e] = to
    stroke.current = { base: state, cur: next, from: cur, to, touched: new Set([e]) }
    game.update(next, false)
    ev.currentTarget.setPointerCapture(ev.pointerId)
  }
  const onPointerMove = (ev: PointerEvent<SVGSVGElement>) => {
    const s = stroke.current
    if (!s) return
    const e = pointToEdge(ev)
    // kéo tiếp: tô cùng giá trị lên các cạnh đang ở cùng trạng thái với cạnh đầu tiên
    if (e < 0 || s.touched.has(e) || s.cur[e] !== s.from) return
    s.touched.add(e)
    s.cur = [...s.cur]
    s.cur[e] = s.to
    game.update(s.cur, false)
  }
  const endStroke = () => {
    if (stroke.current) game.commit(stroke.current.base)
    stroke.current = null
  }

  const onKeyDown = (ev: KeyboardEvent<SVGSVGElement>) => {
    if (!puzzle || !g || !state) return
    const { rows, cols } = puzzle
    const r = Math.floor(cursor / cols)
    const c = cursor % cols
    const dirs: Record<string, [number, number, number]> = {
      ArrowUp: [-1, 0, 0],
      ArrowDown: [1, 0, 1],
      ArrowLeft: [0, -1, 2],
      ArrowRight: [0, 1, 3],
    }
    const d = dirs[ev.key]
    if (!d) return
    ev.preventDefault()
    if (ev.shiftKey || ev.altKey) {
      if (game.solved) return
      const e = g.cellEdges[cursor][d[2]]
      const next = [...state]
      next[e] = ev.altKey ? (state[e] === CROSS ? UNKNOWN : CROSS) : (state[e] + 1) % 3
      game.update(next)
      return
    }
    const nr = Math.min(rows - 1, Math.max(0, r + d[0]))
    const nc = Math.min(cols - 1, Math.max(0, c + d[1]))
    setCursor(nr * cols + nc)
  }

  const onHint = () => {
    if (!puzzle || !state || !g) return
    const bad = [...wrongEdges]
    if (bad.length) {
      const next = [...state]
      next[bad[0]] = puzzle.solution[bad[0]] === 1 ? LINE : CROSS
      return game.hint(next, t('Đã sửa một cạnh đặt sai.'))
    }
    // suy luận từ những gì đã vẽ: lấy một cạnh suy ra được mà người chơi chưa đánh dấu
    const st = Int8Array.from(state)
    const ok = propagate(g, puzzle.clues, st)
    let pick = -1
    if (ok) {
      for (let e = 0; e < g.edges && pick < 0; e++) if (state[e] === UNKNOWN && st[e] === LINE) pick = e
      for (let e = 0; e < g.edges && pick < 0; e++) if (state[e] === UNKNOWN && st[e] === CROSS) pick = e
    }
    if (pick < 0) {
      // không suy ra trực tiếp được: mở một đoạn của lời giải nối tiếp đường đang có
      for (let e = 0; e < g.edges && pick < 0; e++) {
        if (state[e] !== UNKNOWN || puzzle.solution[e] !== 1) continue
        const touches = g.edgeVerts[e].some((v) => g.vertEdges[v].some((x) => state[x] === LINE))
        if (touches) pick = e
      }
      for (let e = 0; e < g.edges && pick < 0; e++) if (state[e] === UNKNOWN && puzzle.solution[e] === 1) pick = e
    }
    if (pick < 0) return game.hint(null)
    const next = [...state]
    next[pick] = puzzle.solution[pick] === 1 ? LINE : CROSS
    game.hint(next, next[pick] === LINE ? t('Đã vẽ thêm một đoạn (nhấp nháy).') : t('Đã đánh dấu × một cạnh chắc chắn không thuộc vòng.'))
    setFlash(pick)
  }

  const onCheck = () => {
    if (!puzzle || !state) return
    const n = wrongEdges.size
    if (n) {
      game.setShowErrors(true)
      game.setMessage({ severity: 'warning', text: t('Có {n} cạnh đặt sai (tô đỏ).', { n }) })
    } else game.setMessage({ severity: 'success', text: t('Chưa thấy chỗ sai nào — đi tiếp nhé!') })
  }

  const onReveal = () => puzzle && game.reveal(puzzle.solution.map((v) => (v === 1 ? LINE : UNKNOWN)))

  const rows = puzzle?.rows ?? 5
  const cols = puzzle?.cols ?? 5
  const W = cols * CELL + 2 * PAD
  const H = rows * CELL + 2 * PAD
  const edgeLine = (e: number) => {
    const [a, b] = g!.edgeVerts[e]
    const p = (v: number) => [PAD + (v % (cols + 1)) * CELL, PAD + Math.floor(v / (cols + 1)) * CELL]
    return [...p(a), ...p(b)]
  }
  const fontSize = 22

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Slitherlink — vẽ vòng khép kín')}
        description={t('Nối các chấm thành một vòng khép kín duy nhất sao cho mỗi số bằng số cạnh của ô nằm trên vòng. Bảng 5×5 tới 10×10.')}
      />
      <Section>
        <Stack spacing={2.5}>
          <GameBar game={game} sizes={SIZES} onHint={onHint} onCheck={onCheck} onReveal={onReveal} />
          <BoardFrame busy={game.generating || !puzzle} maxWidth={560}>
            <Box
              component="svg"
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              role="application"
              aria-label={t('Bảng Slitherlink. Mũi tên để chọn ô, Shift + mũi tên để vẽ / bỏ cạnh bên đó.')}
              tabIndex={0}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onBlur={endStroke}
              onContextMenu={(e: MouseEvent) => e.preventDefault()}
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
                '@keyframes slFlash': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.2 } },
                '& .flash': { animation: 'slFlash 0.5s ease-in-out 3' },
                '@media (prefers-reduced-motion: reduce)': { '& .flash': { animation: 'none' } },
              }}
            >
              <rect x={0} y={0} width={W} height={H} rx={8} fill="var(--mui-palette-background-paper)" />
              {puzzle && g && state && (
                <>
                  {/* số trong ô */}
                  {puzzle.clues.map((k, cell) =>
                    k >= 0 ? (
                      <text
                        key={`c${cell}`}
                        x={PAD + (cell % cols) * CELL + CELL / 2}
                        y={PAD + Math.floor(cell / cols) * CELL + CELL / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight={700}
                        fill={
                          game.showErrors && clueState[cell] === 'bad'
                            ? 'var(--mui-palette-error-main)'
                            : clueState[cell] === 'done'
                              ? 'var(--mui-palette-text-disabled)'
                              : 'var(--mui-palette-text-primary)'
                        }
                      >
                        {k}
                      </text>
                    ) : null,
                  )}
                  {/* con trỏ bàn phím */}
                  <rect
                    className="kb-cursor"
                    x={PAD + (cursor % cols) * CELL + 4}
                    y={PAD + Math.floor(cursor / cols) * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={4}
                    fill="var(--mui-palette-primary-main)"
                    opacity={0.12}
                  />
                  {/* cạnh */}
                  {state.map((v, e) => {
                    if (v === UNKNOWN) return null
                    const [x1, y1, x2, y2] = edgeLine(e)
                    const bad = game.showErrors && wrongEdges.has(e)
                    if (v === LINE) {
                      return (
                        <line
                          key={`e${e}`}
                          className={flash === e ? 'flash' : undefined}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={bad ? 'var(--mui-palette-error-main)' : 'var(--mui-palette-primary-main)'}
                          strokeWidth={6}
                          strokeLinecap="round"
                        />
                      )
                    }
                    const mx = (x1 + x2) / 2
                    const my = (y1 + y2) / 2
                    const s = 4.5
                    return (
                      <path
                        key={`e${e}`}
                        d={`M${mx - s} ${my - s}L${mx + s} ${my + s}M${mx + s} ${my - s}L${mx - s} ${my + s}`}
                        stroke={bad ? 'var(--mui-palette-error-main)' : 'var(--mui-palette-text-secondary)'}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    )
                  })}
                  {/* chấm */}
                  {Array.from({ length: g.verts }, (_, v) => (
                    <circle
                      key={`v${v}`}
                      cx={PAD + (v % (cols + 1)) * CELL}
                      cy={PAD + Math.floor(v / (cols + 1)) * CELL}
                      r={game.showErrors && badVerts.includes(v) ? 6 : 3.5}
                      fill={game.showErrors && badVerts.includes(v) ? 'var(--mui-palette-error-main)' : 'var(--mui-palette-text-primary)'}
                    />
                  ))}
                </>
              )}
            </Box>
          </BoardFrame>
          <GameStatus game={game} />
        </Stack>
      </Section>
      <RulesSection
        rules={[
          t('Nối các chấm bằng các đoạn ngang / dọc để tạo thành MỘT vòng khép kín.'),
          t('Vòng không được tự cắt, không rẽ nhánh: mỗi chấm có 0 hoặc 2 đoạn đi qua.'),
          t('Số trong ô cho biết bao nhiêu cạnh của ô đó nằm trên vòng; ô trống thì không giới hạn.'),
          t('Đề luôn có đúng một lời giải. Đề dễ giải được chỉ bằng suy luận đơn giản; đề khó ít số hơn và cần suy luận nhiều bước.'),
        ]}
        controls={[
          t('Chạm / nhấp vào cạnh giữa hai chấm để đổi lần lượt: đoạn → dấu × (chắc chắn không có đoạn) → trống.'),
          t('Chuột phải: đặt hoặc bỏ dấu ×. Kéo qua nhiều cạnh để tô cùng lúc.'),
          t('Bàn phím: mũi tên chọn ô; Shift + mũi tên đổi cạnh phía đó của ô; Alt + mũi tên đặt / bỏ dấu ×.'),
          t('Số đã đủ đoạn chuyển màu nhạt. Bật "Tô đỏ chỗ sai" để thấy đoạn sai, số bị thừa đoạn và chấm rẽ nhánh.'),
        ]}
      />
    </Stack>
  )
}
