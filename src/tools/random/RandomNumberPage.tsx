import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CasinoIcon from '@mui/icons-material/Casino'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { parseNumber } from '../math/number.ts'
import { randomInt, uniqueInts } from './rng.ts'

type Sort = 'none' | 'asc' | 'desc'
type Sep = 'newline' | 'comma' | 'space'

const MAX_COUNT = 10000
const SHOW_CHIPS = 300

interface Plan {
  lo: number
  hi: number
  scale: number
  decimals: number
  count: number
}

/** Kiểm tra ô nhập; trả về lỗi (chuỗi) hoặc kế hoạch sinh số dạng số nguyên đã nhân `scale`. */
function plan(minS: string, maxS: string, countS: string, decimals: number, unique: boolean): Plan | string {
  const min = parseNumber(minS)
  const max = parseNumber(maxS)
  const count = /^\s*\d+\s*$/.test(countS) ? Number(countS) : NaN
  if (Number.isNaN(min) || Number.isNaN(max)) return t('Hãy nhập số nhỏ nhất và lớn nhất hợp lệ.')
  if (min > max) return t('Số nhỏ nhất phải nhỏ hơn hoặc bằng số lớn nhất.')
  if (!Number.isInteger(count) || count < 1) return t('Số lượng phải là số nguyên lớn hơn 0.')
  if (count > MAX_COUNT) return t('Tối đa {max} số mỗi lần.', { max: MAX_COUNT })
  const scale = 10 ** decimals
  // nhân lên thành số nguyên; làm tròn để 0,1 * 10 không thành 0,99999…
  const lo = Math.ceil(Number((min * scale).toFixed(6)))
  const hi = Math.floor(Number((max * scale).toFixed(6)))
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || !Number.isSafeInteger(hi - lo + 1))
    return t('Khoảng số quá lớn.')
  if (lo > hi) return t('Không có số nào trong khoảng này với số chữ số thập phân đã chọn.')
  if (unique && count > hi - lo + 1)
    return t('Khoảng này chỉ có {size} số khác nhau — không lấy được {count} số không trùng.', {
      size: hi - lo + 1,
      count,
    })
  return { lo, hi, scale, decimals, count }
}

export default function RandomNumberPage() {
  const [min, setMin] = useState('1')
  const [max, setMax] = useState('100')
  const [count, setCount] = useState('1')
  const [decimals, setDecimals] = useState(0)
  const [unique, setUnique] = useState(true)
  const [sort, setSort] = useState<Sort>('none')
  const [sep, setSep] = useState<Sep>('newline')
  const [numbers, setNumbers] = useState<string[]>([])

  const p = plan(min, max, count, decimals, unique)
  const error = typeof p === 'string' ? p : ''

  const generate = () => {
    if (typeof p === 'string') return
    let ints = unique ? uniqueInts(p.lo, p.hi, p.count) : Array.from({ length: p.count }, () => randomInt(p.lo, p.hi))
    if (sort === 'asc') ints = ints.sort((a, b) => a - b)
    else if (sort === 'desc') ints = ints.sort((a, b) => b - a)
    setNumbers(ints.map((v) => (p.decimals ? (v / p.scale).toFixed(p.decimals) : String(v))))
  }

  const joined = numbers.join(sep === 'newline' ? '\n' : sep === 'comma' ? ', ' : ' ')
  const single = numbers.length === 1

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo số ngẫu nhiên')}
        description={t('Sinh một hay nhiều số ngẫu nhiên trong khoảng bạn chọn — số nguyên hoặc thập phân, có thể không trùng nhau.')}
        note={t('Dùng bộ sinh số ngẫu nhiên an toàn của trình duyệt (crypto), phân bố đều, không thiên lệch.')}
      />
      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(180px, 100%), 1fr))' }}>
            <TextField
              label={t('Từ (nhỏ nhất)')}
              value={min}
              onChange={(e) => setMin(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
            <TextField
              label={t('Đến (lớn nhất)')}
              value={max}
              onChange={(e) => setMax(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
            <TextField
              label={t('Số lượng')}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            />
            <TextField select label={t('Chữ số thập phân')} value={decimals} onChange={(e) => setDecimals(Number(e.target.value))}>
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <MenuItem key={d} value={d}>
                  {d === 0 ? t('Số nguyên') : d}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label={t('Sắp xếp')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <MenuItem value="none">{t('Giữ thứ tự ngẫu nhiên')}</MenuItem>
              <MenuItem value="asc">{t('Tăng dần')}</MenuItem>
              <MenuItem value="desc">{t('Giảm dần')}</MenuItem>
            </TextField>
          </Box>
          <FormControlLabel
            control={<Switch checked={unique} onChange={(e) => setUnique(e.target.checked)} />}
            label={t('Không trùng nhau')}
          />
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            <Button variant="contained" size="large" startIcon={<CasinoIcon />} onClick={generate} disabled={!!error}>
              {t('Tạo số')}
            </Button>
            {error && <Typography color="error">{error}</Typography>}
          </Stack>
        </Stack>
      </Section>
      {numbers.length > 0 && (
        <Section
          title={t('Kết quả ({count})', { count: numbers.length })}
          action={
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              {!single && (
                <TextField
                  select
                  size="small"
                  label={t('Ngăn cách')}
                  value={sep}
                  onChange={(e) => setSep(e.target.value as Sep)}
                  sx={{ minWidth: 140 }}
                >
                  <MenuItem value="newline">{t('Xuống dòng')}</MenuItem>
                  <MenuItem value="comma">{t('Dấu phẩy')}</MenuItem>
                  <MenuItem value="space">{t('Dấu cách')}</MenuItem>
                </TextField>
              )}
              <CopyButton text={joined} label={t('Chép')} />
            </Stack>
          }
        >
          {single ? (
            <Typography
              role="status"
              sx={{ fontSize: { xs: '3rem', sm: '4rem' }, fontWeight: 800, color: 'primary.main', textAlign: 'center', overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}
            >
              {numbers[0]}
            </Typography>
          ) : numbers.length <= SHOW_CHIPS ? (
            <Box role="status" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {numbers.map((v, i) => (
                <Box
                  key={i}
                  sx={{ px: 1.5, py: 0.5, borderRadius: 1, bgcolor: 'action.hover', fontFamily: MONO, fontSize: '1.125rem', fontWeight: 600 }}
                >
                  {v}
                </Box>
              ))}
            </Box>
          ) : (
            <TextField
              multiline
              fullWidth
              maxRows={16}
              value={joined}
              slotProps={{ htmlInput: { readOnly: true, 'aria-label': t('Kết quả'), style: { fontFamily: MONO } } }}
            />
          )}
          <Button sx={{ mt: 2 }} startIcon={<CasinoIcon />} onClick={generate} disabled={!!error}>
            {t('Tạo lại')}
          </Button>
        </Section>
      )}
    </Stack>
  )
}
