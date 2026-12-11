import { useState } from 'react'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { CASES, type CaseId } from './lib.ts'
import { Section } from './ui.tsx'

const SAMPLE = 'xin chào việt nam. đây là ví dụ đổi kiểu chữ!'

export default function CaseConverterPage() {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<CaseId>('upper')
  const output = CASES[mode].fn(text)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Đổi kiểu chữ"
        description="Chuyển chữ hoa, chữ thường, viết hoa đầu câu, camelCase, snake_case… — xử lý đúng chữ tiếng Việt có dấu."
      />
      <CodeField
        label="Văn bản gốc"
        value={text}
        onChange={setText}
        placeholder="Gõ hoặc dán văn bản vào đây…"
        minRows={6}
        actions={
          <>
            <Button size="small" onClick={() => setText(SAMPLE)}>
              Ví dụ
            </Button>
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              Xoá
            </Button>
          </>
        }
      />
      <Section title="Đổi sang">
        <Stack direction="row" useFlexGap spacing={1} role="radiogroup" aria-label="Kiểu chữ" sx={{ flexWrap: 'wrap' }}>
          {(Object.keys(CASES) as CaseId[]).map((id) => (
            <Button
              key={id}
              role="radio"
              aria-checked={mode === id}
              variant={mode === id ? 'contained' : 'outlined'}
              onClick={() => setMode(id)}
            >
              {CASES[id].label}
            </Button>
          ))}
        </Stack>
      </Section>
      <CodeField label={`Kết quả — ${CASES[mode].label}`} value={output} minRows={6} />
    </Stack>
  )
}
