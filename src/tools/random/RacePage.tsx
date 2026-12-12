import { useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import SportsScoreIcon from '@mui/icons-material/SportsScore'
import SkipNextIcon from '@mui/icons-material/SkipNext'
import ReplayIcon from '@mui/icons-material/Replay'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { loadText, parseLines, saveText } from './lines.ts'
import { celebrate, PARTY_COLORS, prefersReducedMotion } from './celebrate.ts'
import { createRace, makeTracker, standings, type Race } from './race.ts'

const STORAGE_KEY = 'random-race-names'
const THEME_KEY = 'random-race-theme'
const MAX_RACERS = 100
const DEFAULT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khoa'].join('\n')

interface Theme {
  id: string
  emoji: string
  label: string
  lanes: [string, string]
  /** emoji gốc quay mặt sang trái → lật lại cho chạy sang phải */
  flip: boolean
}

// Hướng emoji khác nhau giữa các bộ font: đo trên Apple (ngựa, vịt, xe quay trái; người chạy, ốc, rùa quay phải).
// Font emoji của Google/Microsoft vẽ người chạy quay trái nên cần lật.
const IS_APPLE = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)

const THEMES: Theme[] = [
  { id: 'horse', emoji: '🏇', label: t('Đua ngựa'), lanes: ['#cfe8c4', '#bddfae'], flip: true },
  { id: 'duck', emoji: '🦆', label: t('Đua vịt'), lanes: ['#bfe4f8', '#a6d7f2'], flip: true },
  { id: 'car', emoji: '🏎️', label: t('Đua xe'), lanes: ['#dcdce2', '#cdcdd6'], flip: true },
  { id: 'runner', emoji: '🏃', label: t('Chạy bộ'), lanes: ['#f6cfae', '#f0bf96'], flip: !IS_APPLE },
  { id: 'snail', emoji: '🐌', label: t('Đua ốc sên'), lanes: ['#e5f3d3', '#d6ebbd'], flip: false },
  { id: 'turtle', emoji: '🐢', label: t('Đua rùa'), lanes: ['#f4e4c1', '#ecd6a6'], flip: false },
]

const DURATIONS = [10, 20, 40]
const MEDALS = ['🥇', '🥈', '🥉']

type Phase = 'idle' | 'countdown' | 'running' | 'done'

const gallop = keyframes`
  0%, 100% { transform: translateY(0) rotate(0); }
  25% { transform: translateY(-3px) rotate(-4deg); }
  75% { transform: translateY(1px) rotate(3deg); }
`
const zoom = keyframes`
  0% { transform: scale(2.2); opacity: 0; }
  30% { transform: scale(1); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0.9; }
`
const rise = keyframes`
  from { transform: scaleY(0); }
  to { transform: scaleY(1); }
`

