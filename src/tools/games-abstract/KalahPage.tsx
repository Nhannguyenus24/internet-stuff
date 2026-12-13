import { useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { prefersReducedMotion } from '../random/celebrate.ts'
import { GameActions, GameLayout, GameSettings, RulesSection, StatusLine } from './shared.tsx'
import { applyKalah, DEFAULT_KALAH, initialKalah, kalahMoves, kalahWinner, pitsOf, sanitizeKalah, sowKalah, STORE, type KalahConfig, type KalahState, type SowResult } from './kalah.ts'
import { useDark, useGame, useWinCelebration, type GameSpec } from './game.ts'

const spec: GameSpec<KalahConfig, KalahState> = {
  storageKey: 'game-kalah',
  game: 'kalah',
  defaultCfg: DEFAULT_KALAH,
  sanitize: sanitizeKalah,
  init: initialKalah,
  apply: applyKalah,
  side: (s) => s.turn,
}

interface Anim {
  /** Số nước đi sau khi nước đang diễn hoàn tất — lệch thì huỷ hiệu ứng (người chơi đã đi lại / ván mới) */
  len: number
  base: number[]
  from: number
  path: number[]
  step: number
  result: SowResult
}

const STEP_MS = 170

/** Vị trí các hạt trong ô: rải theo vòng xoắn, cố định theo số thứ tự để hạt không nhảy lung tung. */
function seedPos(k: number): [number, number] {
  if (k === 0) return [50, 50]
  const a = k * 2.399963
  const rr = 11 * Math.sqrt(k)
  return [50 + rr * Math.cos(a), 50 + rr * Math.sin(a)]
}

const SEED_COLORS = ['#d9822b', '#4a90c2', '#5aa469', '#c25b8f', '#c9a227', '#8a6fd1']

function Seeds({ count, big }: { count: number; big?: boolean }) {
  const shown = Math.min(count, big ? 22 : 14)
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden style={{ position: 'absolute', inset: 0 }}>
      {Array.from({ length: shown }, (_, k) => {
        const [x, y] = seedPos(k)
        return <circle key={k} cx={x} cy={y} r={7.5} style={{ fill: SEED_COLORS[k % SEED_COLORS.length], stroke: 'rgba(0,0,0,0.35)', strokeWidth: 1.5 }} />
      })}
    </svg>
  )
}

