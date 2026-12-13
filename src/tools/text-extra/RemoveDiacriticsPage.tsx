import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { stripText, type StripOptions } from './lib.ts'

const SEPARATORS = [
  { value: '-', label: t('Gạch ngang ( - )') },
  { value: '_', label: t('Gạch dưới ( _ )') },
  { value: '.', label: t('Dấu chấm ( . )') },
  { value: '', label: t('Viết liền') },
]

const SAMPLE = 'Hướng dẫn nấu phở bò Hà Nội ngon chuẩn vị\nĐặng Thị Thuỳ Dương — Trưởng phòng Kế hoạch\nTP. Hồ Chí Minh: 30/4 & 1/5 nghỉ lễ!'

export default function RemoveDiacriticsPage() {
  const [text, setText] = useState('')
  const [o, setO] = useState<StripOptions>({ mode: 'text', lowercase: false, separator: '-', maxLength: 0, perLine: true })
  const [maxText, setMaxText] = useState('')
  const set = (p: Partial<StripOptions>) => setO((s) => ({ ...s, ...p }))
  const out = useMemo(() => stripText(text, o), [text, o])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Bỏ dấu tiếng Việt')}
        description={t('Bỏ dấu tiếng Việt (cả đ → d) hoặc tạo slug cho URL, tên file, mã sản phẩm — xử lý từng dòng.')}
      />
      <Section>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={o.mode}
            onChange={(_, v: StripOptions['mode'] | null) => v && set({ mode: v, lowercase: v === 'slug' ? true : o.lowercase })}
            aria-label={t('Chế độ')}
          >
            <ToggleButton value="text">{t('Chỉ bỏ dấu')}</ToggleButton>
            <ToggleButton value="slug">{t('Tạo slug')}</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControlLabel
              control={<Checkbox checked={o.lowercase} onChange={(e) => set({ lowercase: e.target.checked })} />}
              label={t('Viết thường')}
            />
            {o.mode === 'text' && (
              <FormControlLabel
                control={<Checkbox checked={o.perLine} onChange={(e) => set({ perLine: e.target.checked })} />}
                label={t('Giới hạn độ dài cho từng dòng')}
              />
            )}
            {o.mode === 'slug' && (
              <TextField select size="small" label={t('Nối bằng')} value={o.separator} onChange={(e) => set({ separator: e.target.value })} sx={{ minWidth: 180 }}>
                {SEPARATORS.map((s) => (
                  <MenuItem key={s.value || 'none'} value={s.value}>
                    {s.label}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              size="small"
              label={t('Độ dài tối đa')}
              value={maxText}
              placeholder={t('Không giới hạn')}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 5)
                setMaxText(v)
                set({ maxLength: Number(v || 0) })
              }}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' } }}
              sx={{ width: 160 }}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {o.mode === 'slug'
              ? t('Slug: chỉ giữ chữ không dấu và số, mỗi dòng thành một slug; khi giới hạn độ dài sẽ cắt ở ranh giới từ.')
              : t('Giữ nguyên dấu câu, số và xuống dòng; chỉ bỏ dấu thanh và dấu mũ, móc, trăng.')}
          </Typography>
        </Stack>
      </Section>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={t('Văn bản có dấu')}
          value={text}
          onChange={setText}
          minRows={10}
          placeholder={t('Gõ hoặc dán văn bản tiếng Việt vào đây…')}
          actions={
            <>
              <Button size="small" onClick={() => setText(SAMPLE)}>
                {t('Dán mẫu')}
              </Button>
              <Button size="small" disabled={!text} onClick={() => setText('')}>
                {t('Xoá')}
              </Button>
            </>
          }
        />
        <CodeField
          label={o.mode === 'slug' ? t('Slug') : t('Không dấu')}
          value={out}
          minRows={10}
          actions={
            <Button size="small" startIcon={<DownloadIcon fontSize="small" />} disabled={!out} onClick={() => downloadText(out, 'khong-dau.txt')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
    </Stack>
  )
}
