import { useMemo, useState } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { IoPanel } from './parts.tsx'
import { STRING_OPS, type StringOp, type StringParams } from './stringUtil.ts'
import { locale, t } from '../../i18n/index.ts'

const SAMPLE = `  Xin chào   Việt Nam!  \n\nLiên hệ: lan.nguyen@example.com, ho.tro@example.org\nXem thêm tại https://example.com/huong-dan?trang=2.\nGiá 25.000 đồng, giảm -15%, còn 3 suất.\n  Xin chào   Việt Nam!  `

/** Tham số mặc định hợp lý cho từng thao tác. */
const DEFAULTS: Record<string, Partial<StringParams>> = {
  repeat: { count: 3, text: '\\n' },
  'pad-start': { count: 5, text: '0' },
  'pad-end': { count: 20, text: '.' },
  'number-lines': { count: 1, text: '. ' },
  count: { text: '' },
}

const BASE: StringParams = { count: 1, text: '', caseSensitive: false, unique: true }

export default function StringPage() {
  const [op, setOp] = useState<StringOp>(STRING_OPS[0])
  const [params, setParams] = useState<StringParams>(BASE)
  const [countText, setCountText] = useState('1')
  const [input, setInput] = useState('')

  const choose = (next: StringOp) => {
    const p = { ...BASE, ...DEFAULTS[next.id] }
    setOp(next)
    setParams(p)
    setCountText(String(p.count))
  }

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' }
    try {
      return { output: op.run(input, params), error: '' }
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [input, op, params])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tiện ích chuỗi')}
        description={t('Các thao tác nhanh trên văn bản: đảo ngược, dọn khoảng trắng, lặp, đệm, tạo slug, đánh số dòng, đếm và trích email / URL / số.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Autocomplete
              disableClearable
              options={STRING_OPS}
              groupBy={(o) => o.group}
              getOptionLabel={(o) => o.label}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              value={op}
              onChange={(_, v) => choose(v)}
              sx={{ width: { xs: '100%', sm: 340 } }}
              renderInput={(p) => <TextField {...p} label={t('Thao tác')} size="small" />}
            />
            {op.needs?.count && (
              <TextField
                label={op.needs.count}
                size="small"
                value={countText}
                onChange={(e) => {
                  setCountText(e.target.value)
                  const n = Number(e.target.value)
                  if (e.target.value.trim() !== '' && Number.isFinite(n)) setParams((p) => ({ ...p, count: n }))
                }}
                error={countText.trim() === '' || !Number.isFinite(Number(countText))}
                sx={{ width: 140 }}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
            )}
            {op.needs?.text && (
              <TextField
                label={op.needs.text}
                size="small"
                value={params.text}
                onChange={(e) => setParams((p) => ({ ...p, text: e.target.value }))}
                sx={{ width: 200 }}
                slotProps={{ htmlInput: { spellCheck: false } }}
              />
            )}
            {op.needs?.caseSensitive && (
              <FormControlLabel
                control={
                  <Switch
                    checked={params.caseSensitive}
                    onChange={(e) => setParams((p) => ({ ...p, caseSensitive: e.target.checked }))}
                  />
                }
                label={t('Phân biệt hoa thường')}
              />
            )}
            {op.needs?.unique && (
              <FormControlLabel
                control={
                  <Switch checked={params.unique} onChange={(e) => setParams((p) => ({ ...p, unique: e.target.checked }))} />
                }
                label={t('Bỏ kết quả trùng')}
              />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {op.hint}
          </Typography>
        </Stack>
      </Paper>

      <IoPanel
        input={input}
        onInput={setInput}
        output={output}
        inputLabel={t('Văn bản')}
        placeholder={t('Nhập hoặc dán văn bản…')}
        sample={SAMPLE}
        downloadName="ket-qua.txt"
        rows={10}
        error={error || undefined}
        footer={
          output
            ? t('{chars} ký tự · {lines} dòng', { chars: output.length.toLocaleString(locale()), lines: output.split('\n').length })
            : undefined
        }
      />
    </Stack>
  )
}
