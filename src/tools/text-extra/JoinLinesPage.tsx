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
import { locale, t } from '../../i18n/index.ts'
import { joinLines, unescapeSeparator, type JoinOptions } from './lib.ts'

const nf = new Intl.NumberFormat(locale())

const SEPARATORS = [
  { value: ' ', label: t('Dấu cách') },
  { value: '', label: t('Không có (viết liền)') },
  { value: ', ', label: t('Dấu phẩy + cách ( , )') },
  { value: ',', label: t('Dấu phẩy ( , )') },
  { value: '; ', label: t('Chấm phẩy ( ; )') },
  { value: ' | ', label: t('Gạch đứng ( | )') },
  { value: '\\t', label: t('Tab') },
  { value: 'custom', label: t('Tự nhập…') },
]

const SAMPLE = `Đoạn văn này được chép từ một file PDF nên
mỗi dòng bị ngắt giữa chừng, rất khó đọc khi
dán vào Word hay email. Một số chữ bị ngắt bằng gạch nối như infor-
mation cũng sẽ được nối lại.

Đây là đoạn thứ hai,   có   nhiều khoảng trắng
thừa ở giữa.`

type Mode = JoinOptions['mode']

export default function JoinLinesPage() {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<Mode>('paragraphs')
  const [sepChoice, setSepChoice] = useState(' ')
  const [custom, setCustom] = useState(' - ')
  const [o, setO] = useState({ trim: true, collapseSpaces: true, removeEmpty: true, dehyphenate: true, prefix: '', suffix: '' })
  const set = (p: Partial<typeof o>) => setO((s) => ({ ...s, ...p }))
  const separator = unescapeSeparator(sepChoice === 'custom' ? custom : sepChoice)
  const out = useMemo(() => joinLines(text, { ...o, mode, separator }), [text, o, mode, separator])
  const lines = (s: string) => (s === '' ? 0 : s.split(/\r\n|\r|\n/).length)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Gộp dòng / bỏ ngắt dòng')}
        description={t('Nối các dòng bị ngắt (khi chép từ PDF, email…) thành đoạn văn liền mạch, hoặc gộp danh sách thành một dòng với dấu ngăn cách tuỳ chọn.')}
      />
      <Section>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={mode}
            onChange={(_, v: Mode | null) => v && setMode(v)}
            aria-label={t('Chế độ')}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="paragraphs">{t('Giữ đoạn văn')}</ToggleButton>
            <ToggleButton value="all">{t('Gộp tất cả thành một dòng')}</ToggleButton>
            <ToggleButton value="lines">{t('Giữ nguyên dòng')}</ToggleButton>
          </ToggleButtonGroup>
          <Typography variant="body2" color="text.secondary">
            {mode === 'paragraphs'
              ? t('Nối các dòng trong cùng một đoạn; dòng trống giữa hai đoạn được giữ lại.')
              : mode === 'all'
                ? t('Mọi dòng được nối thành một dòng duy nhất.')
                : t('Không nối dòng — chỉ dọn khoảng trắng và thêm tiền tố / hậu tố cho từng dòng.')}
          </Typography>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            {mode !== 'lines' && (
              <TextField select size="small" label={t('Nối bằng')} value={sepChoice} onChange={(e) => setSepChoice(e.target.value)} sx={{ minWidth: 200 }}>
                {SEPARATORS.map((s) => (
                  <MenuItem key={s.value || 'none'} value={s.value}>
                    {s.label}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {mode !== 'lines' && sepChoice === 'custom' && (
              <TextField
                size="small"
                label={t('Dấu ngăn cách')}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                helperText={t('\\t = tab, \\n = xuống dòng')}
                sx={{ width: 180 }}
              />
            )}
            <TextField size="small" label={t('Thêm vào đầu mỗi dòng')} value={o.prefix} onChange={(e) => set({ prefix: e.target.value })} sx={{ width: 180 }} />
            <TextField size="small" label={t('Thêm vào cuối mỗi dòng')} value={o.suffix} onChange={(e) => set({ suffix: e.target.value })} sx={{ width: 180 }} />
          </Stack>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControlLabel control={<Checkbox checked={o.trim} onChange={(e) => set({ trim: e.target.checked })} />} label={t('Bỏ khoảng trắng đầu/cuối dòng')} />
            <FormControlLabel
              control={<Checkbox checked={o.collapseSpaces} onChange={(e) => set({ collapseSpaces: e.target.checked })} />}
              label={t('Gộp nhiều khoảng trắng thành một')}
            />
            {mode === 'lines' && (
              <FormControlLabel control={<Checkbox checked={o.removeEmpty} onChange={(e) => set({ removeEmpty: e.target.checked })} />} label={t('Xoá dòng trống')} />
            )}
            {mode !== 'lines' && (
              <FormControlLabel
                control={<Checkbox checked={o.dehyphenate} onChange={(e) => set({ dehyphenate: e.target.checked })} />}
                label={t('Nối chữ bị ngắt bằng gạch nối cuối dòng')}
              />
            )}
          </Stack>
        </Stack>
      </Section>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={t('Văn bản gốc ({lines} dòng)', { lines: nf.format(lines(text)) })}
          value={text}
          onChange={setText}
          minRows={12}
          placeholder={t('Dán văn bản có nhiều dòng vào đây…')}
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
          label={t('Kết quả ({lines} dòng)', { lines: nf.format(lines(out)) })}
          value={out}
          minRows={12}
          actions={
            <Button size="small" startIcon={<DownloadIcon fontSize="small" />} disabled={!out} onClick={() => downloadText(out, 'gop-dong.txt')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
    </Stack>
  )
}
