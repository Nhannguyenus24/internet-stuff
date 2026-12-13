import { useMemo } from 'react'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { GameActions, GameLayout, GameSettings, RulesSection, StatusLine } from './shared.tsx'
import { applyReversi, countDiscs, DEFAULT_REVERSI, flipsAt, geometry, initialReversi, reversiMoves, reversiWinner, sanitizeReversi, type ReversiConfig, type ReversiState } from './reversi.ts'
import { useDark, useGame, useGridCursor, useStoredFlag, useWinCelebration, type GameSpec } from './game.ts'

const spec: GameSpec<ReversiConfig, ReversiState> = {
  storageKey: 'game-reversi',
  game: 'reversi',
  defaultCfg: DEFAULT_REVERSI,
  sanitize: sanitizeReversi,
  init: initialReversi,
  apply: applyReversi,
  side: (s) => (s.turn ? s.turn - 1 : -1),
}

const flipAnim = keyframes`
  0% { transform: scaleX(1); }
  50% { transform: scaleX(0.05); }
  100% { transform: scaleX(1); }
`
const dropAnim = keyframes`
  0% { transform: scale(0.3); opacity: 0.4; }
  100% { transform: scale(1); opacity: 1; }
`

const CELL = 100

export default function ReversiPage() {
  const game = useGame(spec)
  const { state, states, cfg, settings } = game
  const dark = useDark()
  const [hints, setHints] = useStoredFlag('game-reversi-hints', true)
  const n = cfg.size
  const legal = useMemo(() => new Set(reversiMoves(state)), [state])
  const prev = states.length > 1 ? states[states.length - 2] : null
  const flipped = useMemo(() => {
    if (!prev || state.last < 0) return new Set<number>()
    return new Set(flipsAt(prev.board, geometry(n), state.last, prev.turn))
  }, [prev, state, n])
  const [black, white] = countDiscs(state.board)
  const winner = game.over ? reversiWinner(state) : null

  const names = [t('Đen'), t('Trắng')]
  const who = (p: 1 | 2) => {
    if (settings.mode === 'pvp') return names[p - 1]
    return p - 1 === settings.human ? t('{side} (bạn)', { side: names[p - 1] }) : t('{side} (máy)', { side: names[p - 1] })
  }
  useWinCelebration(game.over, !!winner && (settings.mode === 'pvp' || winner - 1 === settings.human))

  const tryPlay = (i: number) => {
    if (game.humanTurn && legal.has(i)) game.play(i)
  }
  const cursor = useGridCursor(n, n, tryPlay)

  let status: string
  if (game.over) {
    status =
      winner === 0
        ? t('Hoà {b}–{w}!', { b: black, w: white })
        : t('{name} thắng {b}–{w}!', { name: who(winner as 1 | 2), b: black, w: white })
  } else if (game.thinking) status = t('Máy đang nghĩ…')
  else status = t('Lượt của {name}', { name: who(state.turn as 1 | 2) })
  const passNote =
    !game.over && state.passed
      ? t('{name} không còn nước hợp lệ nên phải bỏ lượt.', { name: names[state.passed - 1] })
      : ''
  const opening = cfg.opening === 'free' && geometry(n).center.some((i) => state.board[i] === 0)

  const boardColor = dark ? '#2e5b3e' : '#3c7a50'
  const lineColor = dark ? '#1d3b28' : '#285a38'
  const center = geometry(n).center

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Cờ lật (Reversi)')}
        description={t('Kẹp quân đối phương giữa hai quân mình để lật màu. Chơi với máy 3 mức hoặc hai người, bàn 6×6, 8×8, 10×10, có biến thể lật ngược.')}
      />
      <GameLayout
        board={
          <Section>
            <Stack spacing={1.5}>
              <StatusLine thinking={game.thinking} tone={game.over ? 'success' : 'normal'}>
                {status}
              </StatusLine>
              {(passNote || opening) && (
                <Typography variant="body2" color="text.secondary">
                  {passNote || t('Khai cuộc tự do: hai bên lần lượt đặt quân vào 4 ô giữa bàn (không lật).')}
                </Typography>
              )}
              <Box
                component="svg"
                viewBox={`0 0 ${n * CELL} ${n * CELL}`}
                role="grid"
                aria-label={t('Bàn cờ lật {n}×{n}', { n })}
                {...cursor.bind}
                sx={{
                  width: '100%',
                  maxWidth: 640,
                  mx: 'auto',
                  display: 'block',
                  borderRadius: 1.5,
                  touchAction: 'manipulation',
                  outline: 'none',
                  '&:focus-visible': { boxShadow: (th) => `0 0 0 3px ${(th.vars ?? th).palette.primary.main}` },
                  '& .flip': { animation: `${flipAnim} 360ms ease-in-out`, transformBox: 'fill-box', transformOrigin: 'center' },
                  '& .drop': { animation: `${dropAnim} 220ms ease-out`, transformBox: 'fill-box', transformOrigin: 'center' },
                  '@media (prefers-reduced-motion: reduce)': { '& .flip, & .drop': { animation: 'none' } },
                }}
              >
                <rect width={n * CELL} height={n * CELL} style={{ fill: boardColor }} />
                {Array.from({ length: n + 1 }, (_, k) => (
                  <g key={k} style={{ stroke: lineColor, strokeWidth: 3 }}>
                    <line x1={k * CELL} y1={0} x2={k * CELL} y2={n * CELL} />
                    <line x1={0} y1={k * CELL} x2={n * CELL} y2={k * CELL} />
                  </g>
                ))}
                {n >= 8 &&
                  [
                    [2, 2],
                    [2, n - 2],
                    [n - 2, 2],
                    [n - 2, n - 2],
                  ].map(([r, c]) => <circle key={`${r}-${c}`} cx={c * CELL} cy={r * CELL} r={7} style={{ fill: lineColor }} />)}
                {state.board.map((v, i) => {
                  const r = Math.floor(i / n)
                  const c = i % n
                  const cx = c * CELL + CELL / 2
                  const cy = r * CELL + CELL / 2
                  const canMove = game.humanTurn && legal.has(i)
                  return (
                    <g
                      key={i}
                      role="gridcell"
                      aria-label={`${String.fromCharCode(65 + c)}${r + 1}: ${v === 1 ? names[0] : v === 2 ? names[1] : canMove ? t('đi được') : t('trống')}`}
                      onClick={() => tryPlay(i)}
                      style={{ cursor: canMove ? 'pointer' : 'default' }}
                    >
                      <rect x={c * CELL} y={r * CELL} width={CELL} height={CELL} style={{ fill: 'transparent' }} />
                      {opening && v === 0 && center.includes(i) && (
                        <rect x={c * CELL + 8} y={r * CELL + 8} width={CELL - 16} height={CELL - 16} rx={10} style={{ fill: 'rgba(255,255,255,0.12)' }} />
                      )}
                      {v !== 0 && (
                        <circle
                          key={`${i}-${v}`}
                          className={flipped.has(i) ? 'flip' : i === state.last ? 'drop' : undefined}
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.4}
                          style={{
                            fill: v === 1 ? '#1c1d20' : '#f4f3ef',
                            stroke: v === 1 ? '#000' : '#9a9a94',
                            strokeWidth: 3,
                          }}
                        />
                      )}
                      {v !== 0 && i === state.last && <circle cx={cx} cy={cy} r={8} style={{ fill: '#e0533d' }} />}
                      {v === 0 && canMove && hints && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.12}
                          style={{ fill: state.turn === 1 ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.6)' }}
                        />
                      )}
                    </g>
                  )
                })}
                {cursor.cursor >= 0 && (
                  <rect
                    x={(cursor.cursor % n) * CELL + 4}
                    y={Math.floor(cursor.cursor / n) * CELL + 4}
                    width={CELL - 8}
                    height={CELL - 8}
                    rx={8}
                    style={{ fill: 'none', stroke: '#ffd54a', strokeWidth: 6 }}
                  />
                )}
              </Box>
              <StatGrid
                min={120}
                items={[
                  { label: who(1), value: black, primary: !game.over && state.turn === 1 },
                  { label: who(2), value: white, primary: !game.over && state.turn === 2 },
                  { label: t('Ô trống'), value: n * n - black - white },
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
                <GameSettings game={game} sides={[t('Đen (đi trước)'), t('Trắng (đi sau)')]}>
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
                    <TextField
                      select
                      size="small"
                      label={t('Bàn cờ')}
                      value={game.next.size}
                      onChange={(e) => game.setNext({ ...game.next, size: Number(e.target.value) as ReversiConfig['size'] })}
                      sx={{ minWidth: 120 }}
                    >
                      {[6, 8, 10].map((s) => (
                        <MenuItem key={s} value={s}>
                          {s}×{s}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      size="small"
                      label={t('Khai cuộc')}
                      value={game.next.opening}
                      onChange={(e) => game.setNext({ ...game.next, opening: e.target.value === 'free' ? 'free' : 'standard' })}
                      sx={{ minWidth: 200 }}
                    >
                      <MenuItem value="standard">{t('Chuẩn (4 quân xếp sẵn)')}</MenuItem>
                      <MenuItem value="free">{t('Tự đặt 4 quân đầu')}</MenuItem>
                    </TextField>
                  </Stack>
                  <FormControlLabel
                    control={<Switch checked={game.next.anti} onChange={(e) => game.setNext({ ...game.next, anti: e.target.checked })} />}
                    label={t('Lật ngược: ít quân hơn thì thắng')}
                  />
                  <FormControlLabel
                    control={<Switch checked={hints} onChange={(e) => setHints(e.target.checked)} />}
                    label={t('Gợi ý nước đi được')}
                  />
                </GameSettings>
                {game.aiError && <Typography color="error">{game.aiError}</Typography>}
              </Stack>
            </Section>
            <RulesSection>
              <Typography>
                {t('Hai bên Đen và Trắng lần lượt đặt quân, Đen đi trước. Nước đi hợp lệ phải kẹp ít nhất một dãy quân đối phương (ngang, dọc hoặc chéo) giữa quân vừa đặt và một quân mình có sẵn; mọi quân bị kẹp đổi sang màu của bạn.')}
              </Typography>
              <ul>
                <li>{t('Không có nước hợp lệ thì phải bỏ lượt; khi cả hai bên đều hết nước, ván kết thúc và đếm quân.')}</li>
                <li>{t('Luật thường: bên nhiều quân hơn thắng. Lật ngược: bên ít quân hơn thắng.')}</li>
                <li>{t('Khai cuộc chuẩn: 4 quân đặt chéo sẵn giữa bàn. Tự đặt: 4 nước đầu tiên (mỗi bên 2 nước) lần lượt đặt vào 4 ô giữa, chưa lật quân.')}</li>
                <li>{t('Mẹo: góc không bao giờ bị lật lại nên rất quý; tránh đi vào ô sát góc khi góc còn trống. Giữ cho đối phương ít nước đi thường quan trọng hơn ăn nhiều quân sớm.')}</li>
                <li>{t('Điều khiển: bấm hoặc chạm vào ô; dùng phím mũi tên để di chuyển và Enter để đặt quân. Chấm nhỏ là các ô đi được.')}</li>
              </ul>
            </RulesSection>
          </>
        }
      />
    </Stack>
  )
}
