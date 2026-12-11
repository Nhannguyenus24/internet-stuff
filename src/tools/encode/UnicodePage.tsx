import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { decodeUnicode, escapeUnicode, toCodePoints, toHtmlNumeric } from './codec.ts'
import TransformPage, { type TransformMode } from './TransformPage.tsx'

const SAMPLE = 'Tiếng Việt 😀'

export default function UnicodePage() {
  const [all, setAll] = useState(false)
  const modes: TransformMode[] = [
    {
      id: 'escape',
      label: '\\uXXXX',
      inputLabel: 'Văn bản',
      outputLabel: 'Chuỗi escape (JavaScript / JSON)',
      sample: SAMPLE,
      reverse: 'decode',
      run: (s) => escapeUnicode(s, all),
    },
    {
      id: 'codepoints',
      label: 'U+XXXX',
      inputLabel: 'Văn bản',
      outputLabel: 'Mã ký tự (code point)',
      sample: SAMPLE,
      reverse: 'decode',
      run: toCodePoints,
    },
    {
      id: 'html',
      label: '&#x…;',
      inputLabel: 'Văn bản',
      outputLabel: 'Tham chiếu số HTML',
      sample: SAMPLE,
      reverse: 'decode',
      run: (s) => toHtmlNumeric(s, all),
    },
    {
      id: 'decode',
      label: 'Giải mã',
      inputLabel: 'Chuỗi có mã Unicode',
      outputLabel: 'Văn bản',
      placeholder: 'Ti\\u1EBFng Vi\\u1EC7t \\uD83D\\uDE00   hoặc   U+1F600   hoặc   &#x1F600;',
      sample: 'Ti\\u1EBFng Vi\\u1EC7t \\uD83D\\uDE00 = \\u{1F600} = &#x1F600; = &#128512;',
      reverse: 'escape',
      run: decodeUnicode,
    },
  ]
  return (
    <TransformPage
      title="Unicode Converter"
      description="Đổi văn bản sang các dạng mã Unicode (\uXXXX, U+XXXX, &#x…;) và giải mã ngược lại — xử lý đúng emoji và ký tự ngoài BMP."
      modes={modes}
      options={(modeId) =>
        modeId === 'escape' || modeId === 'html' ? (
          <FormControlLabel
            control={<Switch checked={all} onChange={(e) => setAll(e.target.checked)} />}
            label="Đổi cả chữ cái ASCII thường (a–z, 0–9…)"
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {modeId === 'decode'
              ? 'Nhận trộn lẫn \\uXXXX, \\u{…}, \\xXX, U+XXXX, &#x…; và &#…; — phần còn lại giữ nguyên.'
              : 'Mỗi ký tự một mã, cách nhau bằng dấu cách. Emoji ghép sẽ ra nhiều mã.'}
          </Typography>
        )
      }
    />
  )
}
