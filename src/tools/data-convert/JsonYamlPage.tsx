import { useState } from 'react'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import { parseAllDocuments, stringify } from 'yaml'
import TransformPage, { type TransformMode } from '../encode/TransformPage.tsx'

const SAMPLE_JSON = `{
  "ten": "Internet Stuff",
  "phien_ban": 1.2,
  "cong_khai": true,
  "tac_gia": { "ten": "Nguyễn Văn A", "email": null },
  "the": ["công cụ", "chuyển đổi", "😀"],
  "mo_ta": "Dòng một\\nDòng hai"
}`

const SAMPLE_YAML = `# Cấu hình mẫu
ten: Internet Stuff
phien_ban: 1.2
cong_khai: true
tac_gia:
  ten: Nguyễn Văn A
  email: null
the:
  - công cụ
  - chuyển đổi
mo_ta: |
  Dòng một
  Dòng hai
`

function parseJson(input: string): unknown {
  try {
    return JSON.parse(input)
  } catch (e) {
    throw new Error(`JSON không hợp lệ: ${e instanceof Error ? e.message : e}`, { cause: e })
  }
}

function parseYaml(input: string): unknown {
  const docs = parseAllDocuments(input)
  for (const doc of docs) {
    const err = doc.errors[0]
    if (err) {
      const pos = err.linePos?.[0]
      throw new Error(
        `YAML không hợp lệ${pos ? ` (dòng ${pos.line}, cột ${pos.col})` : ''}: ${err.message.split('\n')[0]}`,
      )
    }
  }
  if (docs.length === 0) return null
  // Nhiều tài liệu ngăn bởi "---" → thành một mảng
  return docs.length === 1 ? docs[0].toJS() : docs.map((d) => d.toJS())
}

export default function JsonYamlPage() {
  const [indent, setIndent] = useState(2)
  const modes: TransformMode[] = [
    {
      id: 'json-yaml',
      label: 'JSON → YAML',
      inputLabel: 'JSON',
      outputLabel: 'YAML',
      sample: SAMPLE_JSON,
      reverse: 'yaml-json',
      accept: '.json,application/json,text/plain',
      download: { name: 'du-lieu.yaml', mime: 'application/yaml;charset=utf-8' },
      noWrap: true,
      run: (s) => stringify(parseJson(s), { indent }),
    },
    {
      id: 'yaml-json',
      label: 'YAML → JSON',
      inputLabel: 'YAML',
      outputLabel: 'JSON',
      sample: SAMPLE_YAML,
      reverse: 'json-yaml',
      accept: '.yaml,.yml,text/plain',
      download: { name: 'du-lieu.json', mime: 'application/json;charset=utf-8' },
      noWrap: true,
      run: (s) => JSON.stringify(parseYaml(s), null, indent) ?? 'null',
    },
  ]
  return (
    <TransformPage
      title="JSON ↔ YAML"
      description="Chuyển qua lại giữa JSON và YAML — dán nội dung hoặc mở file, kết quả hiện ngay."
      modes={modes}
      options={() => (
        <TextField
          select
          size="small"
          label="Thụt lề"
          value={indent}
          onChange={(e) => setIndent(Number(e.target.value))}
          sx={{ maxWidth: 200 }}
        >
          <MenuItem value={2}>2 dấu cách</MenuItem>
          <MenuItem value={4}>4 dấu cách</MenuItem>
        </TextField>
      )}
    />
  )
}
