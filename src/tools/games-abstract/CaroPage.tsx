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
import { applyCaro, DEFAULT_CARO, initialCaro, sanitizeCaro, WIN_CAPTURES, type CaroConfig, type CaroRule, type CaroState } from './caro.ts'
import { useDark, useGame, useGridCursor, useWinCelebration, type GameSpec } from './game.ts'

const spec: GameSpec<CaroConfig, CaroState> = {
  storageKey: 'game-caro-capture',
  game: 'caro',
  defaultCfg: DEFAULT_CARO,
  sanitize: sanitizeCaro,
  init: initialCaro,
  apply: applyCaro,
  side: (s) => (s.turn ? s.turn - 1 : -1),
}

const CELL = 100
const pop = keyframes`
  0% { transform: scale(0.4); opacity: 0.2; }
  100% { transform: scale(1); opacity: 1; }
`
const vanish = keyframes`
  0% { opacity: 0.9; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.3); }
`

const RULE_LABEL: Record<CaroRule, string> = {
  free: t('Tự do: 5 quân liền trở lên'),
  exact: t('Đúng 5 quân (6 quân không tính)'),
  vn: t('Luật Việt Nam: chặn hai đầu không tính'),
}

function Mark({ p, cx, cy, color, className }: { p: number; cx: number; cy: number; color: string; className?: string }) {
  const s = CELL * 0.3
  if (p === 1) {
    return (
      <g className={className} style={{ stroke: color, strokeWidth: 13, strokeLinecap: 'round', pointerEvents: 'none' }}>
        <line x1={cx - s} y1={cy - s} x2={cx + s} y2={cy + s} />
        <line x1={cx + s} y1={cy - s} x2={cx - s} y2={cy + s} />
      </g>
    )
  }
  return <circle className={className} cx={cx} cy={cy} r={s * 1.05} style={{ fill: 'none', stroke: color, strokeWidth: 12, pointerEvents: 'none' }} />
}

