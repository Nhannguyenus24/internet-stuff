import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { charStats } from './lib.ts'
import { Section, StatGrid } from './ui.tsx'
import { locale, t } from '../../i18n/index.ts'

const nf = new Intl.NumberFormat(locale())

const PRESETS = [
  { id: 'none', label: t('Không giới hạn'), limit: 0 },
  { id: '160', label: t('160 (SMS / mô tả SEO)'), limit: 160 },
  { id: '280', label: '280 (X / Twitter)', limit: 280 },
  { id: 'custom', label: t('Tự đặt'), limit: 0 },
]

export default function CharCounterPage() {
  const [text, setText] = useState('')
  const [preset, setPreset] = useState('none')
  const [custom, setCustom] = useState('500')
  const s = useMemo(() => charStats(text), [text])

  const limit = preset === 'custom' ? Number(custom) || 0 : (PRESETS.find((p) => p.id === preset)?.limit ?? 0)
  const over = limit > 0 && s.graphemes > limit

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đếm ký tự')}
        description={t('Đếm ký tự theo nhiều cách (chữ nhìn thấy, code point, UTF-16, byte UTF-8) và theo dõi giới hạn độ dài.')}
      />
      <CodeField
        label={t('Văn bản')}
        value={text}
        onChange={setText}
        placeholder={t('Gõ hoặc dán văn bản vào đây…')}
        minRows={8}
        error={over}
        actions={
          <Button size="small" disabled={!text} onClick={() => setText('')}>
            {t('Xoá')}
          </Button>
        }
      />

      <Section title={t('Giới hạn độ dài')}>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={preset}
              onChange={(_, v: string | null) => v && setPreset(v)}
              aria-label={t('Giới hạn ký tự')}
              sx={{ flexWrap: 'wrap' }}
            >
              {PRESETS.map((p) => (
                <ToggleButton key={p.id} value={p.id}>
                  {p.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {preset === 'custom' && (
              <TextField
                size="small"
                label={t('Số ký tự tối đa')}
                value={custom}
                onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, ''))}
                sx={{ width: 160 }}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
            )}
          </Stack>
          {limit > 0 && (
            <Box>
              <LinearProgress
                variant="determinate"
                color={over ? 'error' : 'primary'}
                value={Math.min(100, (s.graphemes / limit) * 100)}
                aria-label={t('Mức đã dùng so với giới hạn')}
                sx={{ height: 8, borderRadius: 1 }}
              />
              <Typography
                variant="body2"
                role="status"
                color={over ? 'error' : 'text.secondary'}
                sx={{ mt: 1, fontVariantNumeric: 'tabular-nums' }}
              >
                {over
                  ? t('{used} / {limit} ký tự — vượt {over} ký tự', {
                      used: nf.format(s.graphemes),
                      limit: nf.format(limit),
                      over: nf.format(s.graphemes - limit),
                    })
                  : t('{used} / {limit} ký tự — còn {left} ký tự', {
                      used: nf.format(s.graphemes),
                      limit: nf.format(limit),
                      left: nf.format(limit - s.graphemes),
                    })}
              </Typography>
            </Box>
          )}
        </Stack>
      </Section>

      <StatGrid
        items={[
          { label: t('Ký tự'), value: nf.format(s.graphemes), primary: true, hint: t('chữ nhìn thấy (grapheme)') },
          { label: t('Không tính khoảng trắng'), value: nf.format(s.graphemesNoSpaces) },
          { label: t('Code point Unicode'), value: nf.format(s.codePoints) },
          { label: t('Đơn vị UTF-16'), value: nf.format(s.utf16), hint: t('giống .length của JavaScript') },
          { label: t('Byte UTF-8'), value: nf.format(s.utf8Bytes) },
          { label: t('Chữ cái'), value: nf.format(s.letters) },
          { label: t('Chữ số'), value: nf.format(s.digits) },
          { label: t('Khoảng trắng'), value: nf.format(s.whitespace), hint: t('gồm cả xuống dòng') },
          { label: t('Dấu câu'), value: nf.format(s.punctuation) },
          { label: t('Ký hiệu'), value: nf.format(s.symbols) },
          { label: 'Emoji', value: nf.format(s.emoji) },
          { label: t('Dòng'), value: nf.format(s.lines) },
        ]}
      />
    </Stack>
  )
}
