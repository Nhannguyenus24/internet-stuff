import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { LONG_SENTENCE, readingStats } from './lib.ts'

const nf = new Intl.NumberFormat(locale())
const nf1 = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 })

const unitFmt = (name: 'hour' | 'minute' | 'second') => new Intl.NumberFormat(locale(), { style: 'unit', unit: name, unitDisplay: 'long' })
const UNITS = { hour: unitFmt('hour'), minute: unitFmt('minute'), second: unitFmt('second') }

/** 1.5 phút → "1 phút 30 giây" */
function duration(minutes: number): string {
  const total = Math.round(minutes * 60)
  if (total < 60) return UNITS.second.format(total)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h ? UNITS.hour.format(h) : '', m ? UNITS.minute.format(m) : '', !h && s ? UNITS.second.format(s) : ''].filter(Boolean).join(' ')
}

const READ_PRESETS = [
  { wpm: 150, label: t('Chậm') },
  { wpm: 200, label: t('Trung bình') },
  { wpm: 250, label: t('Nhanh') },
  { wpm: 400, label: t('Đọc lướt') },
]
const SPEAK_PRESETS = [
  { wpm: 110, label: t('Thong thả') },
  { wpm: 130, label: t('Vừa phải') },
  { wpm: 160, label: t('Nhanh') },
]

function fleschLabel(score: number): string {
  if (score >= 90) return t('Rất dễ đọc')
  if (score >= 70) return t('Dễ đọc')
  if (score >= 60) return t('Bình thường')
  if (score >= 50) return t('Hơi khó đọc')
  if (score >= 30) return t('Khó đọc')
  return t('Rất khó đọc')
}

function sentenceLabel(avg: number): string {
  if (avg <= 15) return t('Dễ đọc')
  if (avg <= 20) return t('Bình thường')
  if (avg <= 25) return t('Hơi khó đọc')
  return t('Khó đọc')
}

function SpeedField({
  label,
  value,
  onChange,
  presets,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  presets: { wpm: number; label: string }[]
}) {
  const n = Number(value)
  const bad = !value || !Number.isFinite(n) || n < 20 || n > 2000
  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <TextField
        size="small"
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        error={bad}
        helperText={bad ? t('Từ 20 đến 2000 từ/phút') : t('từ/phút')}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric' } }}
      />
      <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap' }}>
        {presets.map((p) => (
          <Chip
            key={p.wpm}
            size="small"
            label={`${p.label} · ${p.wpm}`}
            color={n === p.wpm ? 'primary' : 'default'}
            variant={n === p.wpm ? 'filled' : 'outlined'}
            onClick={() => onChange(String(p.wpm))}
          />
        ))}
      </Stack>
    </Stack>
  )
}

const SAMPLE = `Đọc sách là một thói quen tốt. Mỗi ngày dành ra mười lăm phút để đọc, sau một năm bạn đã đọc được hàng chục cuốn sách.

Tuy nhiên, khi viết bài cho người khác đọc, chúng ta thường quên rằng câu quá dài, nhiều mệnh đề lồng vào nhau và thiếu dấu chấm sẽ khiến người đọc phải dừng lại, đọc lại từ đầu và cuối cùng là bỏ qua đoạn văn mà ta đã mất rất nhiều công sức để viết ra. Hãy viết câu ngắn. Mỗi câu một ý.`