export default function CaroPage() {
  const game = useGame(spec)
  const { state, states, cfg, settings } = game
  const dark = useDark()
  const n = cfg.size
  const names = ['X', 'O']
  const who = (p: 1 | 2) => {
    if (settings.mode === 'pvp') return names[p - 1]
    return p - 1 === settings.human ? t('{side} (bạn)', { side: names[p - 1] }) : t('{side} (máy)', { side: names[p - 1] })
  }
  const winner = state.winner
  useWinCelebration(game.over, !!winner && (settings.mode === 'pvp' || winner - 1 === settings.human))

  const tryPlay = (i: number) => {
    if (game.humanTurn && state.board[i] === 0) game.play(i)
  }
  const cursor = useGridCursor(n, n, tryPlay)
  const lineSet = useMemo(() => new Set(state.line), [state.line])
  const prevBoard = states.length > 1 ? states[states.length - 2].board : null

  let status: string
  if (game.over) {
    if (!winner) status = t('Hoà — bàn cờ đã kín!')
    else if (state.line.length) status = t('{name} thắng với hàng {k} quân!', { name: who(winner), k: state.line.length })
    else status = t('{name} thắng nhờ bắt đủ {k} cặp!', { name: who(winner), k: WIN_CAPTURES })
  } else if (game.thinking) status = t('Máy đang nghĩ…')
  else status = t('Lượt của {name}', { name: who(state.turn as 1 | 2) })
  const note =
    state.captured.length && !game.over
      ? t('Vừa bắt {k} cặp quân!', { k: state.captured.length / 2 })
      : ''

  const colors = dark ? ['#ff8a80', '#82b1ff'] : ['#c62828', '#1b5fa8']
  const paper = dark ? '#262b31' : '#fbf8f1'
  const grid = dark ? '#434a53' : '#d5ccb8'
  const lastBg = dark ? 'rgba(255,213,74,0.18)' : 'rgba(255,193,7,0.28)'
  const winBg = dark ? 'rgba(102,187,106,0.35)' : 'rgba(76,175,80,0.3)'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Caro bắt quân')}
        description={t('Cờ caro (gomoku) 15×15 hoặc 19×19: xếp 5 quân thành hàng để thắng, chọn luật tự do, đúng 5, luật chặn hai đầu, và tuỳ chọn bắt quân kẹp đôi. Chơi với máy hoặc hai người.')}
      />
      <GameLayout
        board={
          <Section>
            <Stack spacing={1.5}>
              <StatusLine thinking={game.thinking} tone={game.over && winner ? 'success' : 'normal'}>
                {status}
              </StatusLine>
              {note && (
                <Typography variant="body2" color="text.secondary">
                  {note}
                </Typography>
              )}
              <Box
                component="svg"
                viewBox={`0 0 ${n * CELL} ${n * CELL}`}
                role="grid"
                aria-label={t('Bàn caro {n}×{n}', { n })}
                {...cursor.bind}
                sx={{
                  width: '100%',
                  maxWidth: 720,
                  mx: 'auto',
                  display: 'block',
                  touchAction: 'manipulation',
                  outline: 'none',
                  borderRadius: 1,
                  '&:focus-visible': { boxShadow: (th) => `0 0 0 3px ${(th.vars ?? th).palette.primary.main}` },
                  '& .pop': { animation: `${pop} 180ms ease-out`, transformBox: 'fill-box', transformOrigin: 'center' },
                  '& .vanish': { animation: `${vanish} 700ms ease-in forwards`, transformBox: 'fill-box', transformOrigin: 'center' },
                  '@media (prefers-reduced-motion: reduce)': { '& .pop': { animation: 'none' }, '& .vanish': { animation: 'none', opacity: 0 } },
                }}
              >
                <rect width={n * CELL} height={n * CELL} style={{ fill: paper }} />
                {state.board.map((v, i) => {
                  const r = Math.floor(i / n)
                  const c = i % n
                  const bg = lineSet.has(i) ? winBg : i === state.last ? lastBg : 'transparent'
                  return (
                    <g key={i} role="gridcell" aria-label={`${String.fromCharCode(65 + c)}${r + 1}: ${v ? names[v - 1] : t('trống')}`} onClick={() => tryPlay(i)}>
                      <rect
                        x={c * CELL}
                        y={r * CELL}
                        width={CELL}
                        height={CELL}
                        style={{ fill: bg, stroke: grid, strokeWidth: 3, cursor: game.humanTurn && !v ? 'pointer' : 'default' }}
                      />
                      {v !== 0 && (
                        <Mark key={`${i}-${v}`} p={v} cx={c * CELL + CELL / 2} cy={r * CELL + CELL / 2} color={colors[v - 1]} className={i === state.last ? 'pop' : undefined} />
                      )}
                    </g>
                  )
                })}
                {prevBoard &&
                  state.captured.map((i) => (
                    <Mark
                      key={`cap-${states.length}-${i}`}
                      p={prevBoard[i]}
                      cx={(i % n) * CELL + CELL / 2}
                      cy={Math.floor(i / n) * CELL + CELL / 2}
                      color={colors[prevBoard[i] - 1]}
                      className="vanish"
                    />
                  ))}
                {cursor.cursor >= 0 && (
                  <rect
                    x={(cursor.cursor % n) * CELL + 5}
                    y={Math.floor(cursor.cursor / n) * CELL + 5}
                    width={CELL - 10}
                    height={CELL - 10}
                    rx={10}
                    style={{ fill: 'none', stroke: dark ? '#ffd54a' : '#9a5200', strokeWidth: 8, pointerEvents: 'none' }}
                  />
                )}
              </Box>
              <StatGrid
                min={120}
                items={[
                  {
                    label: who(1),
                    value: cfg.capture ? `${state.caps[0]}/${WIN_CAPTURES}` : '—',
                    hint: cfg.capture ? t('cặp đã bắt') : undefined,
                    primary: !game.over && state.turn === 1,
                  },
                  {
                    label: who(2),
                    value: cfg.capture ? `${state.caps[1]}/${WIN_CAPTURES}` : '—',
                    hint: cfg.capture ? t('cặp đã bắt') : undefined,
                    primary: !game.over && state.turn === 2,
                  },
                  { label: t('Số nước'), value: game.moves.length },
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
                <GameSettings game={game} sides={[t('X (đi trước)'), t('O (đi sau)')]}>
                  <TextField
                    select
                    size="small"
                    label={t('Bàn cờ')}
                    value={game.next.size}
                    onChange={(e) => game.setNext({ ...game.next, size: Number(e.target.value) === 19 ? 19 : 15 })}
                    sx={{ maxWidth: 160 }}
                  >
                    <MenuItem value={15}>15×15</MenuItem>
                    <MenuItem value={19}>19×19</MenuItem>
                  </TextField>
                  <TextField
                    select
                    size="small"
                    label={t('Luật thắng')}
                    value={game.next.rule}
                    onChange={(e) => game.setNext({ ...game.next, rule: e.target.value as CaroRule })}
                  >
                    {(['free', 'exact', 'vn'] as const).map((r) => (
                      <MenuItem key={r} value={r}>
                        {RULE_LABEL[r]}
                      </MenuItem>
                    ))}
                  </TextField>
                  <FormControlLabel
                    control={<Switch checked={game.next.capture} onChange={(e) => game.setNext({ ...game.next, capture: e.target.checked })} />}
                    label={t('Bắt quân: kẹp 2 quân, bắt đủ 5 cặp là thắng')}
                  />
                </GameSettings>
                {game.aiError && <Typography color="error">{game.aiError}</Typography>}
              </Stack>
            </Section>
            <RulesSection>
              <Typography>
                {t('Hai bên X và O lần lượt đánh một quân vào ô trống, X đi trước. Bên nào xếp được 5 quân liền nhau theo hàng ngang, dọc hoặc chéo trước thì thắng.')}
              </Typography>
              <ul>
                <li>{t('Tự do: hàng 5 quân trở lên đều thắng.')}</li>
                <li>{t('Đúng 5: chỉ hàng đúng 5 quân mới thắng, hàng 6 quân trở lên không tính.')}</li>
                <li>{t('Luật Việt Nam: hàng 5 quân bị quân đối phương chặn ở cả hai đầu thì không tính thắng (mép bàn không tính là bị chặn).')}</li>
                <li>{t('Bắt quân: khi bạn đặt quân sao cho đúng 2 quân đối phương nằm liền nhau bị kẹp giữa hai quân của bạn (ngang, dọc hoặc chéo), 2 quân đó bị nhấc khỏi bàn. Bắt đủ 5 cặp là thắng, kể cả khi chưa có hàng 5. Tự đặt quân vào giữa hai quân đối phương thì không bị bắt.')}</li>
                <li>{t('Mẹo: hàng 3 hai đầu trống và hàng 4 buộc đối phương phải chặn; tạo hai mối đe doạ cùng lúc (như 4–3 hoặc 3–3) là cách thắng phổ biến. Khi bật bắt quân, tránh để hai quân của mình nằm cạnh nhau với một đầu đã bị đối phương chặn.')}</li>
                <li>{t('Điều khiển: bấm hoặc chạm vào ô để đánh; dùng phím mũi tên để chọn ô và Enter để đánh. Trên điện thoại có thể chụm hai ngón để phóng to bàn 19×19.')}</li>
              </ul>
            </RulesSection>
          </>
        }
      />
    </Stack>
  )
}
