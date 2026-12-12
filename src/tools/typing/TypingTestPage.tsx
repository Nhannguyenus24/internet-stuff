import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import ReplayIcon from '@mui/icons-material/Replay'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { locale, t } from '../../i18n/index.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import {
  consistency,
  countChars,
  generateWords,
  isTypingLang,
  TYPING_LANGS,
  usefulChars,
  wpmOf,
  type CharCounts,
  type Sample,
  type TestResult,
  type TypingLang,
} from './typing.ts'

type Mode = 'time' | 'words'

interface Settings {
  mode: Mode
  seconds: number
  count: number
  lang: TypingLang
  punctuation: boolean
  numbers: boolean
}

const TIME_OPTIONS = [15, 30, 60, 120]
const COUNT_OPTIONS = [10, 25, 50, 100]
/** Thời gian: sinh trước chừng này từ, gõ gần hết thì sinh thêm */
const BUFFER = 60
/** Không cho gõ thừa quá chừng này ký tự sau cuối một từ */
const MAX_EXTRA = 12

const SETTINGS_KEY = 'internet-stuff-typing-settings'
const BEST_KEY = 'internet-stuff-typing-best'

const DEFAULTS: Settings = { mode: 'time', seconds: 30, count: 25, lang: 'en', punctuation: false, numbers: false }

function readSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>
    return {
      mode: s.mode === 'words' ? 'words' : 'time',
      seconds: TIME_OPTIONS.includes(s.seconds ?? 0) ? s.seconds! : DEFAULTS.seconds,
      count: COUNT_OPTIONS.includes(s.count ?? 0) ? s.count! : DEFAULTS.count,
      lang: isTypingLang(s.lang) ? s.lang : DEFAULTS.lang,
      punctuation: !!s.punctuation,
      numbers: !!s.numbers,
    }
  } catch {
    return DEFAULTS
  }
}

const bestKey = (s: Settings) =>
  [s.lang, s.mode, s.mode === 'time' ? s.seconds : s.count, s.punctuation ? 'p' : '', s.numbers ? 'n' : ''].join('-')

function readBest(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

const newWords = (s: Settings) =>
  generateWords(s.lang, s.mode === 'time' ? BUFFER : s.count, { punctuation: s.punctuation, numbers: s.numbers })

const nf0 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 })

type Status = 'idle' | 'running' | 'done'

