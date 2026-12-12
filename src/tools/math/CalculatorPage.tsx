import { useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { CalcError, evaluate, tidy } from './calc.ts'
import { t } from '../../i18n/index.ts'
import { decimalSeparator, formatNumber, plainNumber } from './number.ts'
import { MONO } from '../../theme.ts'

const DECIMAL = decimalSeparator()

type Key = { label: string; insert?: string; action?: 'clear' | 'back' | 'equals'; kind?: 'fn' | 'op' | 'eq' | 'danger'; aria?: string }

const k = (label: string, insert = label, kind?: Key['kind'], aria?: string): Key => ({ label, insert, kind, aria })

// 6 cột: 2 cột hàm khoa học + bàn phím số
const KEYS: Key[] = [
  k('sin', 'sin(', 'fn'), k('cos', 'cos(', 'fn'), k('tan', 'tan(', 'fn'), k('(', '(', 'op'), k(')', ')', 'op'), { label: 'C', action: 'clear', kind: 'danger', aria: t('Xoá hết') },
  k('sin⁻¹', 'asin(', 'fn', 'arcsin'), k('cos⁻¹', 'acos(', 'fn', 'arccos'), k('tan⁻¹', 'atan(', 'fn', 'arctan'), k('x!', '!', 'op', t('giai thừa')), k('%', '%', 'op', t('phần trăm')), { label: '⌫', action: 'back', kind: 'danger', aria: t('Xoá một ký tự') },
  k('ln', 'ln(', 'fn'), k('log', 'log(', 'fn'), k('7'), k('8'), k('9'), k('÷', '÷', 'op', t('chia')),
  k('√', 'sqrt(', 'fn', t('căn bậc hai')), k('∛', 'cbrt(', 'fn', t('căn bậc ba')), k('4'), k('5'), k('6'), k('×', '×', 'op', t('nhân')),
  k('xʸ', '^', 'op', t('luỹ thừa')), k('|x|', 'abs(', 'fn', t('giá trị tuyệt đối')), k('1'), k('2'), k('3'), k('−', '−', 'op', t('trừ')),
  k('π', 'π', 'fn', 'pi'), k('e', 'e', 'fn', t('hằng số e')), k('0'), k(DECIMAL, DECIMAL, undefined, t('dấu thập phân')), k('Ans', 'Ans', 'fn', t('kết quả trước')), k('+', '+', 'op', t('cộng')),
]

interface HistoryItem {
  id: number
  expr: string
  result: number
}

let nextId = 1

export default function CalculatorPage() {
  const [expr, setExpr] = useState('')
  const [angle, setAngle] = useState<'deg' | 'rad'>('deg')
  const [ans, setAns] = useState(0)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Tính thử trong lúc gõ (im lặng nếu chưa hợp lệ)
  let preview: number | null = null
  if (expr.trim() !== '') {
    try {
      preview = tidy(evaluate(expr, { angle, ans }))
    } catch {
      preview = null
    }
  }

  const change = (value: string) => {
    setExpr(value)
    setError('')
  }

  /** Chèn tại vị trí con trỏ của ô nhập */
  const insert = (text: string) => {
    const el = inputRef.current
    const start = el?.selectionStart ?? expr.length
    const end = el?.selectionEnd ?? expr.length
    change(expr.slice(0, start) + text + expr.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + text.length, start + text.length)
    })
  }

  const backspace = () => {
    const el = inputRef.current
    const start = el?.selectionStart ?? expr.length
    const end = el?.selectionEnd ?? expr.length
    if (start !== end) change(expr.slice(0, start) + expr.slice(end))
    else if (start > 0) change(expr.slice(0, start - 1) + expr.slice(start))
    const pos = start !== end ? start : Math.max(0, start - 1)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(pos, pos)
    })
  }

  const equals = () => {
    if (expr.trim() === '') return
    try {
      const result = tidy(evaluate(expr, { angle, ans }))
      setAns(result)
      setHistory((h) => [{ id: nextId++, expr: expr.trim(), result }, ...h].slice(0, 30))
      setExpr(plainNumber(result).replace('.', DECIMAL))
      setError('')
    } catch (e) {
      setError(e instanceof CalcError ? e.message : t('Không tính được biểu thức này'))
    }
    inputRef.current?.focus()
  }

  const press = (key: Key) => {
    if (key.action === 'clear') {
      change('')
      inputRef.current?.focus()
    } else if (key.action === 'back') backspace()
    else if (key.action === 'equals') equals()
    else insert(key.insert ?? key.label)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Máy tính khoa học')}
        description={t('Gõ biểu thức bằng bàn phím hoặc bấm nút: lượng giác, logarit, luỹ thừa, căn, giai thừa, π, e.')}
      />
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.4fr) minmax(0, 1fr)' } }}>
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={1.5}>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={angle}
                onChange={(_, v: 'deg' | 'rad' | null) => v && setAngle(v)}
                aria-label={t('Đơn vị góc')}
              >
                <ToggleButton value="deg">{t('Độ')}</ToggleButton>
                <ToggleButton value="rad">{t('Radian')}</ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="caption" color="text.secondary">
                Ans = {formatNumber(ans, 12)}
              </Typography>
            </Stack>

            <Box
              sx={{
                border: 1,
                borderColor: error ? 'error.main' : 'divider',
                borderRadius: 2,
                px: 2,
                py: 1.5,
                '&:focus-within': { borderColor: error ? 'error.main' : 'primary.main' },
              }}
            >
              <Box
                component="input"
                ref={inputRef}
                value={expr}
                autoFocus
                spellCheck={false}
                autoComplete="off"
                inputMode="decimal"
                placeholder={t('vd: 2 × sin(30) + √16')}
                aria-label={t('Biểu thức')}
                aria-invalid={Boolean(error)}
                onChange={(e) => change(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    equals()
                  } else if (e.key === 'Escape') change('')
                }}
                sx={{
                  width: '100%',
                  border: 0,
                  outline: 0,
                  bgcolor: 'transparent',
                  color: 'text.primary',
                  fontFamily: MONO,
                  fontSize: { xs: 18, sm: 22 },
                }}
              />
              <Typography
                role="status"
                aria-label={t('Kết quả')}
                sx={{
                  minHeight: 36,
                  textAlign: 'right',
                  fontSize: { xs: 22, sm: 28 },
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  overflowWrap: 'anywhere',
                  color: error ? 'error.main' : preview === null ? 'text.disabled' : 'text.primary',
                }}
              >
                {error || (preview === null ? (expr.trim() ? '…' : '0') : `= ${formatNumber(preview, 12)}`)}
              </Typography>
            </Box>

            <Box sx={{ display: 'grid', gap: { xs: 0.75, sm: 1 }, gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
              {KEYS.map((key) => (
                <Button
                  key={key.label}
                  onClick={() => press(key)}
                  aria-label={key.aria}
                  variant={key.kind ? 'outlined' : 'text'}
                  color={key.kind === 'danger' ? 'error' : key.kind === 'op' ? 'secondary' : key.kind === 'fn' ? 'primary' : 'inherit'}
                  sx={{
                    minWidth: 0,
                    px: 0,
                    height: { xs: 44, sm: 50 },
                    fontSize: key.kind === 'fn' ? 14 : 18,
                    ...(key.kind ? null : { bgcolor: 'action.hover' }),
                  }}
                >
                  {key.label}
                </Button>
              ))}
              <Button
                variant="contained"
                onClick={equals}
                aria-label={t('Bằng')}
                sx={{ gridColumn: '1 / -1', height: { xs: 44, sm: 50 }, fontSize: '1.25rem' }}
              >
                =
              </Button>
            </Box>
            <Typography variant="caption" color="text.secondary">
              {t('Enter để tính, Esc để xoá. Dùng được dấu phẩy thập phân, nhân ẩn (2π, 3(4+1)) và ^ cho luỹ thừa. Dấu % là chia cho 100 (50% × 200 = 100).')}
            </Typography>
          </Stack>
        </Paper>

        <Section
          title={t('Lịch sử')}
          action={
            history.length > 0 ? (
              <Button size="small" onClick={() => setHistory([])}>
                {t('Xoá lịch sử')}
              </Button>
            ) : undefined
          }
        >
          {history.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {t('Các phép tính đã thực hiện sẽ hiện ở đây. Bấm vào một dòng để dùng lại.')}
            </Typography>
          ) : (
            <Stack spacing={0.5} sx={{ maxHeight: 420, overflowY: 'auto' }}>
              {history.map((h) => (
                <Stack key={h.id} direction="row" sx={{ alignItems: 'center' }}>
                  <Button
                    color="inherit"
                    onClick={() => {
                      change(h.expr)
                      inputRef.current?.focus()
                    }}
                    sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400 }}
                  >
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontFamily: MONO }}>
                        {h.expr}
                      </Typography>
                      <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        = {formatNumber(h.result, 12)}
                      </Typography>
                    </Box>
                  </Button>
                  <CopyButton text={plainNumber(h.result)} />
                </Stack>
              ))}
            </Stack>
          )}
        </Section>
      </Box>
    </Stack>
  )
}
