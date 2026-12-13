import { useCallback, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import RefreshIcon from '@mui/icons-material/Refresh'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { ResultRow, StatGrid } from '../text/ui.tsx'
import { ALPHABETS, collisionProbability, entropyBits, idsForProbability, nanoid, parseUlid, ulid, uniqueChars } from './ids.ts'
import { locale, t, tRich } from '../../i18n/index.ts'

type Mode = 'ulid' | 'nanoid'

const ALPHABET_NAMES: Record<string, string> = {
  url: t('Mặc định NanoID (A-Za-z0-9_-, an toàn cho URL)'),
  alnum: t('Chữ và số (A-Za-z0-9)'),
  lower: t('Chữ thường và số (a-z0-9)'),
  nolook: t('Không có ký tự dễ nhầm (bỏ 0/O, 1/l/I…)'),
  hex: t('Hex (0-9a-f)'),
  digits: t('Chỉ chữ số (0-9)'),
  upper: t('Chữ hoa (A-Z)'),
  custom: t('Tuỳ chỉnh…'),
}

const RATES = [
  { value: 1, label: t('1 ID mỗi giờ') },
  { value: 100, label: t('100 ID mỗi giờ') },
  { value: 1000, label: t('1.000 ID mỗi giờ') },
  { value: 100_000, label: t('100.000 ID mỗi giờ') },
  { value: 10_000_000, label: t('10 triệu ID mỗi giờ') },
  { value: 3_600_000_000, label: t('1 triệu ID mỗi giây') },
]

const num = (n: number, digits = 0) =>
  n < 1e15
    ? n.toLocaleString(locale(), { maximumFractionDigits: digits })
    : n.toLocaleString(locale(), { notation: 'scientific', maximumFractionDigits: 2 })

function humanDuration(hours: number): string {
  const unit = (value: number, name: 'second' | 'minute' | 'hour' | 'day' | 'year') =>
    new Intl.NumberFormat(locale(), {
      style: 'unit',
      unit: name,
      unitDisplay: 'long',
      maximumFractionDigits: value < 10 ? 1 : 0,
      notation: value >= 1e6 ? 'compact' : 'standard',
    }).format(value)
  const s = hours * 3600
  if (s < 1) return t('dưới 1 giây')
  if (s < 60) return unit(s, 'second')
  if (s < 3600) return unit(s / 60, 'minute')
  if (s < 86400) return unit(hours, 'hour')
  if (s < 86400 * 365) return unit(hours / 24, 'day')
  const years = hours / 24 / 365.25
  return years >= 1e15 ? t('hơn 1 triệu tỷ năm') : unit(years, 'year')
}

function percent(p: number): string {
  if (p === 0) return '0%'
  if (p < 1e-6) return p.toLocaleString(locale(), { notation: 'scientific', maximumFractionDigits: 2 })
  return p.toLocaleString(locale(), { style: 'percent', maximumSignificantDigits: 3 })
}

export default function IdsPage() {
  const [mode, setMode] = useState<Mode>('ulid')
  const [count, setCount] = useState(10)
  const [lower, setLower] = useState(false)
  const [preset, setPreset] = useState('url')
  const [custom, setCustom] = useState('0123456789abcdef')
  const [size, setSize] = useState(21)
  const [rate, setRate] = useState(1000)
  const [seed, setSeed] = useState(0)
  const [check, setCheck] = useState('')

  const alphabet = useMemo(() => uniqueChars(preset === 'custom' ? custom : ALPHABETS.find((a) => a.key === preset)!.chars), [preset, custom])
  const badAlphabet = mode === 'nanoid' && (alphabet.length < 2 || alphabet.length > 256)

  const make = useCallback(() => {
    if (mode === 'ulid') return Array.from({ length: count }, () => (lower ? ulid().toLowerCase() : ulid()))
    if (alphabet.length < 2 || alphabet.length > 256) return []
    return Array.from({ length: count }, () => nanoid(alphabet, size))
  }, [mode, count, lower, alphabet, size])
  const list = useMemo(() => (seed >= 0 ? make() : []), [make, seed])
  const output = list.join('\n')

  const bits = mode === 'ulid' ? 80 : entropyBits(alphabet.length, size)
  const for1 = idsForProbability(bits, 0.01)
  const pCount = collisionProbability(bits, count)
  const info = check.trim() ? parseUlid(check) : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo ULID, NanoID')}
        description={t('Sinh ULID (sắp xếp theo thời gian) hoặc NanoID ngắn gọn với bảng ký tự và độ dài tuỳ chọn, kèm ước tính xác suất trùng — và đọc thời điểm tạo của một ULID.')}
      />

      <Section
        title={t('Tạo ID')}
        action={
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v: Mode | null) => v && setMode(v)}>
            <ToggleButton value="ulid">ULID</ToggleButton>
            <ToggleButton value="nanoid">NanoID</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          {mode === 'nanoid' && (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField select size="small" label={t('Bảng ký tự')} value={preset} onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 260 }}>
                  {[...ALPHABETS.map((a) => a.key), 'custom'].map((k) => (
                    <MenuItem key={k} value={k}>
                      {ALPHABET_NAMES[k]}
                    </MenuItem>
                  ))}
                </TextField>
                {preset === 'custom' && (
                  <TextField
                    size="small"
                    label={t('Các ký tự được dùng')}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    error={badAlphabet}
                    helperText={badAlphabet ? t('Cần từ 2 đến 256 ký tự khác nhau.') : t('{n} ký tự khác nhau', { n: alphabet.length })}
                    sx={{ flexGrow: 1 }}
                    slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
                  />
                )}
              </Stack>
              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {t('Độ dài: {n} ký tự', { n: size })}
                </Typography>
                <Slider value={size} min={4} max={64} onChange={(_, v) => setSize(v as number)} aria-label={t('Độ dài')} />
              </Box>
            </>
          )}
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField select size="small" label={t('Số lượng')} value={count} onChange={(e) => setCount(Number(e.target.value))} sx={{ minWidth: 110 }}>
              {[1, 5, 10, 50, 100, 500, 1000, 10000].map((n) => (
                <MenuItem key={n} value={n}>
                  {num(n)}
                </MenuItem>
              ))}
            </TextField>
            {mode === 'ulid' && (
              <FormControlLabel control={<Switch checked={lower} onChange={(e) => setLower(e.target.checked)} />} label={t('Chữ thường')} />
            )}
            <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => setSeed((n) => n + 1)}>
              {t('Tạo lại')}
            </Button>
          </Stack>
          <CodeField
            label={mode === 'ulid' ? t('ULID — tăng dần theo thời gian') : 'NanoID'}
            value={output}
            minRows={6}
            maxRows={16}
            noWrap
            actions={
              <Button
                size="small"
                startIcon={<DownloadIcon fontSize="small" />}
                disabled={!output}
                onClick={() => downloadText(output, mode === 'ulid' ? 'ulid.txt' : 'nanoid.txt')}
              >
                {t('Tải về')}
              </Button>
            }
          />
          {mode === 'ulid' && (
            <Typography variant="caption" color="text.secondary">
              {t('ULID = 48 bit thời gian (mili giây) + 80 bit ngẫu nhiên, viết bằng 26 ký tự Base32 Crockford. Sắp xếp theo chữ cũng là sắp theo thời gian tạo — hợp làm khoá chính trong cơ sở dữ liệu.')}
            </Typography>
          )}
        </Stack>
      </Section>

      {!badAlphabet && (
        <Section
          title={t('Xác suất trùng')}
          action={
            <TextField select size="small" label={t('Tốc độ sinh')} value={rate} onChange={(e) => setRate(Number(e.target.value))} sx={{ minWidth: 190 }}>
              {RATES.map((r) => (
                <MenuItem key={r.value} value={r.value}>
                  {r.label}
                </MenuItem>
              ))}
            </TextField>
          }
        >
          <Stack spacing={2}>
            <StatGrid
              min={180}
              items={[
                { label: t('Độ ngẫu nhiên'), value: t('{n} bit', { n: num(bits, 1) }) },
                { label: t('Số ID để có 1% khả năng trùng'), value: num(for1) },
                { label: t('Thời gian để có 1% khả năng trùng'), value: humanDuration(for1 / rate), primary: true },
                { label: t('Xác suất trùng trong {n} ID vừa tạo', { n: num(count) }), value: percent(pCount) },
              ]}
            />
            <Typography variant="caption" color="text.secondary">
              {mode === 'ulid'
                ? t('Với ULID, chỉ các ID tạo trong cùng một mili giây mới có thể trùng nhau — nên trên thực tế còn an toàn hơn con số ở trên.')
                : t('Ước tính theo nghịch lý ngày sinh. Để so sánh: UUID v4 có 122 bit ngẫu nhiên.')}
            </Typography>
          </Stack>
        </Section>
      )}

      <Section title={t('Đọc ULID')}>
        <Stack spacing={2}>
          <TextField
            label="ULID"
            value={check}
            onChange={(e) => setCheck(e.target.value)}
            placeholder="01ARZ3NDEKTSV4RRFFQ69G5FAV"
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
          />
          {check.trim() !== '' &&
            (info ? (
              <Box>
                <ResultRow label={t('Dạng chuẩn')} value={info.canonical} />
                <ResultRow label={t('Thời điểm tạo')} value={info.time.toLocaleString(locale(), { dateStyle: 'full', timeStyle: 'medium' })} mono={false} />
                <ResultRow label="ISO 8601" value={info.time.toISOString()} />
                <ResultRow label="Unix (ms)" value={String(info.time.getTime())} />
                <ResultRow label={t('Phần ngẫu nhiên (hex)')} value={info.randomHex} />
                <ResultRow label={t('Dạng UUID')} value={info.uuid} />
              </Box>
            ) : (
              <Alert severity="error">{t('Không phải ULID hợp lệ (cần 26 ký tự Base32 Crockford, ký tự đầu từ 0 đến 7).')}</Alert>
            ))}
          <Typography variant="body2" color="text.secondary">
            {tRich('Cần UUID v4 / v7? Dùng công cụ <a>Tạo UUID</a>.', {
              a: (c) => (
                <Link component={RouterLink} to="/encode/uuid">
                  {c}
                </Link>
              ),
            })}
          </Typography>
        </Stack>
      </Section>
    </Stack>
  )
}
