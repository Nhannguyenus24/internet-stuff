import { useState } from 'react'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { CASES, type CaseId } from './lib.ts'
import { Section } from './ui.tsx'
import { t } from '../../i18n/index.ts'

const CASE_LABELS: Record<CaseId, string> = {
  upper: t('CHỮ HOA'),
  lower: t('chữ thường'),
  title: t('Viết Hoa Mỗi Từ'),
  sentence: t('Viết hoa đầu câu'),
  toggle: t('đẢO hOA tHƯỜNG'),
  camel: 'camelCase',
  pascal: 'PascalCase',
  snake: 'snake_case',
  kebab: 'kebab-case',
  constant: 'CONSTANT_CASE',
  noAccent: t('Bỏ dấu tiếng Việt'),
}

const SAMPLE = 'xin chào việt nam. đây là ví dụ đổi kiểu chữ!'

export default function CaseConverterPage() {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<CaseId>('upper')
  const output = CASES[mode].fn(text)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi kiểu chữ')}
        description={t('Chuyển chữ hoa, chữ thường, viết hoa đầu câu, camelCase, snake_case… — xử lý đúng chữ tiếng Việt có dấu.')}
      />
      <CodeField
        label={t('Văn bản gốc')}
        value={text}
        onChange={setText}
        placeholder={t('Gõ hoặc dán văn bản vào đây…')}
        minRows={6}
        actions={
          <>
            <Button size="small" onClick={() => setText(SAMPLE)}>
              {t('Ví dụ')}
            </Button>
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              {t('Xoá')}
            </Button>
          </>
        }
      />
      <Section title={t('Đổi sang')}>
        <Stack direction="row" useFlexGap spacing={1} role="radiogroup" aria-label={t('Kiểu chữ')} sx={{ flexWrap: 'wrap' }}>
          {(Object.keys(CASES) as CaseId[]).map((id) => (
            <Button
              key={id}
              role="radio"
              aria-checked={mode === id}
              variant={mode === id ? 'contained' : 'outlined'}
              onClick={() => setMode(id)}
            >
              {CASE_LABELS[id]}
            </Button>
          ))}
        </Stack>
      </Section>
      <CodeField label={t('Kết quả — {label}', { label: CASE_LABELS[mode] })} value={output} minRows={6} />
    </Stack>
  )
}
