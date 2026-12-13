import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { GameActions, GameLayout, GameSettings, RulesSection, StatusLine } from './shared.tsx'
import { applyDom, canPlace, cellsOf, countMoves, DEFAULT_DOM, DOM_SIZES, domWinner, initialDom, sanitizeDom, type DomConfig, type DomState, type Side } from './domineering.ts'
import { useDark, useGame, useGridCursor, useWinCelebration, type GameSpec } from './game.ts'

const spec: GameSpec<DomConfig, DomState> = {
  storageKey: 'game-domineering',
  game: 'domineering',
  defaultCfg: DEFAULT_DOM,
  sanitize: sanitizeDom,
  init: initialDom,
  apply: applyDom,
  side: (s) => (domWinner(s) ? -1 : s.turn === s.cfg.first ? 0 : 1),
}

const CELL = 100
const pop = keyframes`
  0% { transform: scale(0.6); opacity: 0.3; }
  100% { transform: scale(1); opacity: 1; }
`

/** Ô neo khi người chơi chạm vào ô `i`: ưu tiên domino bắt đầu từ ô đó, không vừa thì lùi lên trên / sang trái. */
function anchorFor(s: DomState, side: Side, i: number): number {
  if (canPlace(s.cfg, s.board, side, i)) return i
  const back = side === 'v' ? i - s.cfg.cols : i % s.cfg.cols > 0 ? i - 1 : -1
  return back >= 0 && canPlace(s.cfg, s.board, side, back) ? back : -1
}

