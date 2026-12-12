import { useMemo, useState } from 'react'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import RefreshIcon from '@mui/icons-material/Refresh'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { generateLorem, type LoremLang, type LoremUnit } from './lorem.ts'

const MAX: Record<LoremUnit, number> = { paragraphs: 200, sentences: 200, words: 5000 }

export default function LoremIpsumPage() {
  const [lang, setLang] = useState<LoremLang>('latin')
  const [unit, setUnit] = useState<LoremUnit>('paragraphs')
  const [countText, setCountText] = useState('3')
  const [startWithLorem, setStartWithLorem] = useState(true)
  const [html, setHtml] = useState(false)
  const [seed, setSeed] = useState(0)

  const count = Math.max(1, Math.min(MAX[unit], Math.floor(Number(countText)) || 1))
  const output = useMemo(
    () => generateLorem({ lang, unit, count, startWithLorem, html }),
    // seed: bấm "Tạo lại" để có đoạn mới
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, unit, count, startWithLorem, html, seed],
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo văn bản mẫu (Lorem ipsum)')}
        description={t('Sinh đoạn văn giữ chỗ cho thiết kế, bản mẫu web — Lorem ipsum hoặc tiếng Việt giả, theo đoạn, câu hay số từ.')}
      />
      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            value={lang}
            onChange={(_, v) => v && setLang(v)}
            aria-label={t('Ngôn ngữ')}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="latin">Lorem ipsum (Latin)</ToggleButton>
            <ToggleButton value="vi">{t('Tiếng Việt giả')}</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              label={t('Số lượng')}
              type="number"
              value={countText}
              onChange={(e) => setCountText(e.target.value)}
              slotProps={{ htmlInput: { min: 1, max: MAX[unit] } }}
              sx={{ width: 130 }}
            />
            <TextField select label={t('Đơn vị')} value={unit} onChange={(e) => setUnit(e.target.value as LoremUnit)} sx={{ minWidth: 160 }}>
              <MenuItem value="paragraphs">{t('Đoạn văn')}</MenuItem>
              <MenuItem value="sentences">{t('Câu')}</MenuItem>
              <MenuItem value="words">{t('Từ')}</MenuItem>
            </TextField>
            <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => setSeed((s) => s + 1)}>
              {t('Tạo lại')}
            </Button>
          </Stack>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 2 }}>
            <FormControlLabel
              disabled={lang !== 'latin'}
              control={<Checkbox checked={startWithLorem} onChange={(e) => setStartWithLorem(e.target.checked)} />}
              label={t('Bắt đầu bằng “Lorem ipsum dolor sit amet…”')}
            />
            <FormControlLabel
              control={<Checkbox checked={html} onChange={(e) => setHtml(e.target.checked)} />}
              label={t('Bọc trong thẻ HTML <p>')}
            />
          </Stack>
        </Stack>
      </Section>
      <CodeField
        label={t('Kết quả')}
        value={output}
        minRows={10}
        actions={
          <Button size="small" onClick={() => downloadText(output, html ? 'lorem-ipsum.html' : 'lorem-ipsum.txt')}>
            {t('Tải về')}
          </Button>
        }
      />
    </Stack>
  )
}
