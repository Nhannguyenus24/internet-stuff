import { useCallback, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import RefreshIcon from '@mui/icons-material/Refresh'
import CopyButton from '../../components/CopyButton.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import {
  alphabetSize,
  generatePassphrase,
  generatePassword,
  passphraseEntropy,
  strengthOf,
  WORD_COUNT,
  type PassphraseOptions,
  type PasswordOptions,
  type SetName,
} from './password.ts'
import { t } from '../../i18n/index.ts'

type Mode = 'password' | 'passphrase'

const SET_LABELS: { key: SetName; label: string }[] = [
  { key: 'upper', label: t('Chữ hoa (A-Z)') },
  { key: 'lower', label: t('Chữ thường (a-z)') },
  { key: 'digits', label: t('Chữ số (0-9)') },
  { key: 'symbols', label: t('Ký hiệu (!@#…)') },
]

const STRENGTH = [
  { label: t('Rất yếu'), color: 'error' },
  { label: t('Yếu'), color: 'error' },
  { label: t('Trung bình'), color: 'warning' },
  { label: t('Mạnh@@password'), color: 'success' },
  { label: t('Rất mạnh'), color: 'success' },
] as const

const SEPARATORS = ['-', '_', '.', ' ', '']

export default function PasswordPage() {
  const [mode, setMode] = useState<Mode>('password')
  const [pw, setPw] = useState<PasswordOptions>({
    length: 20,
    sets: { upper: true, lower: true, digits: true, symbols: true },
    excludeAmbiguous: false,
  })
  const [pp, setPp] = useState<PassphraseOptions>({ words: 5, separator: '-', capitalize: true, addNumber: false })
  const [count, setCount] = useState(5)
  /** Tăng lên để sinh lại danh sách với cùng tuỳ chọn */
  const [seed, setSeed] = useState(0)

  const make = useCallback(
    () => Array.from({ length: count }, () => (mode === 'password' ? generatePassword(pw) : generatePassphrase(pp))),
    [count, mode, pw, pp],
  )
  const regenerate = () => setSeed((n) => n + 1)
  // Sinh lại mỗi khi đổi tuỳ chọn hoặc bấm "Tạo lại"
  const list = useMemo(() => (seed >= 0 ? make() : []), [make, seed])

  const size = alphabetSize(pw)
  const bits = mode === 'password' ? (size > 1 ? pw.length * Math.log2(size) : 0) : passphraseEntropy(pp)
  const strength = STRENGTH[strengthOf(bits)]
  const noSet = mode === 'password' && size === 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo mật khẩu')}
        description={t('Sinh mật khẩu ngẫu nhiên mạnh hoặc cụm từ dễ nhớ bằng bộ sinh số ngẫu nhiên an toàn của trình duyệt.')}
      />
      <Section
        title={t('Tuỳ chọn')}
        action={
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v: Mode | null) => v && setMode(v)}>
            <ToggleButton value="password">{t('Mật khẩu')}</ToggleButton>
            <ToggleButton value="passphrase">{t('Cụm từ')}</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        {mode === 'password' ? (
          <Stack spacing={2}>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t('Độ dài: {n} ký tự', { n: pw.length })}
              </Typography>
              <Slider
                value={pw.length}
                min={4}
                max={128}
                onChange={(_, v) => setPw((o) => ({ ...o, length: v as number }))}
                aria-label={t('Độ dài')}
              />
            </Box>
            <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
              {SET_LABELS.map((s) => (
                <FormControlLabel
                  key={s.key}
                  control={
                    <Checkbox
                      checked={pw.sets[s.key]}
                      onChange={(e) => setPw((o) => ({ ...o, sets: { ...o.sets, [s.key]: e.target.checked } }))}
                    />
                  }
                  label={s.label}
                />
              ))}
              <FormControlLabel
                control={
                  <Checkbox
                    checked={pw.excludeAmbiguous}
                    onChange={(e) => setPw((o) => ({ ...o, excludeAmbiguous: e.target.checked }))}
                  />
                }
                label={t('Bỏ ký tự dễ nhầm (0 O l 1 I |)')}
              />
            </Stack>
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t('Số từ: {n}', { n: pp.words })}
              </Typography>
              <Slider
                value={pp.words}
                min={3}
                max={12}
                marks
                onChange={(_, v) => setPp((o) => ({ ...o, words: v as number }))}
                aria-label={t('Số từ')}
              />
            </Box>
            <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                select
                size="small"
                label={t('Ký tự nối')}
                value={pp.separator}
                onChange={(e) => setPp((o) => ({ ...o, separator: e.target.value }))}
                sx={{ minWidth: 140 }}
              >
                {SEPARATORS.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s === ' ' ? t('Dấu cách') : s === '' ? t('Không có') : s}
                  </MenuItem>
                ))}
              </TextField>
              <FormControlLabel
                control={<Checkbox checked={pp.capitalize} onChange={(e) => setPp((o) => ({ ...o, capitalize: e.target.checked }))} />}
                label={t('Viết hoa chữ đầu')}
              />
              <FormControlLabel
                control={<Checkbox checked={pp.addNumber} onChange={(e) => setPp((o) => ({ ...o, addNumber: e.target.checked }))} />}
                label={t('Thêm một số')}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {t('Mỗi từ được chọn ngẫu nhiên từ danh sách {n} từ tiếng Anh.', { n: WORD_COUNT })}
            </Typography>
          </Stack>
        )}
      </Section>

      <Section
        title={t('Kết quả')}
        action={
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TextField
              select
              size="small"
              label={t('Số lượng')}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              sx={{ minWidth: 100 }}
            >
              {[1, 5, 10, 20, 50].map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="contained" startIcon={<RefreshIcon />} disabled={noSet} onClick={regenerate}>
              {t('Tạo lại')}
            </Button>
          </Stack>
        }
      >
        {noSet ? (
          <Alert severity="warning">{t('Hãy chọn ít nhất một nhóm ký tự.')}</Alert>
        ) : (
          <Stack spacing={2}>
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {strength.label}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('≈ {bits} bit entropy', { bits: Math.round(bits) })}
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={Math.min(100, (bits / 128) * 100)}
                color={strength.color}
                sx={{ height: 8, borderRadius: 4 }}
              />
            </Box>
            <Box>
              {list.map((p, i) => (
                <Stack
                  key={i}
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center', py: 0.5, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}
                >
                  <Typography sx={{ flexGrow: 1, minWidth: 0, fontFamily: MONO, fontSize: '1rem', overflowWrap: 'anywhere' }}>
                    {p}
                  </Typography>
                  <CopyButton text={p} />
                </Stack>
              ))}
            </Box>
            {list.length > 1 && (
              <Box>
                <CopyButton text={list.join('\n')} label={t('Chép tất cả')} />
              </Box>
            )}
          </Stack>
        )}
      </Section>
    </Stack>
  )
}
