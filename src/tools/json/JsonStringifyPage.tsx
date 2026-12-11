import { useDeferredValue, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { twoColumns } from './helpers.ts'
import { parse, print, SAMPLE } from './lib.ts'
import { OpenFileButton } from './parts.tsx'

type Mode = 'stringify' | 'unescape' | 'oneline'

const COPY: Record<Mode, { input: string; output: string; hint: string }> = {
  stringify: {
    input: 'JSON hoặc văn bản bất kỳ',
    output: 'Chuỗi JSON (đã thoát ký tự)',
    hint: 'Bọc nội dung thành một chuỗi JSON: thêm dấu nháy kép và thoát " \\ xuống dòng… — để nhúng JSON vào trong JSON khác hoặc vào mã nguồn.',
  },
  unescape: {
    input: 'Chuỗi JSON đã thoát ký tự',
    output: 'Nội dung gốc',
    hint: 'Gỡ lớp thoát ký tự: "{\\"a\\":1}" trở lại thành {"a":1}. Có hay không có dấu nháy kép bao ngoài đều được.',
  },
  oneline: {
    input: 'JSON nhiều dòng',
    output: 'JSON một dòng',
    hint: 'Gộp JSON về đúng một dòng, bỏ mọi khoảng trắng thừa.',
  },
}

type Out = { ok: true; text: string } | { ok: false; message: string } | null

function unescapeLiteral(text: string): Out {
  const t = text.trim()
  const candidates = t.startsWith('"') && t.endsWith('"') && t.length >= 2 ? [t] : [`"${t}"`, `"${t.replace(/(?<!\\)"/g, '\\"')}"`]
  for (const c of candidates) {
    try {
      const v: unknown = JSON.parse(c)
      if (typeof v === 'string') return { ok: true, text: v }
    } catch {
      // thử cách tiếp theo
    }
  }
  return { ok: false, message: 'Đây không phải một chuỗi JSON hợp lệ (kiểm tra các dấu \\ và dấu nháy kép).' }
}

export default function JsonStringifyPage() {
  const [mode, setMode] = useState<Mode>('stringify')
  const [input, setInput] = useState('')
  const [compactFirst, setCompactFirst] = useState(true)
  const text = useDeferredValue(input)

  const out = useMemo((): Out => {
    if (text === '') return null
    if (mode === 'unescape') return unescapeLiteral(text)
    const ast = parse(text)
    if (mode === 'oneline') {
      return ast.ok
        ? { ok: true, text: print(ast.ast, '', false) }
        : { ok: false, message: `JSON không hợp lệ ở dòng ${ast.error.line}, cột ${ast.error.column}: ${ast.error.message}` }
    }
    // stringify: nếu là JSON hợp lệ thì có thể gộp một dòng trước cho gọn
    const source = compactFirst && ast.ok ? print(ast.ast, '', false) : text
    return { ok: true, text: JSON.stringify(source) }
  }, [text, mode, compactFirst])

  const output = out?.ok ? out.text : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="JSON Stringify / Escape"
        description="Biến JSON thành chuỗi đã thoát ký tự (stringify / escape), gỡ thoát ngược lại (unescape), hoặc gộp về một dòng."
      />
      <Stack spacing={1.5}>
        <ToggleButtonGroup
          exclusive
          color="primary"
          value={mode}
          onChange={(_, v: Mode | null) => v && setMode(v)}
          aria-label="Chế độ"
          sx={{ flexWrap: 'wrap' }}
        >
          <ToggleButton value="stringify">Thành chuỗi (escape)</ToggleButton>
          <ToggleButton value="unescape">Gỡ chuỗi (unescape)</ToggleButton>
          <ToggleButton value="oneline">Về một dòng</ToggleButton>
        </ToggleButtonGroup>
        <Alert severity="info" variant="outlined">
          {COPY[mode].hint}
        </Alert>
        {mode === 'stringify' && (
          <FormControlLabel
            control={<Switch checked={compactFirst} onChange={(e) => setCompactFirst(e.target.checked)} />}
            label="Nếu là JSON hợp lệ thì gộp một dòng trước khi thoát ký tự"
          />
        )}
      </Stack>
      <Box sx={twoColumns}>
        <CodeField
          label={COPY[mode].input}
          value={input}
          onChange={setInput}
          minRows={12}
          maxRows={22}
          error={out?.ok === false}
          actions={
            <>
              <Button size="small" onClick={() => setInput(mode === 'unescape' ? JSON.stringify(JSON.stringify(JSON.parse(SAMPLE))) : SAMPLE)}>
                Dán mẫu
              </Button>
              <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
              <Button size="small" disabled={!output} onClick={() => { setInput(output); setMode(mode === 'unescape' ? 'stringify' : 'unescape') }}>
                Đảo chiều
              </Button>
            </>
          }
        />
        <CodeField
          label={COPY[mode].output}
          value={output}
          minRows={12}
          maxRows={22}
          actions={
            <Button size="small" disabled={!output} onClick={() => downloadText(output, mode === 'oneline' ? 'data.min.json' : 'data.txt')}>
              Tải về
            </Button>
          }
        />
      </Box>
      {out?.ok === false && <Alert severity="error">{out.message}</Alert>}
    </Stack>
  )
}
