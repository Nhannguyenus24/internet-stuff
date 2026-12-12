import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import DownloadIcon from '@mui/icons-material/Download'
import ShuffleIcon from '@mui/icons-material/Shuffle'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { sortLines, type SortMode, type SortOptions } from './lib.ts'
import { Section } from './ui.tsx'
import { t } from '../../i18n/index.ts'

const SORT_MODES: Record<SortMode, string> = {
  az: 'A → Z',
  za: 'Z → A',
  natural: t('Số tăng dần'),
  naturalDesc: t('Số giảm dần'),
  lengthAsc: t('Ngắn → dài'),
  lengthDesc: t('Dài → ngắn'),
  reverse: t('Đảo ngược thứ tự'),
  shuffle: t('Xáo trộn'),
}

export default function SortLinesPage() {
  const [text, setText] = useState('')
  const [o, setO] = useState<SortOptions>({ mode: 'az', ignoreCase: true, unique: false, dropEmpty: true })
  // Tăng mỗi lần bấm "Xáo lại" để tính lại kết quả ngẫu nhiên
  const [shuffleKey, setShuffleKey] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const output = useMemo(() => sortLines(text, o), [text, o, shuffleKey])
  const set = (p: Partial<SortOptions>) => setO((s) => ({ ...s, ...p }))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Sắp xếp dòng')}
        description={t('Sắp xếp danh sách theo bảng chữ cái tiếng Việt, theo số, theo độ dài, đảo ngược hoặc xáo trộn.')}
      />
      <Section>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={1} role="radiogroup" aria-label={t('Kiểu sắp xếp')} sx={{ flexWrap: 'wrap' }}>
            {(Object.keys(SORT_MODES) as SortMode[]).map((id) => (
              <Button
                key={id}
                role="radio"
                aria-checked={o.mode === id}
                size="small"
                variant={o.mode === id ? 'contained' : 'outlined'}
                onClick={() => set({ mode: id })}
              >
                {SORT_MODES[id]}
              </Button>
            ))}
          </Stack>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControlLabel
              control={<Checkbox checked={o.ignoreCase} onChange={(e) => set({ ignoreCase: e.target.checked })} />}
              label={t('Không phân biệt hoa/thường')}
            />
            <FormControlLabel
              control={<Checkbox checked={o.unique} onChange={(e) => set({ unique: e.target.checked })} />}
              label={t('Bỏ dòng trùng')}
            />
            <FormControlLabel
              control={<Checkbox checked={o.dropEmpty} onChange={(e) => set({ dropEmpty: e.target.checked })} />}
              label={t('Bỏ dòng trống')}
            />
            {o.mode === 'shuffle' && (
              <Button startIcon={<ShuffleIcon />} onClick={() => setShuffleKey((k) => k + 1)}>
                {t('Xáo lại')}
              </Button>
            )}
          </Stack>
        </Stack>
      </Section>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={t('Danh sách gốc')}
          value={text}
          onChange={setText}
          placeholder={t('Mỗi dòng một mục…')}
          minRows={12}
          noWrap
          actions={
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              {t('Xoá')}
            </Button>
          }
        />
        <CodeField
          label={t('Kết quả — {label}', { label: SORT_MODES[o.mode] })}
          value={output}
          minRows={12}
          noWrap
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!output}
              onClick={() => downloadText(output, 'da-sap-xep.txt')}
            >
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
    </Stack>
  )
}
