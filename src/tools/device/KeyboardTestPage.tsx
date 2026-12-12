import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'

/** [mã event.code (null = khoảng trống), nhãn, độ rộng theo phím, độ cao theo hàng] */
type KeySpec = [code: string | null, label: string, w?: number, h?: number]

const F = (n: number): KeySpec => [`F${n}`, `F${n}`]
const L = (s: string): KeySpec[] => [...s].map((c) => [c >= '0' && c <= '9' ? `Digit${c}` : `Key${c}`, c])

const MAIN: KeySpec[][] = [
  [['Escape', 'Esc'], [null, '', 1], F(1), F(2), F(3), F(4), [null, '', 0.5], F(5), F(6), F(7), F(8), [null, '', 0.5], F(9), F(10), F(11), F(12)],
  [['Backquote', '`'], ...L('1234567890'), ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫ Backspace', 2]],
  [['Tab', 'Tab', 1.5], ...L('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
  [['CapsLock', 'Caps Lock', 1.75], ...L('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.25]],
  [['ShiftLeft', 'Shift', 2.25], ...L('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.75]],
  [
    ['ControlLeft', 'Ctrl', 1.25],
    ['MetaLeft', 'Win / ⌘', 1.25],
    ['AltLeft', 'Alt', 1.25],
    ['Space', '', 6.25],
    ['AltRight', 'Alt', 1.25],
    ['MetaRight', 'Win / ⌘', 1.25],
    ['ContextMenu', '☰', 1.25],
    ['ControlRight', 'Ctrl', 1.25],
  ],
]

const NAV: KeySpec[][] = [
  [['PrintScreen', 'PrtSc'], ['ScrollLock', 'ScrLk'], ['Pause', 'Pause']],
  [['Insert', 'Ins'], ['Home', 'Home'], ['PageUp', 'PgUp']],
  [['Delete', 'Del'], ['End', 'End'], ['PageDown', 'PgDn']],
  [],
  [[null, ''], ['ArrowUp', '↑']],
  [['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']],
]

const NUMPAD: KeySpec[][] = [
  [],
  [['NumLock', 'Num'], ['NumpadDivide', '/'], ['NumpadMultiply', '*'], ['NumpadSubtract', '-']],
  [['Numpad7', '7'], ['Numpad8', '8'], ['Numpad9', '9'], ['NumpadAdd', '+', 1, 2]],
  [['Numpad4', '4'], ['Numpad5', '5'], ['Numpad6', '6']],
  [['Numpad1', '1'], ['Numpad2', '2'], ['Numpad3', '3'], ['NumpadEnter', 'Enter', 1, 2]],
  [['Numpad0', '0', 2], ['NumpadDecimal', '.']],
]

const ALL_CODES = new Set(
  [MAIN, NAV, NUMPAD].flatMap((block) => block.flatMap((row) => row.flatMap(([code]) => (code ? [code] : [])))),
)

/** Một phần tư độ rộng phím — mọi độ rộng (1.25, 1.75…) đều là bội số của nó */
const UNIT = 'calc(var(--key) / 4)'

interface Pos {
  code: string
  label: string
  col: number
  row: number
  w: number
  h: number
}

function place(block: KeySpec[][]): { keys: Pos[]; cols: number } {
  const keys: Pos[] = []
  let cols = 0
  block.forEach((row, r) => {
    let x = 0
    for (const [code, label, w = 1, h = 1] of row) {
      if (code) keys.push({ code, label, col: x * 4, row: r, w: w * 4, h })
      x += w
    }
    cols = Math.max(cols, x * 4)
  })
  return { keys, cols }
}

const BLOCKS = [MAIN, NAV, NUMPAD].map(place)

const LOCATIONS = [t('Chuẩn'), t('Bên trái'), t('Bên phải'), t('Bàn phím số')]

interface LastKey {
  key: string
  code: string
  keyCode: number
  location: number
  modifiers: string[]
  repeat: boolean
}

export default function KeyboardTestPage() {
  const [pressed, setPressed] = useState<Set<string>>(new Set())
  const [tested, setTested] = useState<Set<string>>(new Set())
  const [last, setLast] = useState<LastKey | null>(null)
  const [count, setCount] = useState(0)
  const [history, setHistory] = useState<string[]>([])
  const [focused, setFocused] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    areaRef.current?.focus()
  }, [])

  const mark = (code: string) =>
    setTested((s) => {
      if (s.has(code)) return s
      const next = new Set(s)
      next.add(code)
      return next
    })

  const onKeyDown = (e: KeyboardEvent) => {
    // Giữ phím trong vùng thử: không để Tab chuyển ô, Space cuộn trang, F-phím mở công cụ của trình duyệt…
    e.preventDefault()
    e.stopPropagation()
    const ev = e.nativeEvent
    const code = ev.code || ev.key
    setPressed((s) => new Set(s).add(code))
    mark(code)
    if (!ev.repeat) {
      setCount((c) => c + 1)
      setHistory((h) => [code, ...h].slice(0, 30))
    }
    setLast({
      key: ev.key,
      code: ev.code,
      keyCode: ev.keyCode,
      location: ev.location,
      modifiers: [ev.ctrlKey && 'Ctrl', ev.shiftKey && 'Shift', ev.altKey && 'Alt', ev.metaKey && 'Meta'].filter(
        (m): m is string => Boolean(m),
      ),
      repeat: ev.repeat,
    })
  }

  const onKeyUp = (e: KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const code = e.nativeEvent.code || e.nativeEvent.key
    // PrintScreen thường chỉ báo keyup
    mark(code)
    setPressed((s) => {
      // macOS không gửi keyup cho các phím nhấn kèm ⌘ → nhả ⌘ thì coi như nhả hết
      if (code === 'MetaLeft' || code === 'MetaRight') return new Set()
      const next = new Set(s)
      next.delete(code)
      return next
    })
  }

  const reset = () => {
    setPressed(new Set())
    setTested(new Set())
    setLast(null)
    setCount(0)
    setHistory([])
    areaRef.current?.focus()
  }

  const testedOnLayout = [...tested].filter((c) => ALL_CODES.has(c)).length
  const extra = [...tested].filter((c) => !ALL_CODES.has(c))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra bàn phím')}
        description={t('Bấm lần lượt từng phím để xem phím nào nhận, phím nào liệt hoặc bị kẹt. Phím đã bấm được tô màu trên bàn phím ảo.')}
      />

      <Section
        title={t('Đã thử {tested}/{total} phím · {count} lần bấm', {
          tested: testedOnLayout,
          total: ALL_CODES.size,
          count,
        })}
        action={
          <Button startIcon={<RestartAltIcon />} onClick={reset}>
            {t('Làm lại')}
          </Button>
        }
      >
        <Stack spacing={2}>
          <Box
            ref={areaRef}
            tabIndex={0}
            role="application"
            aria-label={t('Vùng thử bàn phím — bấm phím bất kỳ')}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false)
              setPressed(new Set())
            }}
            sx={{
              position: 'relative',
              borderRadius: 2,
              outline: 'none',
              border: 2,
              borderColor: focused ? 'primary.main' : 'divider',
              p: 1.5,
              overflowX: 'auto',
              cursor: 'pointer',
            }}
          >
            <Box
              dir="ltr"
              sx={{
                '--key': { xs: '2.1rem', sm: '2.5rem', lg: '2.75rem' },
                display: 'flex',
                gap: 'calc(var(--key) / 2)',
                width: 'max-content',
                mx: 'auto',
              }}
            >
              {BLOCKS.map(({ keys, cols }, b) => (
                <Box
                  key={b}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${cols}, ${UNIT})`,
                    gridAutoRows: 'var(--key)',
                    gap: 0,
                  }}
                >
                  {keys.map((k) => {
                    const down = pressed.has(k.code)
                    const done = tested.has(k.code)
                    return (
                      <Box
                        key={k.code}
                        title={k.code}
                        sx={{
                          gridColumn: `${k.col + 1} / span ${k.w}`,
                          gridRow: `${k.row + 1} / span ${k.h}`,
                          m: '2px',
                          borderRadius: 1,
                          border: 1,
                          display: 'grid',
                          placeItems: 'center',
                          textAlign: 'center',
                          lineHeight: 1.1,
                          fontSize: k.label.length > 2 ? '0.7rem' : '0.875rem',
                          fontWeight: 600,
                          userSelect: 'none',
                          transition: 'background-color .08s, transform .08s',
                          transform: down ? 'translateY(1px)' : 'none',
                          borderColor: down ? 'primary.dark' : done ? 'success.main' : 'divider',
                          bgcolor: down ? 'primary.main' : done ? 'success.main' : 'background.paper',
                          color: down ? 'primary.contrastText' : done ? 'success.contrastText' : 'text.primary',
                          boxShadow: down ? 0 : '0 2px 0 rgba(0,0,0,.15)',
                        }}
                      >
                        {k.label}
                      </Box>
                    )
                  })}
                </Box>
              ))}
            </Box>
            {!focused && (
              <Box
                onMouseDown={(e) => {
                  e.preventDefault()
                  areaRef.current?.focus()
                }}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 2,
                  bgcolor: 'rgba(0,0,0,.45)',
                }}
              >
                <Typography sx={{ color: '#fff', fontWeight: 700, px: 2, textAlign: 'center' }}>
                  {t('Bấm vào đây rồi gõ phím để bắt đầu')}
                </Typography>
              </Box>
            )}
          </Box>
          <Alert severity="info">
            {t(
              'Một số tổ hợp do hệ điều hành hoặc trình duyệt giữ riêng (Ctrl/⌘ + W, Alt + Tab, Fn, phím âm lượng…) không thể bắt được trên web. Phím Fn hoàn toàn không gửi tín hiệu tới trình duyệt.',
            )}
          </Alert>
        </Stack>
      </Section>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <Section title={t('Phím vừa bấm')}>
          {last ? (
            <Box
              component="dl"
              sx={{
                m: 0,
                display: 'grid',
                gridTemplateColumns: 'max-content minmax(0, 1fr)',
                columnGap: 3,
                rowGap: 1,
                '& dt': { color: 'text.secondary' },
                '& dd': { m: 0, fontFamily: MONO, overflowWrap: 'anywhere' },
              }}
            >
              <dt>event.key</dt>
              <dd>{last.key === ' ' ? '" " (Space)' : JSON.stringify(last.key)}</dd>
              <dt>event.code</dt>
              <dd>{last.code || '—'}</dd>
              <dt>event.keyCode</dt>
              <dd>{last.keyCode}</dd>
              <dt>event.location</dt>
              <dd>{`${last.location} (${LOCATIONS[last.location] ?? '?'})`}</dd>
              <dt>{t('Phím bổ trợ')}</dt>
              <dd>{last.modifiers.length ? last.modifiers.join(' + ') : '—'}</dd>
              <dt>{t('Giữ lặp')}</dt>
              <dd>{last.repeat ? t('Có') : t('Không')}</dd>
            </Box>
          ) : (
            <Typography color="text.secondary">{t('Chưa bấm phím nào.')}</Typography>
          )}
        </Section>
        <Section title={t('Lịch sử')}>
          {history.length === 0 && extra.length === 0 ? (
            <Typography color="text.secondary">{t('Chưa bấm phím nào.')}</Typography>
          ) : (
            <Stack spacing={2}>
              <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
                {history.map((code, i) => (
                  <Chip key={`${i}-${code}`} size="small" label={code} sx={{ fontFamily: MONO }} />
                ))}
              </Stack>
              {extra.length > 0 && (
                <Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                    {t('Phím khác (không có trên sơ đồ):')}
                  </Typography>
                  <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
                    {extra.map((code) => (
                      <Chip key={code} size="small" color="success" label={code} sx={{ fontFamily: MONO }} />
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          )}
        </Section>
      </Box>
    </Stack>
  )
}
