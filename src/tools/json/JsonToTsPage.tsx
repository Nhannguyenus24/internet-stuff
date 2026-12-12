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
import { parseValue, SAMPLE } from './lib.ts'
import { jumpTo, twoColumns } from './helpers.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'
import { jsonToTypescript, type TsOptions } from './toTypescript.ts'
import { t } from '../../i18n/index.ts'

export default function JsonToTsPage() {
  const [input, setInput] = useState('')
  const [rootName, setRootName] = useState('Root')
  const [kind, setKind] = useState<TsOptions['kind']>('interface')
  const [exportTypes, setExportTypes] = useState(true)
  const inputWrap = useRef<HTMLDivElement>(null)
  const text = useDeferredValue(input)

  const parsed = useMemo(() => (text.trim() === '' ? null : parseValue(text)), [text])
  const output = useMemo(
    () => (parsed?.ok ? jsonToTypescript(parsed.value, { rootName, kind, exportTypes }) : ''),
    [parsed, rootName, kind, exportTypes],
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('JSON to TypeScript')}
        description={t('Sinh interface/type TypeScript từ dữ liệu JSON mẫu: tách kiểu lồng nhau, gộp các phần tử mảng, tự đánh dấu trường tuỳ chọn.')}
      />

      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField
          size="small"
          label={t('Tên kiểu gốc')}
          value={rootName}
          onChange={(e) => setRootName(e.target.value)}
          sx={{ width: 180 }}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={kind}
          onChange={(_, v: TsOptions['kind'] | null) => v && setKind(v)}
          aria-label={t('Kiểu khai báo')}
        >
          <ToggleButton value="interface">interface</ToggleButton>
          <ToggleButton value="type">type</ToggleButton>
        </ToggleButtonGroup>
        <FormControlLabel
          control={<Switch checked={exportTypes} onChange={(e) => setExportTypes(e.target.checked)} />}
          label={t('Thêm export')}
        />
      </Stack>

      <Box sx={twoColumns}>
        <Box ref={inputWrap}>
          <CodeField
            label={t('JSON mẫu')}
            value={input}
            onChange={setInput}
            placeholder='{"id": 1, "name": "A"}'
            minRows={16}
            maxRows={28}
            noWrap
            error={parsed?.ok === false}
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
          label="TypeScript"
          value={output}
          minRows={16}
          maxRows={28}
          noWrap
          actions={
            <Button size="small" disabled={!output} onClick={() => downloadText(output, 'types.ts')}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>

      {parsed?.ok === false && (
        <ErrorAlert text={text} error={parsed.error} onJump={() => jumpTo(inputWrap, parsed.error.offset)} />
      )}
    </Stack>
  )
}
