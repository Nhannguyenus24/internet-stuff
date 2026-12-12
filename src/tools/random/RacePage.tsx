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
import { createRace, standings, type ObstacleKind, type Race } from './race.ts'
import { RaceScene, sceneHeight, type SceneTheme } from './raceScene.ts'

const STORAGE_KEY = 'random-race-names'
const THEME_KEY = 'random-race-theme'
const MAX_RACERS = 100
const DEFAULT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khoa'].join('\n')

interface Theme extends SceneTheme {
  id: string
  icon: string
  label: string
}

// Hướng emoji khác nhau giữa các bộ font: đo trên Apple (ngựa, vịt, xe quay trái; người chạy, ốc, rùa quay phải).
// Font emoji của Google/Microsoft vẽ người chạy quay trái nên cần lật.
const IS_APPLE = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)

const THEMES: Theme[] = [
  { id: 'capybara', kind: 'capybara', icon: '🦫', label: t('Đua capybara') },
  { id: 'horse', kind: 'emoji', emoji: '🏇', icon: '🏇', label: t('Đua ngựa'), flip: true },
  { id: 'duck', kind: 'emoji', emoji: '🦆', icon: '🦆', label: t('Đua vịt'), flip: true },
  { id: 'car', kind: 'emoji', emoji: '🏎️', icon: '🏎️', label: t('Đua xe'), flip: true },
  { id: 'runner', kind: 'emoji', emoji: '🏃', icon: '🏃', label: t('Chạy bộ'), flip: !IS_APPLE },
  { id: 'snail', kind: 'emoji', emoji: '🐌', icon: '🐌', label: t('Đua ốc sên'), flip: false },
  { id: 'turtle', kind: 'emoji', emoji: '🐢', icon: '🐢', label: t('Đua rùa'), flip: false },
]

const DURATIONS = [10, 20, 40]
const MEDALS = ['🥇', '🥈', '🥉']

type Phase = 'idle' | 'countdown' | 'running' | 'done'

const EVENT_TEXT: Record<ObstacleKind, (name: string) => string> = {
  rock: (name) => `💥 ${t('{name} húc phải tảng đá, choáng váng!', { name })}`,
  puddle: (name) => `💦 ${t('{name} lội qua vũng nước!', { name })}`,
  orange: (name) => `🍊 ${t('{name} dừng lại ăn quýt!', { name })}`,
  onsen: (name) => `♨️ ${t('{name} ghé ngâm suối nước nóng!', { name })}`,
}

const zoom = keyframes`
  0% { transform: scale(2.2); opacity: 0; }
  30% { transform: scale(1); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0.9; }
`
const rise = keyframes`
  from { transform: scaleY(0); }
  to { transform: scaleY(1); }
`