export default function KalahPage() {
  const [anim, setAnim] = useState<Anim | null>(null)
  const lenRef = useRef(0)
  const game = useGame(spec, {
    paused: !!anim,
    onMove: (prev, move) => {
      const r = sowKalah(prev, move)
      if (!r || prefersReducedMotion()) return
      const base = prev.pits.slice()
      base[move] = 0
      setAnim({ len: lenRef.current + 1, base, from: move, path: r.path, step: 0, result: r })
    },
  })
  const { state, states, settings, cfg } = game
  useEffect(() => {
    lenRef.current = game.moves.length
  })
  const dark = useDark()

  const live = anim && anim.len === game.moves.length ? anim : null
  // Đi lại / ván mới giữa lúc đang rải hạt thì bỏ hiệu ứng ngay.
  const controls = {
    ...game,
    undo: () => {
      setAnim(null)
      game.undo()
    },
    newGame: () => {
      setAnim(null)
      game.newGame()
    },
    restart: () => {
      setAnim(null)
      game.restart()
    },
  }
  useEffect(() => {
    if (!anim) return
    const done = anim.step >= anim.path.length
    const extra = anim.result.capture || anim.result.sweep ? 650 : 120
    const id = setTimeout(() => (done ? setAnim(null) : setAnim({ ...anim, step: anim.step + 1 })), done ? extra : STEP_MS)
    return () => clearTimeout(id)
  }, [anim])

  const display = useMemo(() => {
    if (!live) return state.pits
    if (live.step >= live.path.length) return state.pits
    const p = live.base.slice()
    for (let k = 0; k < live.step; k++) p[live.path[k]]++
    return p
  }, [live, state])
  const active = live && live.step > 0 && live.step <= live.path.length ? live.path[live.step - 1] : -1
  const captured = live && live.step >= live.path.length && live.result.capture ? [live.result.capture.pit, live.result.capture.opposite] : []

  const lastInfo = useMemo(() => {
    if (states.length < 2) return null
    return sowKalah(states[states.length - 2], game.moves[game.moves.length - 1])
  }, [states, game.moves])

  const bottom: 0 | 1 = settings.mode === 'ai' ? settings.human : 0
  const top = (1 - bottom) as 0 | 1
  const names = settings.mode === 'ai'
    ? settings.human === 0
      ? [t('Bạn'), t('Máy')]
      : [t('Máy'), t('Bạn')]
    : [t('Người 1'), t('Người 2')]
  const legal = new Set(kalahMoves(state))
  const winner = game.over ? kalahWinner(state) : null
  useWinCelebration(game.over && !live, winner !== null && winner >= 0 && (settings.mode === 'pvp' || winner === settings.human))

  const animating = !!live
  let status: string
  if (game.over && !animating) {
    status =
      winner === -1
        ? t('Hoà {a}–{b}!', { a: state.pits[6], b: state.pits[13] })
        : t('{name} thắng {a}–{b}!', {
            name: names[winner as 0 | 1],
            a: Math.max(state.pits[6], state.pits[13]),
            b: Math.min(state.pits[6], state.pits[13]),
          })
  } else if (animating) status = t('Đang rải hạt…')
  else if (game.thinking) status = t('Máy đang nghĩ…')
  else status = t('Lượt của {name}', { name: names[state.turn as 0 | 1] })

  let note = ''
  if (lastInfo && !animating) {
    if (lastInfo.sweep) note = t('Một bên đã hết hạt: hạt còn lại được dồn về kho của bên đó.')
    else if (lastInfo.capture) note = t('Hạt cuối rơi vào ô trống — ăn {n} hạt!', { n: lastInfo.capture.amount })
    else if (lastInfo.extraTurn) note = t('Hạt cuối rơi vào kho — được đi thêm lượt!')
  }

  const boardBg = dark ? '#4a3a2a' : '#c89a64'
  const pitBg = dark ? '#2f2419' : '#9c7040'
  const canPlay = game.humanTurn && !animating

  const pit = (i: number, row: 'top' | 'bottom') => {
    const owner = i <= 5 ? 0 : 1
    const playable = canPlay && legal.has(i) && owner === state.turn
    const count = display[i]
    const highlight = i === active || captured.includes(i) || (live && i === live.from && live.step === 0)
    return (
      <ButtonBase
        key={i}
        disabled={!playable}
        onClick={() => game.play(i)}
        aria-label={t('Ô {n} của {name}: {count} hạt', { n: (owner === 0 ? i : i - 7) + 1, name: names[owner], count })}
        sx={{
          position: 'relative',
          gridRow: row === 'top' ? 1 : 2,
          aspectRatio: '1',
          width: '100%',
          borderRadius: '50%',
          bgcolor: pitBg,
          boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.45)',
          outline: highlight ? '3px solid #ffd54a' : playable ? '2px solid rgba(255,255,255,0.55)' : 'none',
          outlineOffset: 2,
          transition: 'transform 120ms',
          cursor: playable ? 'pointer' : 'default',
          '&:hover': playable ? { transform: 'scale(1.05)' } : undefined,
          '&.Mui-focusVisible': { outline: '4px solid #ffd54a' },
        }}
      >
        <Seeds count={count} />
        <Typography
          component="span"
          sx={{
            position: 'absolute',
            [row === 'top' ? 'top' : 'bottom']: { xs: -22, sm: -26 },
            left: 0,
            right: 0,
            textAlign: 'center',
            fontWeight: 800,
            fontSize: { xs: '0.85rem', sm: '1rem' },
            color: '#fff',
            textShadow: '0 1px 2px rgba(0,0,0,0.7)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {count}
        </Typography>
      </ButtonBase>
    )
  }

  const store = (player: 0 | 1) => (
    <Box
      role="img"
      aria-label={t('Kho của {name}: {count} hạt', { name: names[player], count: display[STORE[player]] })}
      sx={{
        position: 'relative',
        gridRow: '1 / span 2',
        borderRadius: 999,
        bgcolor: pitBg,
        boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.5)',
        minHeight: { xs: 120, sm: 170 },
        outline: active === STORE[player] ? '3px solid #ffd54a' : 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Box sx={{ position: 'absolute', inset: '10% 0' }}>
        <Seeds count={display[STORE[player]]} big />
      </Box>
      <Typography sx={{ position: 'relative', fontWeight: 800, fontSize: { xs: '1.1rem', sm: '1.5rem' }, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
        {display[STORE[player]]}
      </Typography>
    </Box>
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kalah (Mancala)')}
        description={t('Trò rải hạt cổ điển: bốc hạt trong một ô, rải lần lượt từng hạt, gom nhiều hạt nhất vào kho. Chơi với máy hoặc hai người.')}
      />
      <GameLayout
        board={
          <Section>
            <Stack spacing={1.5}>
              <StatusLine thinking={game.thinking} tone={game.over && !animating ? 'success' : 'normal'}>
                {status}
              </StatusLine>
              <Typography variant="body2" color="text.secondary" sx={{ minHeight: '1.5em' }}>
                {note}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                ↑ {names[top]}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1.1fr) repeat(6, minmax(0, 1fr)) minmax(0, 1.1fr)',
                  gridTemplateRows: 'auto auto',
                  columnGap: { xs: 0.75, sm: 1.5 },
                  rowGap: { xs: 4, sm: 5 },
                  p: { xs: 1, sm: 2 },
                  py: { xs: 4, sm: 5 },
                  bgcolor: boardBg,
                  borderRadius: 4,
                  boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.18)',
                }}
              >
                {store(top)}
                {pitsOf(top)
                  .slice()
                  .reverse()
                  .map((i) => pit(i, 'top'))}
                <Box sx={{ gridColumn: 8, gridRow: '1 / span 2', display: 'grid' }}>{store(bottom)}</Box>
                {pitsOf(bottom).map((i) => pit(i, 'bottom'))}
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                ↓ {names[bottom]} · {t('rải hạt ngược chiều kim đồng hồ')}
              </Typography>
              <StatGrid
                min={120}
                items={[
                  { label: names[0], value: state.pits[6], primary: !game.over && state.turn === 0 },
                  { label: names[1], value: state.pits[13], primary: !game.over && state.turn === 1 },
                  { label: t('Hạt trên bàn'), value: 12 * cfg.seeds - state.pits[6] - state.pits[13] },
                ]}
              />
            </Stack>
          </Section>
        }
        side={
          <>
            <Section title={t('Ván đấu')}>
              <Stack spacing={2.5}>
                <GameActions game={controls} />
                <GameSettings game={game} sides={[t('Đi trước'), t('Đi sau')]}>
                  <TextField
                    select
                    size="small"
                    label={t('Số hạt mỗi ô')}
                    value={game.next.seeds}
                    onChange={(e) => game.setNext({ ...game.next, seeds: Number(e.target.value) as KalahConfig['seeds'] })}
                    sx={{ maxWidth: 200 }}
                  >
                    {[4, 5, 6].map((s) => (
                      <MenuItem key={s} value={s}>
                        {t('{n} hạt', { n: s })}
                      </MenuItem>
                    ))}
                  </TextField>
                  <FormControlLabel
                    control={
                      <Switch checked={game.next.emptyCapture} onChange={(e) => game.setNext({ ...game.next, emptyCapture: e.target.checked })} />
                    }
                    label={t('Vẫn ăn khi ô đối diện trống')}
                  />
                </GameSettings>
                {game.aiError && <Typography color="error">{game.aiError}</Typography>}
              </Stack>
            </Section>
            <RulesSection>
              <Typography>
                {t('Mỗi bên có 6 ô ở phía mình và một kho lớn ở bên phải. Đến lượt, bạn bốc hết hạt trong một ô của mình rồi rải lần lượt mỗi ô một hạt theo chiều ngược kim đồng hồ, kể cả vào kho của mình nhưng bỏ qua kho đối phương.')}
              </Typography>
              <ul>
                <li>{t('Hạt cuối cùng rơi vào kho của mình: được đi thêm một lượt.')}</li>
                <li>{t('Hạt cuối cùng rơi vào một ô trống bên mình: ăn hạt đó cùng toàn bộ hạt ở ô đối diện, cất vào kho. Mặc định nếu ô đối diện trống thì không ăn; bật tuỳ chọn để vẫn cất hạt đó vào kho.')}</li>
                <li>{t('Khi một bên không còn hạt nào trong 6 ô, ván kết thúc; hạt còn lại của bên kia được dồn vào kho của họ. Bên có nhiều hạt trong kho hơn thắng.')}</li>
                <li>{t('Mẹo: tìm nước có hạt cuối rơi đúng kho để đi liền nhiều lượt, và để ý ô trống của đối phương đối diện ô nhiều hạt của mình.')}</li>
                <li>{t('Điều khiển: bấm hoặc chạm vào ô để đi; dùng Tab để chọn ô và Enter để đi bằng bàn phím.')}</li>
              </ul>
            </RulesSection>
          </>
        }
      />
    </Stack>
  )
}