export default function TypingTestPage() {
  const [settings, setSettings] = useState<Settings>(readSettings)
  const [words, setWords] = useState<string[]>(() => newWords(settings))
  const [typed, setTyped] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<TestResult | null>(null)
  const [best, setBest] = useState<{ previous?: number; isNew: boolean } | null>(null)
  const [focused, setFocused] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const startRef = useRef(0)
  /** Tổng số lần gõ ký tự và số lần gõ đúng — để tính độ chính xác */
  const keysRef = useRef({ total: 0, correct: 0 })
  /** Gõ trong giây hiện tại */
  const secondRef = useRef({ raw: 0, errors: 0 })
  const samplesRef = useRef<Sample[]>([])
  /** Bản mới nhất của state, cho bộ đếm giờ */
  const liveRef = useRef({ words, typed, input, settings })
  useEffect(() => {
    liveRef.current = { words, typed, input, settings }
  })

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // không lưu được thì thôi
    }
  }, [settings])

  const focusInput = () => inputRef.current?.focus({ preventScroll: true })

  const reset = useCallback((s: Settings, sameWords?: string[]) => {
    setWords(sameWords ?? newWords(s))
    setTyped([])
    setInput('')
    setStatus('idle')
    setElapsed(0)
    setResult(null)
    setBest(null)
    keysRef.current = { total: 0, correct: 0 }
    secondRef.current = { raw: 0, errors: 0 }
    samplesRef.current = []
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
  }, [])

  const change = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    reset(next)
  }

  /** Ghi một mẫu cho mỗi giây đã trôi qua. */
  const takeSamples = (now: number) => {
    const { words: w, typed: ty, input: cur } = liveRef.current
    const seconds = Math.floor((now - startRef.current) / 1000)
    while (samplesRef.current.length < seconds) {
      const second = samplesRef.current.length + 1
      const partial = w[ty.length]?.startsWith(cur) ? [...cur].length : 0
      samplesRef.current.push({
        second,
        wpm: wpmOf(usefulChars(w, ty, false, '') + partial, second),
        raw: secondRef.current.raw * 12,
        errors: secondRef.current.errors,
      })
      secondRef.current = { raw: 0, errors: 0 }
    }
  }

  const finish = useCallback((finalTyped: string[], current: string, finalWordComplete: boolean) => {
    const { words: w, settings: s } = liveRef.current
    const now = performance.now()
    const seconds = s.mode === 'time' ? s.seconds : Math.max(0.001, (now - startRef.current) / 1000)
    const chars: CharCounts = { correct: 0, incorrect: 0, extra: 0, missed: 0 }
    const add = (c: CharCounts) => {
      chars.correct += c.correct
      chars.incorrect += c.incorrect
      chars.extra += c.extra
      chars.missed += c.missed
    }
    finalTyped.forEach((word, i) => add(countChars(w[i], word, true)))
    if (current) add(countChars(w[finalTyped.length] ?? '', current, false))
    const spaces = finalTyped.length
    const useful = usefulChars(w, finalTyped, finalWordComplete, current)
    // Bài theo số từ thường kết thúc giữa giây: thêm mẫu cuối cho phần lẻ
    const samples = samplesRef.current.slice()
    const fraction = seconds - samples.length
    if (s.mode === 'words' && fraction > 0.2) {
      samples.push({
        second: Math.round(seconds * 10) / 10,
        wpm: wpmOf(useful, seconds),
        raw: (secondRef.current.raw * 12) / fraction,
        errors: secondRef.current.errors,
      })
    }
    const { total, correct } = keysRef.current
    const res: TestResult = {
      wpm: wpmOf(useful, seconds),
      raw: wpmOf(chars.correct + chars.incorrect + chars.extra + spaces, seconds),
      accuracy: total > 0 ? (correct / total) * 100 : 0,
      consistency: consistency(samples.map((x) => x.raw)),
      seconds,
      chars,
      samples,
    }
    setTyped(finalTyped)
    setInput(current)
    setStatus('done')
    setResult(res)
    inputRef.current?.blur()

    const key = bestKey(s)
    const all = readBest()
    const previous = all[key]
    const isNew = res.wpm > 0 && (previous === undefined || res.wpm > previous)
    if (isNew) {
      all[key] = Math.round(res.wpm * 100) / 100
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(all))
      } catch {
        // không lưu được thì thôi
      }
    }
    setBest({ previous, isNew })
  }, [])

  // Đồng hồ: cập nhật thời gian, lấy mẫu mỗi giây, hết giờ thì chấm điểm
  useEffect(() => {
    if (status !== 'running') return
    const id = setInterval(() => {
      const now = performance.now()
      const s = (now - startRef.current) / 1000
      const { settings: st, typed: ty, input: cur, words: w } = liveRef.current
      if (st.mode === 'time' && s >= st.seconds) {
        startRef.current = now - st.seconds * 1000
        takeSamples(now)
        finish(ty, cur, cur === w[ty.length])
        return
      }
      takeSamples(now)
      setElapsed(s)
    }, 100)
    return () => clearInterval(id)
  }, [status, finish])

  /** Ghi nhận các lần gõ ký tự giữa `prev` và `next` của từ `target`. */
  const account = (prev: string, next: string, target: string) => {
    const k = keysRef.current
    const sec = secondRef.current
    const hit = (i: number, ch: string) => {
      k.total++
      sec.raw++
      if (target[i] === ch) k.correct++
      else sec.errors++
    }
    if (next.length > prev.length && next.startsWith(prev)) {
      for (let i = prev.length; i < next.length; i++) hit(i, next[i])
    } else if (!(next.length < prev.length && prev.startsWith(next)) && next !== prev) {
      // Bộ gõ tiếng Việt thay ký tự cũ (a → â): tính là một lần gõ ở vị trí cuối
      hit(next.length - 1, next[next.length - 1])
    }
  }

  const commit = (word: string) => {
    const target = words[typed.length]
    const k = keysRef.current
    k.total++
    secondRef.current.raw++
    if (word === target) k.correct++
    else secondRef.current.errors++
    const nextTyped = [...typed, word]
    setInput('')
    if (settings.mode === 'words' && nextTyped.length >= words.length) {
      finish(nextTyped, '', false)
      return
    }
    setTyped(nextTyped)
    if (settings.mode === 'time' && words.length - nextTyped.length < BUFFER / 2) {
      setWords((w) => [
        ...w,
        ...generateWords(settings.lang, BUFFER, { punctuation: settings.punctuation, numbers: settings.numbers }, w),
      ])
    }
  }

  const onChange = (raw: string) => {
    if (status === 'done') return
    let value = raw.normalize('NFC')
    if (status === 'idle') {
      if (value.trim() === '') return setInput('')
      startRef.current = performance.now()
      setStatus('running')
    }
    const target = words[typed.length] ?? ''
    const space = value.indexOf(' ')
    if (space >= 0) {
      // Dấu cách lọt qua bộ gõ (khi đang ghép chữ) → coi như bấm cách
      const word = value.slice(0, space)
      account(input, word, target)
      if (word === '') return setInput('')
      return commit(word)
    }
    if ([...value].length > [...target].length + MAX_EXTRA) value = input
    account(input, value, target)
    setInput(value)
    if (settings.mode === 'words' && typed.length === words.length - 1 && value === target) {
      finish(typed, value, true)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' || e.key === 'Escape') {
      e.preventDefault()
      reset(settings)
      return
    }
    if (status === 'done') return
    if (e.key === ' ' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (input !== '') commit(input.normalize('NFC'))
      return
    }
    if (e.key === 'Backspace' && input === '' && typed.length > 0) {
      // Chỉ được quay lại từ trước nếu từ đó gõ sai
      const last = typed.length - 1
      if (typed[last] !== words[last]) {
        e.preventDefault()
        setInput(typed[last])
        setTyped(typed.slice(0, last))
      }
    }
  }

  const liveWpm =
    status === 'running' && elapsed >= 1
      ? wpmOf(usefulChars(words, typed, false, '') + (words[typed.length]?.startsWith(input) ? input.length : 0), elapsed)
      : 0
  const progress =
    settings.mode === 'time'
      ? String(Math.max(0, Math.ceil(settings.seconds - elapsed)))
      : `${typed.length}/${words.length}`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra tốc độ gõ phím')}
        description={t(
          'Đo tốc độ gõ (WPM) và độ chính xác theo thời gian hoặc số từ. Đề là các từ ngẫu nhiên, không lặp lại, có 9 ngôn ngữ, tuỳ chọn dấu câu và số.',
        )}
      />

      <Section>
        <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={settings.mode}
            onChange={(_, v: Mode | null) => v && change({ mode: v })}
            aria-label={t('Kiểu bài')}
          >
            <ToggleButton value="time">{t('Thời gian')}</ToggleButton>
            <ToggleButton value="words">{t('Số từ')}</ToggleButton>
          </ToggleButtonGroup>
          {settings.mode === 'time' ? (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={settings.seconds}
              onChange={(_, v: number | null) => v && change({ seconds: v })}
              aria-label={t('Thời gian')}
            >
              {TIME_OPTIONS.map((s) => (
                <ToggleButton key={s} value={s}>
                  {t('{n} giây', { n: s })}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          ) : (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={settings.count}
              onChange={(_, v: number | null) => v && change({ count: v })}
              aria-label={t('Số từ')}
            >
              {COUNT_OPTIONS.map((n) => (
                <ToggleButton key={n} value={n}>
                  {n}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          <TextField
            select
            size="small"
            label={t('Ngôn ngữ đề')}
            value={settings.lang}
            onChange={(e) => change({ lang: e.target.value as TypingLang })}
            sx={{ minWidth: 150 }}
          >
            {TYPING_LANGS.map((l) => (
              <MenuItem key={l.id} value={l.id} lang={l.id}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>
          <Chip
            label={t('Dấu câu')}
            color={settings.punctuation ? 'primary' : 'default'}
            variant={settings.punctuation ? 'filled' : 'outlined'}
            onClick={() => change({ punctuation: !settings.punctuation })}
            aria-pressed={settings.punctuation}
          />
          <Chip
            label={t('Số')}
            color={settings.numbers ? 'primary' : 'default'}
            variant={settings.numbers ? 'filled' : 'outlined'}
            onClick={() => change({ numbers: !settings.numbers })}
            aria-pressed={settings.numbers}
          />
        </Stack>
      </Section>

      {status !== 'done' && (
        <Box>
          <Stack direction="row" spacing={3} sx={{ mb: 1, alignItems: 'baseline', minHeight: '2.5rem' }}>
            <Typography
              sx={{ fontSize: '1.75rem', fontWeight: 700, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}
              aria-live="off"
            >
              {progress}
            </Typography>
            {status === 'running' && (
              <Typography color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {t('{wpm} WPM', { wpm: nf0.format(liveWpm) })}
              </Typography>
            )}
          </Stack>
          <WordsArea
            words={words}
            typed={typed}
            input={input}
            running={status === 'running'}
            focused={focused}
            onFocusRequest={focusInput}
          >
            <Box
              component="input"
              ref={inputRef}
              value={input}
              autoFocus
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label={t('Ô gõ bài kiểm tra')}
              sx={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'default', border: 0, p: 0 }}
            />
          </WordsArea>
          <Stack direction="row" spacing={2} sx={{ mt: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button startIcon={<RestartAltIcon />} onClick={() => reset(settings)}>
              {t('Làm lại')}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {t('Phím tắt: Tab hoặc Esc để làm lại. Gõ tiếng Việt bằng bộ gõ (Telex, VNI) như bình thường.')}
            </Typography>
          </Stack>
        </Box>
      )}

      {status === 'done' && result && (
        <Results
          result={result}
          best={best}
          onNext={() => reset(settings)}
          onRetry={() => reset(settings, settings.mode === 'words' ? words : words.slice(0, Math.max(typed.length + 1, BUFFER)))}
        />
      )}
    </Stack>
  )
}

/** Vùng chữ của đề: 3 dòng, tự cuộn để dòng đang gõ luôn ở giữa. */
function WordsArea({
  words,
  typed,
  input,
  running,
  focused,
  onFocusRequest,
  children,
}: {
  words: string[]
  typed: string[]
  input: string
  running: boolean
  focused: boolean
  onFocusRequest: () => void
  children: ReactNode
}) {
  const activeRef = useRef<HTMLSpanElement>(null)
  const [offset, setOffset] = useState(0)
  const index = typed.length

  useLayoutEffect(() => {
    const measure = () => {
      const el = activeRef.current
      if (!el) return
      setOffset(Math.max(0, el.offsetTop - el.offsetHeight))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [index, words.length])

  return (
    <Box
      onMouseDown={(e) => {
        e.preventDefault()
        onFocusRequest()
      }}
      sx={{
        position: 'relative',
        fontFamily: MONO,
        fontSize: { xs: '1.3rem', sm: '1.6rem' },
        lineHeight: 1.6,
        height: '4.8em',
        overflow: 'hidden',
        cursor: 'text',
        userSelect: 'none',
      }}
      dir="ltr"
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          columnGap: '0.6em',
          transform: `translateY(-${offset}px)`,
          transition: 'transform .15s ease-out',
          filter: focused ? 'none' : 'blur(3px)',
          opacity: focused ? 1 : 0.6,
        }}
      >
        {words.map((w, i) => (
          <Word
            key={i}
            ref={i === index ? activeRef : undefined}
            target={w}
            typed={i < index ? typed[i] : i === index ? input : ''}
            state={i < index ? 'done' : i === index ? 'active' : 'future'}
            blink={!running}
          />
        ))}
      </Box>
      {!focused && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          <Typography sx={{ fontWeight: 600, fontFamily: 'inherit', fontSize: '1rem' }}>
            {t('Bấm vào đây để bắt đầu gõ')}
          </Typography>
        </Box>
      )}
      {children}
    </Box>
  )
}

const Word = memo(function Word({
  ref,
  target,
  typed,
  state,
  blink,
}: {
  ref?: Ref<HTMLSpanElement>
  target: string
  typed: string
  state: 'done' | 'active' | 'future'
  blink: boolean
}) {
  const a = [...target]
  const b = [...typed]
  const n = Math.max(a.length, b.length)
  const wrong = state === 'done' && typed !== target
  const caretAt = state === 'active' ? b.length : -1
  const caret = blink ? 'typing-caret 1s step-end infinite' : 'none'
  return (
    <Box
      component="span"
      ref={ref}
      sx={{
        whiteSpace: 'pre',
        textDecoration: wrong ? 'underline' : 'none',
        textDecorationColor: (th) => th.palette.error.main,
        textUnderlineOffset: '0.2em',
        '@keyframes typing-caret': { '50%': { boxShadow: 'none' } },
      }}
    >
      {Array.from({ length: n }, (_, i) => {
        const extra = i >= a.length
        const ch = extra ? b[i] : a[i]
        const typedHere = i < b.length
        const color = !typedHere
          ? 'text.disabled'
          : extra
            ? 'error.dark'
            : b[i] === a[i]
              ? 'text.primary'
              : 'error.main'
        const atCaret = i === caretAt
        const afterLast = caretAt === n && i === n - 1
        return (
          <Box
            key={i}
            component="span"
            sx={{
              color,
              opacity: extra ? 0.75 : 1,
              ...(atCaret || afterLast
                ? {
                    boxShadow: (th) => `${atCaret ? 2 : -2}px 0 0 ${th.palette.primary.main} inset`,
                    animation: caret,
                  }
                : null),
            }}
          >
            {ch}
          </Box>
        )
      })}
    </Box>
  )
})

function Results({
  result,
  best,
  onNext,
  onRetry,
}: {
  result: TestResult
  best: { previous?: number; isNew: boolean } | null
  onNext: () => void
  onRetry: () => void
}) {
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), [])
  const c = result.chars
  return (
    <Section
      title={t('Kết quả')}
      action={
        best &&
        (best.isNew ? (
          <Chip color="success" icon={<EmojiEventsIcon />} label={t('Kỷ lục mới!')} />
        ) : (
          best.previous !== undefined && (
            <Chip variant="outlined" label={t('Kỷ lục: {wpm} WPM', { wpm: nf0.format(best.previous) })} />
          )
        ))
      }
    >
      <Stack spacing={3}>
        <StatGrid
          min={140}
          items={[
            { label: 'WPM', value: nf0.format(result.wpm), primary: true, hint: t('từ/phút, chỉ tính từ gõ đúng') },
            { label: t('Độ chính xác'), value: `${nf0.format(result.accuracy)}%` },
            { label: t('Tốc độ thô'), value: nf0.format(result.raw), hint: t('tính cả chữ sai') },
            { label: t('Độ đều tay'), value: `${nf0.format(result.consistency)}%` },
            {
              label: t('Ký tự'),
              value: `${c.correct}/${c.incorrect}/${c.extra}/${c.missed}`,
              hint: t('đúng / sai / thừa / bỏ sót'),
            },
            { label: t('Thời gian'), value: t('{n} giây', { n: nf1.format(result.seconds) }) },
          ]}
        />
        {result.samples.length >= 2 && <SpeedChart samples={result.samples} />}
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Button ref={nextRef} variant="contained" startIcon={<RestartAltIcon />} onClick={onNext}>
            {t('Bài mới')}
          </Button>
          <Button startIcon={<ReplayIcon />} onClick={onRetry}>
            {t('Gõ lại đề này')}
          </Button>
          <Typography variant="body2" color="text.secondary">
            {t('Tab hoặc Esc: bài mới')}
          </Typography>
        </Stack>
      </Stack>
      <ResultKeys onNext={onNext} />
    </Section>
  )
}

/** Tab / Esc ở màn kết quả cũng bắt đầu bài mới. */
function ResultKeys({ onNext }: { onNext: () => void }) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Escape') {
        e.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNext])
  return null
}

/** Biểu đồ WPM (dồn) và tốc độ thô theo từng giây; dấu × là giây có gõ sai. */
function SpeedChart({ samples }: { samples: Sample[] }) {
  const theme = useTheme()
  const W = 640
  const H = 200
  const pad = { l: 36, r: 8, t: 10, b: 24 }
  const maxX = samples.at(-1)!.second
  const peak = Math.max(...samples.flatMap((s) => [s.wpm, s.raw]), 10)
  const step = peak > 150 ? 50 : peak > 60 ? 20 : 10
  const maxY = Math.ceil((peak * 1.05) / step) * step
  const x0 = samples[0].second
  const x = (v: number) => pad.l + ((v - x0) / Math.max(1, maxX - x0)) * (W - pad.l - pad.r)
  const y = (v: number) => pad.t + (1 - v / maxY) * (H - pad.t - pad.b)
  const path = (k: 'wpm' | 'raw') => samples.map((s, i) => `${i ? 'L' : 'M'}${x(s.second).toFixed(1)},${y(s[k]).toFixed(1)}`).join(' ')
  const ticks = Array.from({ length: maxY / step + 1 }, (_, i) => i * step)
  const xticks = samples.filter((s) => Number.isInteger(s.second) && (maxX <= 30 || s.second % 10 === 0 || s.second === 1))
  const muted = theme.palette.text.secondary
  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 16, height: 3, bgcolor: 'primary.main', borderRadius: 1 }} />
          <span>WPM</span>
        </Stack>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 16, borderTop: 2, borderStyle: 'dashed', borderColor: 'text.secondary' }} />
          <span>{t('Tốc độ thô')}</span>
        </Stack>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <Box component="span" sx={{ color: 'error.main', fontWeight: 700 }}>
            ×
          </Box>
          <span>{t('Gõ sai')}</span>
        </Stack>
      </Stack>
      <Box
        component="svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t('Biểu đồ tốc độ theo từng giây')}
        sx={{ width: '100%', height: 'auto', display: 'block', fontFamily: MONO }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={theme.palette.divider} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill={muted}>
              {v}
            </text>
          </g>
        ))}
        {xticks.map((s) => (
          <text key={s.second} x={x(s.second)} y={H - 6} textAnchor="middle" fontSize="11" fill={muted}>
            {s.second}
          </text>
        ))}
        <path d={path('raw')} fill="none" stroke={muted} strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={path('wpm')} fill="none" stroke={theme.palette.primary.main} strokeWidth="2.5" strokeLinejoin="round" />
        {samples
          .filter((s) => s.errors > 0)
          .map((s) => (
            <text
              key={`e${s.second}`}
              x={x(s.second)}
              y={y(s.raw) - 6}
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill={theme.palette.error.main}
            >
              <title>{t('{n} lỗi', { n: s.errors })}</title>×
            </text>
          ))}
      </Box>
    </Box>
  )
}