const fmtSec = (ms: number) => (ms / 1000).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function RacePage() {
  const [text, setText] = useState(() => loadText(STORAGE_KEY, DEFAULT_NAMES))
  const [themeId, setThemeId] = useState(() => loadText(THEME_KEY, 'capybara'))
  const [duration, setDuration] = useState(20)
  const [phase, setPhase] = useState<Phase>('idle')
  const [race, setRace] = useState<Race | null>(null)
  const [count, setCount] = useState(3)
  const [board, setBoard] = useState<number[]>([])
  const [comment, setComment] = useState('')

  useEffect(() => saveText(STORAGE_KEY, text), [text])
  useEffect(() => saveText(THEME_KEY, themeId), [themeId])

  const theme = THEMES.find((x) => x.id === themeId) ?? THEMES[0]
  const names = useMemo(() => [...new Set(parseLines(text))], [text])
  const tooMany = names.length > MAX_RACERS
  const canStart = names.length >= 2 && !tooMany && (phase === 'idle' || phase === 'done')

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const scene = useRef<RaceScene | null>(null)
  const raf = useRef(0)
  const timers = useRef<number[]>([])
  const skipTo = useRef(false)
  const arenaRef = useRef<HTMLDivElement | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)
  /** Thời điểm đang hiển thị trên đường đua (ms kể từ xuất phát) */
  const clock = useRef(0)
  const phaseRef = useRef<Phase>('idle')
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  /** Cuộn tới một khu vực (sau khi React vẽ xong), mượt nếu người dùng không tắt chuyển động. */
  const scrollTo = (ref: { current: HTMLElement | null }, block: ScrollLogicalPosition) =>
    timers.current.push(
      window.setTimeout(
        () => ref.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block }),
        60,
      ),
    )

  const clearAll = () => {
    cancelAnimationFrame(raf.current)
    timers.current.forEach((id) => clearTimeout(id))
    timers.current = []
  }
  useEffect(() => clearAll, [])

  const badgeFor = (r: Race) => (i: number) => {
    const ms = clock.current
    const racer = r.racers[i]
    if (phaseRef.current === 'idle' || phaseRef.current === 'countdown') return null
    if (ms >= racer.finishMs) return racer.rank <= 3 ? MEDALS[racer.rank - 1] : `#${racer.rank}`
    return null
  }

  // Tạo cảnh vẽ cho mỗi cuộc đua mới, vẽ lại khi đổi kích thước
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!race || !canvas || !wrap) return
    const sc = new RaceScene(canvas, race, theme, prefersReducedMotion())
    scene.current = sc
    const draw = () => sc.render(clock.current, { rankBadge: badgeFor(race), showNames: true })
    const ro = new ResizeObserver(() => {
      sc.resize(wrap.clientWidth)
      if (phaseRef.current !== 'running' && phaseRef.current !== 'countdown') draw()
    })
    ro.observe(wrap)
    sc.resize(wrap.clientWidth)
    draw()
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race])

  /** Vòng vẽ: chạy suốt lúc đếm ngược (mây trôi) và lúc đua */
  const loop = (r: Race, startAt: number | null) => {
    let leader = -1
    let lastBoard = 0
    let lastComment = 0
    let announcedWinner = false
    const seen = new Set<string>()
    const step = (now: number) => {
      const sc = scene.current
      if (!sc) return
      if (startAt === null) {
        // đếm ngược: đứng ở vạch xuất phát
        clock.current = 0
        sc.render(0, { rankBadge: () => null, showNames: true })
        if (phaseRef.current === 'countdown') raf.current = requestAnimationFrame(step)
        return
      }
      if (skipTo.current) {
        skipTo.current = false
        clock.current = r.durationMs + 1
        sc.render(clock.current, { rankBadge: badgeFor(r), showNames: true })
        finish(r)
        return
      }
      const ms = now - startAt
      clock.current = ms
      const progress = sc.render(ms, { rankBadge: badgeFor(r), showNames: true }) ?? []

      // bình luận: người về nhất > sự kiện chướng ngại > đổi người dẫn đầu
      if (!announcedWinner) {
        const first = r.racers.find((x) => x.rank === 1)!
        if (ms >= first.finishMs) {
          announcedWinner = true
          setComment(`🏁 ${t('{name} về nhất!', { name: first.name })}`)
          lastComment = now
        } else if (now - lastComment > 900) {
          const ev = r.racers
            .flatMap((x) => x.obstacles.map((ob) => ({ x, ob })))
            .filter(({ ob }) => ms >= ob.startMs && ms < ob.startMs + 400 && !seen.has(`${ob.startMs}-${ob.x}`))
            .sort((a, b) => a.x.rank - b.x.rank)[0]
          if (ev) {
            seen.add(`${ev.ob.startMs}-${ev.ob.x}`)
            setComment(EVENT_TEXT[ev.ob.kind](ev.x.name))
            lastComment = now
          }
        }
      }
      if (now - lastBoard > 150) {
        lastBoard = now
        const s = standings(r, progress, ms)
        setBoard(s)
        if (!announcedWinner && s[0] !== leader) {
          leader = s[0]
          if (ms > 600 && now - lastComment > 1500) {
            setComment(`🔥 ${t('{name} đang dẫn đầu!', { name: r.racers[leader].name })}`)
            lastComment = now
          }
        }
      }
      if (ms >= r.durationMs + 300) finish(r)
      else raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }

  const finish = (r: Race) => {
    const final = [...r.racers].sort((a, b) => a.rank - b.rank).map((x) => x.index)
    setBoard(final)
    phaseRef.current = 'done'
    setPhase('done')
    setComment(t('Cuộc đua kết thúc!'))
    scene.current?.render(Math.max(clock.current, r.durationMs + 1), { rankBadge: badgeFor(r), showNames: true })
    const winner = r.racers.find((x) => x.rank === 1)!
    celebrate({ colors: [PARTY_COLORS[winner.index % PARTY_COLORS.length]] })
    // để người xem thấy cảnh về đích một chút rồi mới cuộn xuống bục trao giải
    timers.current.push(window.setTimeout(() => scrollTo(resultRef, 'start'), 1400))
  }

  const start = () => {
    if (!canStart) return
    clearAll()
    const reduce = prefersReducedMotion()
    const r = createRace(names, (reduce ? Math.min(duration, 5) : duration) * 1000)
    clock.current = 0
    skipTo.current = false
    setRace(r)
    setBoard(r.racers.map((_, i) => i))
    scrollTo(arenaRef, r.racers.length <= 12 ? 'center' : 'start')
    const go = () => {
      phaseRef.current = 'running'
      setPhase('running')
      setComment(t('Xuất phát!'))
      loop(r, performance.now())
    }
    if (reduce) {
      timers.current.push(window.setTimeout(go, 100))
      setPhase('running')
      return
    }
    phaseRef.current = 'countdown'
    setPhase('countdown')
    setCount(3)
    setComment(t('Các tay đua vào vị trí…'))
    timers.current.push(window.setTimeout(() => loop(r, null), 80))
    ;[2, 1].forEach((n, k) => timers.current.push(window.setTimeout(() => setCount(n), 800 * (k + 1))))
    timers.current.push(window.setTimeout(go, 2400))
  }

  const ranking = race ? [...race.racers].sort((a, b) => a.rank - b.rank) : []
  const winnerMs = ranking[0]?.finishMs ?? 0
  const copyText = ranking.map((r) => `${r.rank}. ${r.name} — ${fmtSec(r.finishMs)} s`).join('\n')
  const running = phase === 'countdown' || phase === 'running'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đua ngẫu nhiên')}
        description={t('Nhập danh sách tên, cho cả nhóm chạy đua rồi xem bảng xếp hạng — vui cho bốc thăm, chia thứ tự, mini game.')}
        note={t('Kết quả được bốc ngẫu nhiên công bằng ngay khi xuất phát (dùng bộ sinh số ngẫu nhiên an toàn của trình duyệt), mọi người có cơ hội về nhất như nhau. Danh sách chỉ lưu trên máy này.')}
      />

      <Section title={t('Danh sách tay đua ({count})', { count: names.length.toLocaleString(locale()) })}>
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
              sx={{ minWidth: 220 }}
            >
              {THEMES.map((th) => (
                <MenuItem key={th.id} value={th.id}>
                  <Box component="span" sx={{ mr: 1, fontSize: '1.25rem' }}>
                    {th.icon}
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
              <Button startIcon={<SkipNextIcon />} onClick={() => (skipTo.current = true)}>
                {t('Xem kết quả ngay')}
              </Button>
            )}
          </Stack>
          <Typography color="text.secondary">
            {t('Trên đường có chướng ngại: tảng đá (choáng một lúc), vũng nước, quả quýt và suối nước nóng — ai cũng có thể bị vướng!')}
          </Typography>
          {names.length < 2 && <Typography color="text.secondary">{t('Cần ít nhất 2 tay đua.')}</Typography>}
        </Stack>
      </Section>

      {race && (
        <Box ref={arenaRef} sx={{ scrollMarginTop: 80 }}>
          <Section title={t('Đường đua')}>
            <Typography
              role="status"
              aria-live="polite"
              sx={{ fontSize: '1.25rem', fontWeight: 800, minHeight: '1.9rem', mb: 1, overflowWrap: 'anywhere' }}
            >
              {comment}
            </Typography>
            <Box
              ref={wrapRef}
              sx={{
                position: 'relative',
                borderRadius: 2,
                overflow: 'hidden',
                border: '3px solid',
                borderColor: 'divider',
                minHeight: sceneHeight(race.racers.length),
              }}
            >
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={t('Đường đua với {count} tay đua', { count: race.racers.length })}
                style={{ display: 'block' }}
              />
              {phase === 'countdown' && (
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'rgba(0,0,0,0.2)',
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
