import { useDeferredValue, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { printOrdered, sortJson } from './analyze.ts'
import { jumpTo, twoColumns } from './helpers.ts'
import { parseValue, SAMPLE } from './lib.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'
import { t } from '../../i18n/index.ts'

export default function JsonSortPage() {
  const [input, setInput] = useState('')
  const [descending, setDescending] = useState(false)
  const [recursive, setRecursive] = useState(true)
  const [sortPrimitiveArrays, setSortPrimitiveArrays] = useState(false)
  const [arrayKey, setArrayKey] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const text = useDeferredValue(input)

  const result = useMemo(() => (text.trim() === '' ? null : parseValue(text)), [text])
  const output = useMemo(() => {
    if (!result?.ok) return ''
    return printOrdered(sortJson(result.value, { descending, recursive, sortPrimitiveArrays, arrayKey: arrayKey.trim() }), '  ')
  }, [result, descending, recursive, sortPrimitiveArrays, arrayKey])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('JSON Sorter')}
        description={t('Sắp xếp các khoá của JSON theo bảng chữ cái; tuỳ chọn sắp cả mảng giá trị hoặc mảng đối tượng theo một khoá.')}
      />
      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={descending ? 'desc' : 'asc'}
          onChange={(_, v: string | null) => v && setDescending(v === 'desc')}
          aria-label={t('Thứ tự sắp xếp')}
        >
          <ToggleButton value="asc">{t('A → Z')}</ToggleButton>
          <ToggleButton value="desc">{t('Z → A')}</ToggleButton>
        </ToggleButtonGroup>
        <FormControlLabel
          control={<Switch checked={recursive} onChange={(e) => setRecursive(e.target.checked)} />}
          label={t('Sắp cả các đối tượng lồng bên trong')}
        />
        <FormControlLabel
          control={<Switch checked={sortPrimitiveArrays} onChange={(e) => setSortPrimitiveArrays(e.target.checked)} />}
          label={t('Sắp mảng số / chuỗi')}
        />
        <TextField
          size="small"
          label={t('Sắp mảng đối tượng theo khoá')}
          value={arrayKey}
          onChange={(e) => setArrayKey(e.target.value)}
          placeholder={t('vd: id')}
          sx={{ width: 280 }}
          slotProps={{ htmlInput: { spellCheck: false } }}
        />
      </Stack>
      <Box sx={twoColumns}>
        <Box ref={wrap}>
          <CodeField
            label={t('JSON đầu vào')}
            value={input}
            onChange={setInput}
            placeholder='{"b": 1, "a": 2}'
            minRows={14}
            maxRows={24}
            noWrap
            error={result?.ok === false}
            actions={
              <>
                <Button size="small" onClick={() => setInput(SAMPLE)}>
                  {t('Dán mẫu')}
                </Button>
                <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
              </>
            }
          />
        </Box>
        <CodeField
          label={t('JSON đã sắp xếp')}
          value={output}
          minRows={14}
          maxRows={24}
          noWrap
          actions={
            <Button size="small" disabled={!output} onClick={() => downloadText(output, 'sorted.json', 'application/json')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
      {result?.ok === false && (
        <ErrorAlert text={text} error={result.error} onJump={() => jumpTo(wrap, result.error.offset)} />
      )}
    </Stack>
  )
}
