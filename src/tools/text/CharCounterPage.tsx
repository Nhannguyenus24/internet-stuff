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

const nf = new Intl.NumberFormat('vi-VN')

const PRESETS = [
  { id: 'none', label: 'Không giới hạn', limit: 0 },
  { id: '160', label: '160 (SMS / mô tả SEO)', limit: 160 },
  { id: '280', label: '280 (X / Twitter)', limit: 280 },
  { id: 'custom', label: 'Tự đặt', limit: 0 },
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
        title="Đếm ký tự"
        description="Đếm ký tự theo nhiều cách (chữ nhìn thấy, code point, UTF-16, byte UTF-8) và theo dõi giới hạn độ dài."
      />
      <CodeField
        label="Văn bản"
        value={text}
        onChange={setText}
        placeholder="Gõ hoặc dán văn bản vào đây…"
        minRows={8}
        error={over}
        actions={
          <Button size="small" disabled={!text} onClick={() => setText('')}>
            Xoá
          </Button>
        }
      />

      <Section title="Giới hạn độ dài">
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={preset}
              onChange={(_, v: string | null) => v && setPreset(v)}
              aria-label="Giới hạn ký tự"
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
                label="Số ký tự tối đa"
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
                aria-label="Mức đã dùng so với giới hạn"
                sx={{ height: 8, borderRadius: 1 }}
              />
              <Typography
                variant="body2"
                role="status"
                color={over ? 'error' : 'text.secondary'}
                sx={{ mt: 1, fontVariantNumeric: 'tabular-nums' }}
              >
                {nf.format(s.graphemes)} / {nf.format(limit)} ký tự —{' '}
                {over ? `vượt ${nf.format(s.graphemes - limit)} ký tự` : `còn ${nf.format(limit - s.graphemes)} ký tự`}
              </Typography>
            </Box>
          )}
        </Stack>
      </Section>

      <StatGrid
        items={[
          { label: 'Ký tự', value: nf.format(s.graphemes), primary: true, hint: 'chữ nhìn thấy (grapheme)' },
          { label: 'Không tính khoảng trắng', value: nf.format(s.graphemesNoSpaces) },
          { label: 'Code point Unicode', value: nf.format(s.codePoints) },
          { label: 'Đơn vị UTF-16', value: nf.format(s.utf16), hint: 'giống .length của JavaScript' },
          { label: 'Byte UTF-8', value: nf.format(s.utf8Bytes) },
          { label: 'Chữ cái', value: nf.format(s.letters) },
          { label: 'Chữ số', value: nf.format(s.digits) },
          { label: 'Khoảng trắng', value: nf.format(s.whitespace), hint: 'gồm cả xuống dòng' },
          { label: 'Dấu câu', value: nf.format(s.punctuation) },
          { label: 'Ký hiệu', value: nf.format(s.symbols) },
          { label: 'Emoji', value: nf.format(s.emoji) },
          { label: 'Dòng', value: nf.format(s.lines) },
        ]}
      />
    </Stack>
  )
}
