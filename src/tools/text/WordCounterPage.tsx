import { useMemo, useState } from 'react'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { wordStats } from './lib.ts'
import { Section, StatGrid } from './ui.tsx'

const nf = new Intl.NumberFormat('vi-VN')

/** 1.5 phút → "1 phút 30 giây" */
function duration(minutes: number): string {
  const total = Math.round(minutes * 60)
  if (total === 0) return '0 giây'
  if (total < 60) return `${total} giây`
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h ? `${h} giờ` : '', m ? `${m} phút` : '', !h && s ? `${s} giây` : ''].filter(Boolean).join(' ')
}

export default function WordCounterPage() {
  const [text, setText] = useState('')
  const s = useMemo(() => wordStats(text), [text])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Đếm từ"
        description="Đếm số từ, câu, đoạn và ước tính thời gian đọc — hiểu tiếng Việt có dấu."
      />
      <CodeField
        label="Văn bản"
        value={text}
        onChange={setText}
        placeholder="Gõ hoặc dán văn bản vào đây…"
        minRows={10}
        actions={
          <Button size="small" disabled={!text} onClick={() => setText('')}>
            Xoá
          </Button>
        }
      />
      <StatGrid
        items={[
          { label: 'Từ', value: nf.format(s.words), primary: true },
          { label: 'Ký tự', value: nf.format(s.characters) },
          { label: 'Ký tự (không tính khoảng trắng)', value: nf.format(s.charactersNoSpaces) },
          { label: 'Câu', value: nf.format(s.sentences) },
          { label: 'Đoạn', value: nf.format(s.paragraphs) },
          { label: 'Dòng', value: nf.format(s.lines) },
          { label: 'Thời gian đọc', value: duration(s.readingMinutes), hint: '200 từ/phút' },
          { label: 'Thời gian nói', value: duration(s.speakingMinutes), hint: '130 từ/phút' },
        ]}
      />
      {s.top.length > 0 && (
        <Section title="Từ hay gặp nhất">
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
            {s.top.map((k) => (
              <Chip key={k.word} variant="outlined" label={`${k.word} × ${k.count}`} />
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            Đã bỏ qua các từ quá phổ biến (và, là, của, the, of…). Mỗi tiếng cách nhau bởi khoảng trắng được tính là một từ.
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