const laneHeight = (n: number) => (n <= 8 ? 54 : n <= 20 ? 42 : n <= 40 ? 32 : 26)
const fmtSec = (ms: number) =>
  (ms / 1000).toLocaleString(locale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export default function RacePage() {
  const [text, setText] = useState(() => loadText(STORAGE_KEY, DEFAULT_NAMES))
  const [themeId, setThemeId] = useState(() => loadText(THEME_KEY, 'horse'))
  const [duration, setDuration] = useState(20)
  const [phase, setPhase] = useState<Phase>('idle')
  const [race, setRace] = useState<Race | null>(null)
  const [count, setCount] = useState(3)
  const [board, setBoard] = useState<number[]>([])
  const [finished, setFinished] = useState(0)
  const [comment, setComment] = useState('')

  useEffect(() => saveText(STORAGE_KEY, text), [text])
  useEffect(() => saveText(THEME_KEY, themeId), [themeId])

  const theme = THEMES.find((x) => x.id === themeId) ?? THEMES[0]
  const names = useMemo(() => [...new Set(parseLines(text))], [text])
  const tooMany = names.length > MAX_RACERS
  const canStart = names.length >= 2 && !tooMany && (phase === 'idle' || phase === 'done')

  // Tham chiếu tới từng tay đua để di chuyển trực tiếp mỗi khung hình (không render lại React 60 lần/giây)
  const sprites = useRef<(HTMLDivElement | null)[]>([])
  const trackRef = useRef<HTMLDivElement | null>(null)
  const trackWidth = useRef(0)
  const raf = useRef(0)
  const timers = useRef<number[]>([])
  const skipTo = useRef<number | null>(null)
  const arenaRef = useRef<HTMLDivElement | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)

  /** Cuộn tới một khu vực (sau khi React vẽ xong), mượt nếu người dùng không tắt chuyển động. */
  const scrollTo = (ref: { current: HTMLElement | null }, block: ScrollLogicalPosition) =>
    timers.current.push(
      window.setTimeout(
        () =>
          ref.current?.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block,
          }),
        60,
      ),
    )

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      trackWidth.current = el.clientWidth
    })
    ro.observe(el)
    trackWidth.current = el.clientWidth
    return () => ro.disconnect()
  }, [race])

  const clearAll = () => {
    cancelAnimationFrame(raf.current)
    timers.current.forEach((id) => clearTimeout(id))
    timers.current = []
  }
  useEffect(() => clearAll, [])

  const spriteSize = race ? Math.round(laneHeight(race.racers.length) * 0.78) : 40

  const place = (progress: readonly number[]) => {
    const travel = Math.max(0, trackWidth.current - spriteSize - 14)
    progress.forEach((p, i) => {
      const el = sprites.current[i]
      if (el) el.style.transform = `translateX(${(p * travel).toFixed(1)}px)`
    })
  }

  const run = (r: Race) => {
    const track = makeTracker(r)
    const t0 = performance.now()
    let lastBoard = 0
    let leader = -1
    let done = 0
    skipTo.current = null
    const step = (now: number) => {
      if (skipTo.current !== null) {
        skipTo.current = null
        // nhảy tới cuối: dịch mốc thời gian để mọi người về đích
        const ms = r.durationMs + 1
        const p = track(ms)
        place(p)
        finish(r, p, ms)
        return
      }
      const ms = now - t0
      const p = track(ms)
      place(p)
      const nowDone = r.racers.filter((x) => ms >= x.finishMs).length
      if (nowDone !== done) {
        if (done === 0 && nowDone > 0) {
          const first = r.racers.find((x) => x.rank === 1)!
          setComment(`🏁 ${t('{name} về nhất!', { name: first.name })}`)
        }
        done = nowDone
        setFinished(nowDone)
      }
      if (now - lastBoard > 150) {
        lastBoard = now
        const s = standings(r, p, ms)
        setBoard(s)
        if (done === 0 && s[0] !== leader) {
          leader = s[0]
          if (ms > 600) setComment(`🔥 ${t('{name} đang dẫn đầu!', { name: r.racers[leader].name })}`)
        }
      }
      if (ms >= r.durationMs + 250) finish(r, p, ms)
      else raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }

  const finish = (r: Race, p: readonly number[], ms: number) => {
    setBoard(standings(r, p, ms))
    setFinished(r.racers.length)
    setPhase('done')
    setComment(t('Cuộc đua kết thúc!'))
    const winner = r.racers.find((x) => x.rank === 1)!
    celebrate({ colors: [PARTY_COLORS[winner.index % PARTY_COLORS.length]] })
    // để người xem thấy cảnh về đích một chút rồi mới cuộn xuống bục trao giải
    timers.current.push(window.setTimeout(() => scrollTo(resultRef, 'start'), 1200))
  }

  const start = () => {
    if (!canStart) return
    clearAll()
    const reduce = prefersReducedMotion()
    const r = createRace(names, (reduce ? Math.min(duration, 5) : duration) * 1000)
    sprites.current = []
    setRace(r)
    setBoard(r.racers.map((_, i) => i))
    setFinished(0)
    scrollTo(arenaRef, r.racers.length <= 12 ? 'center' : 'start')
    if (reduce) {
      setPhase('running')
      setComment('')
      timers.current.push(window.setTimeout(() => run(r), 50))
      return
    }
    setPhase('countdown')
    setCount(3)
    setComment(t('Các tay đua vào vị trí…'))
    ;[2, 1].forEach((n, k) => timers.current.push(window.setTimeout(() => setCount(n), 800 * (k + 1))))
    timers.current.push(
      window.setTimeout(() => {
        setCount(0)
        setPhase('running')
        setComment(t('Xuất phát!'))
        run(r)
      }, 2400),
    )
  }

  // vị trí ban đầu khi đổi cuộc đua
  useEffect(() => {
    if (race && phase !== 'running' && phase !== 'done') place(race.racers.map(() => 0))
  })

  const ranking = race ? [...race.racers].sort((a, b) => a.rank - b.rank) : []
  const winnerMs = ranking[0]?.finishMs ?? 0
  const copyText = ranking.map((r) => `${r.rank}. ${r.name} — ${fmtSec(r.finishMs)} s`).join('\n')
  const rankOf = (i: number) => (race && phase === 'done' ? race.racers[i].rank : board.indexOf(i) + 1)
  const n = race?.racers.length ?? 0
  const laneH = laneHeight(n)
  const running = phase === 'countdown' || phase === 'running'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đua ngẫu nhiên')}
        description={t(
          'Nhập danh sách tên, cho cả nhóm chạy đua rồi xem bảng xếp hạng — vui cho bốc thăm, chia thứ tự, mini game.',
        )}
        note={t(
          'Kết quả được bốc ngẫu nhiên công bằng ngay khi xuất phát (dùng bộ sinh số ngẫu nhiên an toàn của trình duyệt), mọi người có cơ hội về nhất như nhau. Danh sách chỉ lưu trên máy này.',
        )}
      />

      <Section
        title={t('Danh sách tay đua ({count})', {
          count: names.length.toLocaleString(locale()),
        })}
      >
        <Stack spacing={2}>
          <TextField
            multiline
            fullWidth
            minRows={5}
            maxRows={12}
            value={text}
            disabled={running}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Mỗi dòng một tên')}
            slotProps={{ htmlInput: { 'aria-label': t('Danh sách tay đua') } }}
            helperText={t('Mỗi dòng một tên, tên trùng chỉ tính một lần. Tối đa {max} tay đua.', { max: MAX_RACERS })}
            error={tooMany}
          />
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'center' }, flexWrap: 'wrap' }}
            useFlexGap
          >
            <TextField
              select
              label={t('Kiểu đua')}
              value={theme.id}
              disabled={running}
              onChange={(e) => setThemeId(e.target.value)}
              sx={{ minWidth: 200 }}
            >
              {THEMES.map((th) => (
                <MenuItem key={th.id} value={th.id}>
                  <Box component="span" sx={{ mr: 1, fontSize: '1.25rem' }}>
                    {th.emoji}
                  </Box>
                  {th.label}
                </MenuItem>
              ))}
            </TextField>
            <ToggleButtonGroup
              exclusive
              value={duration}
              disabled={running}
              onChange={(_, v: number | null) => v && setDuration(v)}
              aria-label={t('Thời gian đua')}
            >
              {DURATIONS.map((d) => (
                <ToggleButton key={d} value={d}>
                  {t('{n} giây', { n: d })}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Button
              variant="contained"
              size="large"
              startIcon={phase === 'done' ? <ReplayIcon /> : <SportsScoreIcon />}
              onClick={start}
              disabled={!canStart}
              sx={{ fontWeight: 800 }}
            >
              {phase === 'done' ? t('Đua lại') : t('Bắt đầu đua')}
            </Button>
            {phase === 'running' && (
              <Button startIcon={<SkipNextIcon />} onClick={() => (skipTo.current = 1)}>
                {t('Xem kết quả ngay')}
              </Button>
            )}
          </Stack>
          {names.length < 2 && <Typography color="text.secondary">{t('Cần ít nhất 2 tay đua.')}</Typography>}
        </Stack>
      </Section>

      {race && (
        <Box ref={arenaRef} sx={{ scrollMarginTop: 80 }}>
          <Section title={t('Đường đua')}>
            <Typography
              role="status"
              aria-live="polite"
              sx={{
                fontSize: '1.25rem',
                fontWeight: 800,
                minHeight: '1.9rem',
                mb: 1,
                overflowWrap: 'anywhere',
              }}
            >
              {comment}
            </Typography>
            <Box
              sx={{
                position: 'relative',
                borderRadius: 2,
                overflow: 'hidden',
                border: '3px solid',
                borderColor: 'divider',
                color: '#1d232b',
              }}
            >
              {race.racers.map((r, i) => {
                const done = phase === 'done' || (finished > 0 && r.rank <= finished)
                const pos = rankOf(i)
                return (
                  <Box
                    key={i}
                    sx={{
                      position: 'relative',
                      height: laneH,
                      bgcolor: theme.lanes[i % 2],
                      borderBottom: '2px dashed rgba(255,255,255,0.7)',
                      '&:last-of-type': { borderBottom: 'none' },
                    }}
                  >
                    {/* tên tay đua mờ ở nền làn */}
                    <Typography
                      sx={{
                        position: 'absolute',
                        left: 8,
                        right: 70,
                        top: 0,
                        lineHeight: `${laneH}px`,
                        fontSize: laneH > 36 ? '1rem' : '0.8125rem',
                        fontWeight: 700,
                        opacity: 0.45,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        pointerEvents: 'none',
                        textAlign: 'right',
                      }}
                    >
                      {r.name}
                    </Typography>
                    {/* vạch đích kẻ ô cờ */}
                    <Box
                      aria-hidden
                      sx={{
                        position: 'absolute',
                        right: 0,
                        top: 0,
                        bottom: 0,
                        width: 14,
                        background: 'repeating-conic-gradient(#222 0% 25%, #fff 0% 50%) 0 0 / 7px 7px',
                      }}
                    />
                    <Box
                      ref={(el: HTMLDivElement | null) => {
                        sprites.current[i] = el
                      }}
                      sx={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        height: laneH,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        willChange: 'transform',
                      }}
                    >
                      <Box
                        component="span"
                        aria-hidden
                        sx={{
                          display: 'inline-block',
                          fontSize: spriteSize * 0.82,
                          lineHeight: 1,
                          transform: theme.flip ? 'scaleX(-1)' : undefined,
                        }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: 'inline-block',
                            animation:
                              phase === 'running' && !done
                                ? `${gallop} ${0.28 + (i % 4) * 0.04}s linear infinite`
                                : 'none',
                            '@media (prefers-reduced-motion: reduce)': {
                              animation: 'none',
                            },
                          }}
                        >
                          {theme.emoji}
                        </Box>
                      </Box>
                    </Box>
                    {/* số thứ tự / huy chương ở cuối làn */}
                    <Box
                      sx={{
                        position: 'absolute',
                        right: 20,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        minWidth: laneH > 36 ? 40 : 30,
                        textAlign: 'center',
                        px: 0.75,
                        borderRadius: 5,
                        fontWeight: 900,
                        fontSize: laneH > 36 ? '1rem' : '0.75rem',
                        bgcolor: done ? '#fff' : 'rgba(255,255,255,0.55)',
                        boxShadow: done ? '0 1px 4px rgba(0,0,0,0.2)' : 'none',
                        opacity: phase === 'idle' || phase === 'countdown' ? 0 : 1,
                      }}
                    >
                      {done && race.racers[i].rank <= 3
                        ? MEDALS[race.racers[i].rank - 1]
                        : `#${done ? race.racers[i].rank : pos}`}
                    </Box>
                  </Box>
                )
              })}
              <Box
                ref={trackRef}
                aria-hidden
                sx={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  height: 0,
                }}
              />
              {phase === 'countdown' && (
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'rgba(0,0,0,0.25)',
                  }}
                >
                  <Typography
                    key={count}
                    sx={{
                      fontSize: '5rem',
                      fontWeight: 900,
                      color: '#fff',
                      textShadow: '0 4px 16px rgba(0,0,0,0.5)',
                      animation: `${zoom} 0.8s ease-out`,
                    }}
                  >
                    {count}
                  </Typography>
                </Box>
              )}
            </Box>

            {phase === 'running' && board.length > 0 && (
              <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: 'wrap' }} aria-hidden>
                {board.slice(0, 5).map((idx, k) => (
                  <Box
                    key={idx}
                    sx={{
                      px: 1.25,
                      py: 0.25,
                      borderRadius: 5,
                      fontWeight: 700,
                      bgcolor: k === 0 ? '#ffbe0b' : 'action.hover',
                      color: k === 0 ? '#1d232b' : 'text.primary',
                      maxWidth: 220,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {k + 1}. {race.racers[idx].name}
                  </Box>
                ))}
              </Stack>
            )}
          </Section>
        </Box>
      )}

      {race && phase === 'done' && (
        <Box ref={resultRef} sx={{ scrollMarginTop: 80 }}>
          <Section title={t('Bảng xếp hạng')} action={<CopyButton text={copyText} label={t('Chép bảng xếp hạng')} />}>
            {/* bục trao giải */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(3, ranking.length)}, minmax(0, 1fr))`,
                alignItems: 'end',
                gap: { xs: 1, sm: 2 },
                maxWidth: 560,
                mx: 'auto',
                mb: 3,
              }}
            >
              {[1, 0, 2]
                .filter((k) => k < ranking.length)
                .map((k) => {
                  const r = ranking[k]
                  const heights = [140, 105, 80]
                  const colors = [
                    'linear-gradient(180deg,#ffd84d,#f4a300)',
                    'linear-gradient(180deg,#e9eef3,#aab4bf)',
                    'linear-gradient(180deg,#f3b27a,#c46b2b)',
                  ]
                  return (
                    <Box key={k} sx={{ textAlign: 'center', minWidth: 0 }}>
                      <Box
                        sx={{
                          fontSize: k === 0 ? '2.75rem' : '2.25rem',
                          lineHeight: 1.1,
                        }}
                      >
                        {MEDALS[k]}
                      </Box>
                      <Typography
                        sx={{
                          fontWeight: 900,
                          fontSize: k === 0 ? '1.375rem' : '1.125rem',
                          overflowWrap: 'anywhere',
                          lineHeight: 1.2,
                          mb: 0.75,
                        }}
                      >
                        {r.name}
                      </Typography>
                      <Box
                        sx={{
                          height: heights[k],
                          borderRadius: '10px 10px 0 0',
                          background: colors[k],
                          boxShadow: 'inset 0 -6px 0 rgba(0,0,0,0.12)',
                          display: 'grid',
                          placeItems: 'center',
                          color: '#1d232b',
                          fontWeight: 900,
                          fontSize: '2rem',
                          transformOrigin: 'bottom',
                          animation: `${rise} 0.6s cubic-bezier(.2,.9,.3,1.2) ${k * 0.15}s both`,
                          '@media (prefers-reduced-motion: reduce)': {
                            animation: 'none',
                          },
                        }}
                      >
                        {k + 1}
                      </Box>
                    </Box>
                  )
                })}
            </Box>

            <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
              <Box
                component="table"
                sx={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  '& td, & th': { px: 1.5, py: 1 },
                }}
              >
                <Box component="thead" sx={{ bgcolor: 'action.hover' }}>
                  <tr>
                    <Box component="th" sx={{ textAlign: 'left', width: 72 }}>
                      {t('Hạng')}
                    </Box>
                    <Box component="th" sx={{ textAlign: 'left' }}>
                      {t('Tên')}
                    </Box>
                    <Box component="th" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {t('Thời gian')}
                    </Box>
                    <Box
                      component="th"
                      sx={{
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        display: { xs: 'none', sm: 'table-cell' },
                      }}
                    >
                      {t('Sau người nhất')}
                    </Box>
                  </tr>
                </Box>
                <tbody>
                  {ranking.map((r, k) => (
                    <Box
                      component="tr"
                      key={r.index}
                      sx={{
                        borderTop: '1px solid',
                        borderColor: 'divider',
                        bgcolor: k === 0 ? 'rgba(255, 190, 11, 0.18)' : undefined,
                      }}
                    >
                      <Box
                        component="td"
                        sx={{
                          fontWeight: 900,
                          fontSize: '1.125rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {k < 3 ? `${MEDALS[k]} ${r.rank}` : r.rank}
                      </Box>
                      <Box
                        component="td"
                        sx={{
                          fontWeight: k < 3 ? 800 : 500,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {r.name}
                      </Box>
                      <Box
                        component="td"
                        sx={{
                          textAlign: 'right',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {fmtSec(r.finishMs)} s
                      </Box>
                      <Box
                        component="td"
                        sx={{
                          textAlign: 'right',
                          color: 'text.secondary',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                          display: { xs: 'none', sm: 'table-cell' },
                        }}
                      >
                        {k === 0 ? '—' : `+${fmtSec(r.finishMs - winnerMs)} s`}
                      </Box>
                    </Box>
                  ))}
                </tbody>
              </Box>
            </Paper>
            <Button sx={{ mt: 2 }} variant="contained" startIcon={<ReplayIcon />} onClick={start} disabled={!canStart}>
              {t('Đua lại')}
            </Button>
          </Section>
        </Box>
      )}
    </Stack>
  )
}