export default function ReadingTimePage() {
  const [text, setText] = useState('')
  const [readWpm, setReadWpm] = useState('200')
  const [speakWpm, setSpeakWpm] = useState('130')
  const s = useMemo(() => readingStats(text), [text])
  const rw = Math.min(2000, Math.max(20, Number(readWpm) || 200))
  const sw = Math.min(2000, Math.max(20, Number(speakWpm) || 130))
  // Tiếng Việt: tốc độ tính theo tiếng (âm tiết); tiếng Anh: theo từ
  const units = s.vietnamese ? s.syllables : s.words
  const flesch = Math.max(0, Math.min(100, s.flesch))
  const avgLabel = sentenceLabel(s.avgWordsPerSentence)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Thời gian đọc')}
        description={t('Ước tính thời gian đọc và thời gian nói (thuyết trình, đọc lời dẫn) theo tốc độ bạn chọn, kèm độ dài câu và độ dễ đọc.')}
      />
      <CodeField
        label={t('Văn bản')}
        value={text}
        onChange={setText}
        placeholder={t('Gõ hoặc dán bài viết, kịch bản, bài phát biểu… vào đây')}
        minRows={10}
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
      <Section title={t('Tốc độ')}>
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
          <SpeedField label={t('Tốc độ đọc thầm')} value={readWpm} onChange={setReadWpm} presets={READ_PRESETS} />
          <SpeedField label={t('Tốc độ nói')} value={speakWpm} onChange={setSpeakWpm} presets={SPEAK_PRESETS} />
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          {t('Với tiếng Việt, mỗi tiếng (cách nhau bởi khoảng trắng) tính là một từ. Người lớn đọc thầm khoảng 200–250 từ/phút; nói trước đám đông khoảng 120–150 từ/phút.')}
        </Typography>
      </Section>
      <StatGrid
        items={[
          { label: t('Thời gian đọc'), value: duration(units / rw), primary: true, hint: t('{wpm} từ/phút', { wpm: nf.format(rw) }) },
          { label: t('Thời gian nói'), value: duration(units / sw), primary: true, hint: t('{wpm} từ/phút', { wpm: nf.format(sw) }) },
          { label: t('Từ@@words'), value: nf.format(s.words) },
          {
            label: s.vietnamese ? t('Tiếng (âm tiết)') : t('Âm tiết (ước lượng)'),
            value: nf.format(s.syllables),
          },
          { label: t('Câu'), value: nf.format(s.sentences) },
          { label: t('Đoạn'), value: nf.format(s.paragraphs) },
        ]}
      />
      {s.words > 0 && (
        <Section title={t('Độ dễ đọc')}>
          <Stack spacing={2.5}>
            <StatGrid
              min={180}
              items={[
                { label: t('Số từ trung bình mỗi câu'), value: nf1.format(s.avgWordsPerSentence), hint: avgLabel, primary: true },
                {
                  label: t('Câu dài (trên {n} từ)', { n: LONG_SENTENCE }),
                  value: nf.format(s.longSentences),
                  hint: s.sentences ? t('{pct}% số câu', { pct: nf.format(Math.round((s.longSentences / s.sentences) * 100)) }) : undefined,
                },
                { label: t('Số ký tự trung bình mỗi từ'), value: nf1.format(s.avgCharsPerWord) },
                ...(s.vietnamese
                  ? []
                  : [
                      { label: t('Điểm Flesch Reading Ease'), value: nf.format(Math.round(flesch)), hint: fleschLabel(flesch) },
                      { label: t('Cấp lớp Flesch–Kincaid'), value: nf1.format(Math.max(0, s.gradeLevel)) },
                    ]),
              ]}
            />
            {!s.vietnamese && (
              <Box>
                <LinearProgress variant="determinate" value={flesch} aria-label={t('Điểm Flesch Reading Ease')} sx={{ height: 8, borderRadius: 4 }} />
                <Typography variant="caption" color="text.secondary">
                  {t('Flesch Reading Ease (cho tiếng Anh): 0 = rất khó, 100 = rất dễ; văn bản phổ thông nên đạt 60–70.')}
                </Typography>
              </Box>
            )}
            {s.vietnamese && (
              <Typography variant="body2" color="text.secondary">
                {t('Chưa có công thức độ dễ đọc chuẩn cho tiếng Việt, nên đánh giá dựa vào độ dài câu: dưới 15 tiếng/câu là dễ đọc, trên 25 tiếng/câu là khó theo dõi.')}
              </Typography>
            )}
            {s.longest.length > 0 && s.longest[0].words > LONG_SENTENCE && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Câu dài nhất — nên cân nhắc tách ra')}
                </Typography>
                <Stack spacing={1}>
                  {s.longest
                    .filter((x) => x.words > LONG_SENTENCE)
                    .map((x, i) => (
                      <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: 'baseline' }}>
                        <Chip size="small" color="warning" variant="outlined" label={t('{n} từ', { n: x.words })} />
                        <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                          {x.text.length > 400 ? `${x.text.slice(0, 400)}…` : x.text}
                        </Typography>
                      </Stack>
                    ))}
                </Stack>
              </Box>
            )}
          </Stack>
        </Section>
      )}
    </Stack>
  )
}