export default function DomineeringPage() {
  const game = useGame(spec)
  const { state, cfg, settings } = game
  const dark = useDark()
  const [hover, setHover] = useState(-1)
  const { rows, cols } = cfg
  const sideName = (s: Side) => (s === 'v' ? t('Dọc') : t('Ngang'))
  const sideOf = (idx: 0 | 1): Side => (idx === 0 ? cfg.first : cfg.first === 'v' ? 'h' : 'v')
  const who = (s: Side) => {
    const idx = s === cfg.first ? 0 : 1
    if (settings.mode === 'pvp') return sideName(s)
    return idx === settings.human ? t('{side} (bạn)', { side: sideName(s) }) : t('{side} (máy)', { side: sideName(s) })
  }
  const winner = domWinner(state)
  useWinCelebration(game.over, !!winner && (settings.mode === 'pvp' || (winner === cfg.first ? 0 : 1) === settings.human))

  const tryPlay = (i: number) => {
    if (!game.humanTurn) return
    const a = anchorFor(state, state.turn, i)
    if (a >= 0) game.play(a)
  }
  const cursor = useGridCursor(rows, cols, tryPlay)
  const focusCell = cursor.cursor >= 0 ? cursor.cursor : hover
  const preview = useMemo(() => {
    if (!game.humanTurn || focusCell < 0) return null
    const a = anchorFor(state, state.turn, focusCell)
    return a >= 0 ? cellsOf(cfg, state.turn, a) : null
  }, [game.humanTurn, focusCell, state, cfg])

  const vMoves = countMoves(state, 'v')
  const hMoves = countMoves(state, 'h')

  let status: string
  if (winner) status = t('{name} thắng — {loser} hết chỗ đặt!', { name: who(winner), loser: sideName(winner === 'v' ? 'h' : 'v') })
  else if (game.thinking) status = t('Máy đang nghĩ…')
  else status = t('Lượt của {name}', { name: who(state.turn) })

  const colors: Record<Side, string> = dark ? { v: '#6ea5e6', h: '#e8a25a' } : { v: '#1b5fa8', h: '#b8560b' }
  const empty = dark ? '#2d3238' : '#f1ece1'
  const grid = dark ? '#454c55' : '#cfc6b4'
  const last = state.pieces.length ? state.pieces[state.pieces.length - 1] : null

  const rect = (cells: [number, number], pad: number) => {
    const [a, b] = cells
    const r = Math.floor(a / cols)
    const c = a % cols
    const vertical = b - a === cols
    return {
      x: c * CELL + pad,
      y: r * CELL + pad,
      width: (vertical ? CELL : 2 * CELL) - 2 * pad,
      height: (vertical ? 2 * CELL : CELL) - 2 * pad,
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Domineering')}
        description={t('Trò đặt domino tổ hợp: một bên chỉ đặt dọc, bên kia chỉ đặt ngang; ai hết chỗ đặt trước là thua. Bàn từ 4×4 tới 10×10.')}
      />
      <GameLayout
        board={
          <Section>
            <Stack spacing={1.5}>
              <StatusLine thinking={game.thinking} tone={winner ? 'success' : 'normal'}>
                {status}
              </StatusLine>
              <Box
                component="svg"
                viewBox={`0 0 ${cols * CELL} ${rows * CELL}`}
                role="grid"
                aria-label={t('Bàn Domineering {r}×{c}', { r: rows, c: cols })}
                {...cursor.bind}
                onPointerLeave={() => setHover(-1)}
                sx={{
                  width: '100%',
                  maxWidth: cols >= rows ? 640 : 640 * (cols / rows),
                  mx: 'auto',
                  display: 'block',
                  touchAction: 'manipulation',
                  outline: 'none',
                  borderRadius: 1,
                  '&:focus-visible': { boxShadow: (th) => `0 0 0 3px ${(th.vars ?? th).palette.primary.main}` },
                  '& .pop': { animation: `${pop} 200ms ease-out`, transformBox: 'fill-box', transformOrigin: 'center' },
                  '@media (prefers-reduced-motion: reduce)': { '& .pop': { animation: 'none' } },
                }}
              >
                {state.board.map((_, i) => {
                  const r = Math.floor(i / cols)
                  const c = i % cols
                  return (
                    <rect
                      key={i}
                      role="gridcell"
                      aria-label={`${String.fromCharCode(65 + c)}${r + 1}: ${state.board[i] ? t('đã có quân') : t('trống')}`}
                      x={c * CELL}
                      y={r * CELL}
                      width={CELL}
                      height={CELL}
                      onClick={() => tryPlay(i)}
                      onPointerEnter={() => setHover(i)}
                      style={{ fill: empty, stroke: grid, strokeWidth: 3, cursor: game.humanTurn ? 'pointer' : 'default' }}
                    />
                  )
                })}
                {state.pieces.map((p, k) => {
                  const cells = cellsOf(cfg, p.side, p.at)
                  if (!cells) return null
                  const isLast = k === state.pieces.length - 1
                  return (
                    <rect
                      key={`${p.side}-${p.at}`}
                      className={isLast ? 'pop' : undefined}
                      {...rect(cells, 8)}
                      rx={16}
                      style={{
                        fill: colors[p.side],
                        stroke: isLast ? '#ffd54a' : 'rgba(0,0,0,0.25)',
                        strokeWidth: isLast ? 6 : 3,
                        pointerEvents: 'none',
                      }}
                    />
                  )
                })}
                {preview && (
                  <rect
                    {...rect(preview, 10)}
                    rx={16}
                    style={{ fill: colors[state.turn], opacity: 0.35, pointerEvents: 'none', stroke: colors[state.turn], strokeWidth: 4, strokeDasharray: '14 10' }}
                  />
                )}
                {cursor.cursor >= 0 && (
                  <rect
                    x={(cursor.cursor % cols) * CELL + 4}
                    y={Math.floor(cursor.cursor / cols) * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={8}
                    style={{ fill: 'none', stroke: dark ? '#ffd54a' : '#9a5200', strokeWidth: 6, pointerEvents: 'none' }}
                  />
                )}
              </Box>
              <StatGrid
                min={130}
                items={[
                  { label: t('Chỗ đặt còn — {side}', { side: who('v') }), value: vMoves, primary: !winner && state.turn === 'v' },
                  { label: t('Chỗ đặt còn — {side}', { side: who('h') }), value: hMoves, primary: !winner && state.turn === 'h' },
                  { label: t('Đã đặt'), value: state.pieces.length, hint: last ? sideName(last.side) : undefined },
                ]}
              />
            </Stack>
          </Section>
        }
        side={
          <>
            <Section title={t('Ván đấu')}>
              <Stack spacing={2.5}>
                <GameActions game={game} />
                <GameSettings game={game} sides={[t('Bên đi trước ({side})', { side: sideName(sideOf(0)) }), t('Bên đi sau ({side})', { side: sideName(sideOf(1)) })]}>
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
                    <TextField
                      select
                      size="small"
                      label={t('Số hàng')}
                      value={game.next.rows}
                      onChange={(e) => game.setNext({ ...game.next, rows: Number(e.target.value) })}
                      sx={{ minWidth: 100 }}
                    >
                      {DOM_SIZES.map((s) => (
                        <MenuItem key={s} value={s}>
                          {s}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      size="small"
                      label={t('Số cột')}
                      value={game.next.cols}
                      onChange={(e) => game.setNext({ ...game.next, cols: Number(e.target.value) })}
                      sx={{ minWidth: 100 }}
                    >
                      {DOM_SIZES.map((s) => (
                        <MenuItem key={s} value={s}>
                          {s}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      size="small"
                      label={t('Đi trước')}
                      value={game.next.first}
                      onChange={(e) => game.setNext({ ...game.next, first: e.target.value === 'h' ? 'h' : 'v' })}
                      sx={{ minWidth: 130 }}
                    >
                      <MenuItem value="v">{t('Dọc')}</MenuItem>
                      <MenuItem value="h">{t('Ngang')}</MenuItem>
                    </TextField>
                  </Stack>
                </GameSettings>
                {game.aiError && <Typography color="error">{game.aiError}</Typography>}
              </Stack>
            </Section>
            <RulesSection>
              <Typography>
                {t('Hai bên lần lượt đặt một quân domino phủ đúng hai ô trống kề nhau. Bên Dọc chỉ được đặt theo chiều dọc, bên Ngang chỉ được đặt theo chiều ngang. Quân đã đặt không di chuyển.')}
              </Typography>
              <ul>
                <li>{t('Đến lượt mà không còn chỗ đặt quân theo hướng của mình thì thua — người đặt được quân cuối cùng thắng. Ván không bao giờ hoà.')}</li>
                <li>{t('Mẹo: tạo các "chỗ an toàn" chỉ mình đặt được (đối phương không thể chen vào), đồng thời đặt quân để chặn càng nhiều chỗ của đối phương càng tốt.')}</li>
                <li>{t('Trên bàn nhỏ (4×4 tới 6×6) máy ở mức khó thường tính được tới hết ván.')}</li>
                <li>{t('Điều khiển: bấm hoặc chạm vào ô — quân sẽ bắt đầu từ ô đó (hoặc lùi lại nếu không vừa); bóng mờ cho biết quân sẽ nằm ở đâu. Bàn phím: phím mũi tên để chọn ô, Enter để đặt.')}</li>
              </ul>
            </RulesSection>
          </>
        }
      />
    </Stack>
  )
}
