import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import {
  DEFAULT_VN,
  formatParsed,
  MAX_FRAC_DIGITS,
  MAX_INT_DIGITS,
  parseNumberText,
  toEnglishWords,
  toVietnameseWords,
  type MoneySuffix,
  type VnOptions,
} from './numberWords.ts'

const EXAMPLES = ['1250000', '105', '21.500.000', '1.000.000.000.000.000.000', '-3,14']

function Option<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <ToggleButtonGroup exclusive size="small" value={value} onChange={(_, v: T | null) => v && onChange(v)} sx={{ flexWrap: 'wrap' }}>
        {options.map((o) => (
          <ToggleButton key={o.v} value={o.v} sx={{ textTransform: 'none' }}>
            {o.l}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  )
}

function Output({ label, text, lang }: { label: string; text: string; lang: string }) {
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <CopyButton text={text} label={t('Chép')} />
      </Stack>
      <Typography lang={lang} sx={{ fontSize: '1.2rem', fontWeight: 500, lineHeight: 1.6, overflowWrap: 'anywhere' }}>
        {text}
      </Typography>
    </Box>
  )
}

export default function NumberToWordsPage() {
  const [input, setInput] = useState(EXAMPLES[0])
  const [opts, setOpts] = useState<VnOptions>(DEFAULT_VN)
  const [suffix, setSuffix] = useState<MoneySuffix>('dong')
  const set = <K extends keyof VnOptions>(k: K) => (v: VnOptions[K]) => setOpts((o) => ({ ...o, [k]: v }))

  const parsed = parseNumberText(input)
  const ok = parsed !== null && typeof parsed === 'object'
  const error =
    parsed === 'invalid'
      ? t('Không hiểu số này — chỉ dùng chữ số, dấu chấm / phẩy và dấu trừ.')
      : parsed === 'too-long'
        ? t('Tối đa {a} chữ số phần nguyên và {b} chữ số thập phân.', { a: MAX_INT_DIGITS, b: MAX_FRAC_DIGITS })
        : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đọc số thành chữ')}
        description={t(
          'Viết số tiền, số bất kỳ thành chữ tiếng Việt đúng quy tắc (mốt, lăm, linh/lẻ, không trăm, nghìn tỷ…) để ghi hoá đơn, hợp đồng, séc — kèm bản tiếng Anh.',
        )}
      />

      <Section>
        <Stack spacing={2.5}>
          <TextField
            label={t('Số cần đọc')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="1.250.000"
            error={!!error}
            helperText={error ?? (ok ? t('Hiểu là: {n}', { n: formatParsed(parsed) }) : t('Gõ số, ví dụ 1.250.000 hoặc 3,5'))}
            autoFocus
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'decimal', style: { fontSize: '1.25rem' } } }}
          />
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {t('Ví dụ:')}
            </Typography>
            {EXAMPLES.map((ex) => (
              <ToggleButton key={ex} value={ex} size="small" selected={input === ex} onChange={() => setInput(ex)} sx={{ textTransform: 'none', py: 0.25 }}>
                {ex}
              </ToggleButton>
            ))}
          </Stack>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
            <Option
              label={t('Đơn vị tiền')}
              value={suffix}
              onChange={setSuffix}
              options={[
                { v: 'none', l: t('Không có') },
                { v: 'dong', l: t('đồng') },
                { v: 'dong-chan', l: t('đồng chẵn') },
              ]}
            />
            <Option label={t('Số 0 hàng chục')} value={opts.zeroTens} onChange={set('zeroTens')} options={[{ v: 'linh', l: 'linh' }, { v: 'lẻ', l: 'lẻ' }]} />
            <Option label={t('Hàng nghìn')} value={opts.thousand} onChange={set('thousand')} options={[{ v: 'nghìn', l: 'nghìn' }, { v: 'ngàn', l: 'ngàn' }]} />
            <Option label={t('Số 5 sau "mươi"')} value={opts.five} onChange={set('five')} options={[{ v: 'lăm', l: 'lăm' }, { v: 'nhăm', l: 'nhăm' }]} />
            <Option label={t('Số 4 sau "mươi"')} value={opts.four} onChange={set('four')} options={[{ v: 'bốn', l: 'bốn' }, { v: 'tư', l: 'tư' }]} />
          </Stack>
        </Stack>
      </Section>

      <Section title={t('Kết quả')}>
        {ok ? (
          <Stack spacing={3}>
            <Output label={t('Tiếng Việt')} text={toVietnameseWords(parsed, opts, suffix)} lang="vi" />
            <Output label={t('Tiếng Anh')} text={toEnglishWords(parsed, suffix)} lang="en" />
          </Stack>
        ) : (
          <Typography color="text.secondary">{error ?? t('Nhập một số để xem cách đọc.')}</Typography>
        )}
      </Section>

      <Alert severity="info">
        {t(
          'Dấu chấm là phân cách hàng nghìn, dấu phẩy là phần thập phân (kiểu Việt Nam); viết kiểu quốc tế 1,234.5 cũng được. Một dấu chấm kèm đúng 3 chữ số (1.500) được hiểu là một nghìn năm trăm.',
        )}
      </Alert>
    </Stack>
  )
}
