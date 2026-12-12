import { useMemo, useState } from 'react'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { wordStats } from './lib.ts'
import { Section, StatGrid } from './ui.tsx'
import { locale, t } from '../../i18n/index.ts'

const nf = new Intl.NumberFormat(locale())

/** 1.5 phút → "1 phút 30 giây" */
function duration(minutes: number): string {
  const total = Math.round(minutes * 60)
  // Intl tự viết tên đơn vị (giây/phút/giờ) theo ngôn ngữ đang dùng
  const unit = (value: number, name: 'hour' | 'minute' | 'second') =>
    new Intl.NumberFormat(locale(), { style: 'unit', unit: name, unitDisplay: 'long' }).format(value)
  if (total < 60) return unit(total, 'second')
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h ? unit(h, 'hour') : '', m ? unit(m, 'minute') : '', !h && s ? unit(s, 'second') : ''].filter(Boolean).join(' ')
}

export default function WordCounterPage() {
  const [text, setText] = useState('')
  const s = useMemo(() => wordStats(text), [text])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đếm từ')}
        description={t('Đếm số từ, câu, đoạn và ước tính thời gian đọc — hiểu tiếng Việt có dấu.')}
      />
      <CodeField
        label={t('Văn bản')}
        value={text}
        onChange={setText}
        placeholder={t('Gõ hoặc dán văn bản vào đây…')}
        minRows={10}
        actions={
          <Button size="small" disabled={!text} onClick={() => setText('')}>
            {t('Xoá')}
          </Button>
        }
      />
      <StatGrid
        items={[
          { label: t('Từ@@words'), value: nf.format(s.words), primary: true },
          { label: t('Ký tự'), value: nf.format(s.characters) },
          { label: t('Ký tự (không tính khoảng trắng)'), value: nf.format(s.charactersNoSpaces) },
          { label: t('Câu'), value: nf.format(s.sentences) },
          { label: t('Đoạn'), value: nf.format(s.paragraphs) },
          { label: t('Dòng'), value: nf.format(s.lines) },
          { label: t('Thời gian đọc'), value: duration(s.readingMinutes), hint: t('200 từ/phút') },
          { label: t('Thời gian nói'), value: duration(s.speakingMinutes), hint: t('130 từ/phút') },
        ]}
      />
      {s.top.length > 0 && (
        <Section title={t('Từ hay gặp nhất')}>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
            {s.top.map((k) => (
              <Chip key={k.word} variant="outlined" label={`${k.word} × ${k.count}`} />
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {t('Đã bỏ qua các từ quá phổ biến (và, là, của, the, of…). Mỗi tiếng cách nhau bởi khoảng trắng được tính là một từ.')}
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
