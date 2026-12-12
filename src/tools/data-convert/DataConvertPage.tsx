import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t, tRich } from '../../i18n/index.ts'
import {
  convert,
  DEFAULT_OPTIONS,
  FORMATS,
  isSource,
  isTargetOf,
  SOURCES,
  TARGETS,
  type ConvertOptions,
  type FormatId,
} from './convert.ts'
import { tablePreviewDocument } from './htmlPreview.ts'
import { SAMPLES } from './samples.ts'

interface Props {
  title?: string
  description?: ReactNode
  /** Cặp mặc định khi URL không có ?from=&to= */
  initialFrom?: FormatId
  initialTo?: FormatId
}

const MAX_FILE = 20 * 1024 * 1024

const isTabular = (f: FormatId) => f === 'csv' || f === 'tsv' || f === 'html'
const isTree = (f: FormatId) => f === 'json' || f === 'xml' || f === 'yaml'

/** Bộ chuyển đổi vạn năng JSON / XML / YAML / CSV / TSV / bảng HTML / chuỗi. */
export default function DataConvertPage({
  title = t('Chuyển đổi dữ liệu'),
  description = t('Đổi qua lại giữa JSON, XML, YAML, CSV và TSV; xuất bảng HTML hoặc chuỗi đã thoát ký tự.'),
  initialFrom = 'json',
  initialTo = 'yaml',
}: Props) {
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState('')
  const [options, setOptions] = useState<ConvertOptions>(DEFAULT_OPTIONS)
  const [fileError, setFileError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Cặp định dạng lấy từ URL (?from=csv&to=json) để mỗi cặp đều có đường dẫn riêng
  const qFrom = params.get('from')?.toLowerCase()
  const qTo = params.get('to')?.toLowerCase()
  const from: FormatId = isSource(qFrom) ? qFrom : initialFrom
  const to: FormatId = isTargetOf(from, qTo)
    ? qTo
    : isTargetOf(from, initialTo) && !isSource(qFrom)
      ? initialTo
      : TARGETS[from][0]

  const setPair = (nextFrom: FormatId, nextTo: FormatId) =>
    setParams({ from: nextFrom, to: nextTo }, { replace: true })

  const changeFrom = (next: FormatId) => {
    // Giữ đích nếu còn hợp lệ; chọn trùng đích thì coi như đảo chiều
    const nextTo = isTargetOf(next, to) ? to : next === to && isTargetOf(next, from) ? from : TARGETS[next][0]
    setPair(next, nextTo)
  }

  const set = (p: Partial<ConvertOptions>) => setOptions((o) => ({ ...o, ...p }))

  const deferredInput = useDeferredValue(input)
  const { output, error } = useMemo(() => {
    try {
      return { output: convert(deferredInput, from, to, options), error: '' }
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [deferredInput, from, to, options])

  const canSwap = isSource(to) && isTargetOf(to, from)
  const swap = () => {
    if (!canSwap) return
    if (output) setInput(output)
    setPair(to, from)
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    setFileError('')
    if (file.size > MAX_FILE) {
      setFileError(t('File quá lớn ({size} MB) — tối đa 20 MB.', { size: (file.size / 1024 / 1024).toFixed(1) }))
      return
    }
    try {
      setInput(await file.text())
    } catch {
      setFileError(t('Không đọc được file này.'))
    }
  }

  const download = () => {
    const info = FORMATS[to]
    // BOM để Excel mở CSV tiếng Việt không lỗi font
    const body = to === 'csv' ? `﻿${output}` : output
    downloadText(body, `du-lieu.${info.ext}`, `${info.mime};charset=utf-8`)
  }

  const fromInfo = FORMATS[from]
  const toInfo = FORMATS[to]
  const tabularIn = from === 'csv' || from === 'tsv'
  const tabularOut = isTabular(to)

  const show = {
    indent: (isTree(to) && !(from === 'string' && to === 'xml')) || to === 'html',
    csvIn: from === 'csv',
    csvOut: to === 'csv',
    headerRow: tabularIn || tabularOut,
    flatten: tabularOut && !tabularIn,
    unflatten: tabularIn && isTree(to),
    detectTypes: (tabularIn && isTree(to)) || (from === 'xml' && to !== 'string'),
    xmlAttributes: from === 'xml' && to !== 'string',
    xmlNames: to === 'xml' && from !== 'string',
    stringMinify: from === 'json' && to === 'string',
  }

  return (
    <Stack spacing={3}>
      <ToolHeader title={title} description={description} />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TextField
              select
              fullWidth
              label={t('Từ')}
              value={from}
              onChange={(e) => changeFrom(e.target.value as FormatId)}
              slotProps={{ htmlInput: { 'aria-label': t('Định dạng nguồn') } }}
            >
              {SOURCES.map((f) => (
                <MenuItem key={f} value={f}>
                  {FORMATS[f].label}
                </MenuItem>
              ))}
            </TextField>
            <Tooltip title={canSwap ? t('Đảo chiều (lấy kết quả làm đầu vào)') : t('Cặp này không đảo chiều được')}>
              <span>
                <IconButton onClick={swap} disabled={!canSwap} aria-label={t('Đảo chiều chuyển đổi')} color="primary">
                  <SwapHorizIcon />
                </IconButton>
              </span>
            </Tooltip>
            <TextField
              select
              fullWidth
              label={t('Sang')}
              value={to}
              onChange={(e) => setPair(from, e.target.value as FormatId)}
              slotProps={{ htmlInput: { 'aria-label': t('Định dạng đích') } }}
            >
              {TARGETS[from].map((f) => (
                <MenuItem key={f} value={f}>
                  {FORMATS[f].label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'center',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
            }}
          >
            {show.indent && (
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" id="dc-indent">
                  {t('Thụt lề')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  aria-labelledby="dc-indent"
                  value={options.indent}
                  onChange={(_, v: ConvertOptions['indent'] | null) => v && set({ indent: v })}
                >
                  <ToggleButton value={2}>2</ToggleButton>
                  <ToggleButton value={4}>4</ToggleButton>
                  <ToggleButton value="tab" disabled={to === 'yaml'}>
                    Tab
                  </ToggleButton>
                </ToggleButtonGroup>
              </Stack>
            )}
            {show.csvIn && (
              <TextField
                select
                size="small"
                label={t('Dấu phân cách của CSV nguồn')}
                value={options.csvInDelimiter}
                onChange={(e) => set({ csvInDelimiter: e.target.value as ConvertOptions['csvInDelimiter'] })}
              >
                <MenuItem value="auto">{t('Tự nhận diện')}</MenuItem>
                <MenuItem value=",">{t('Dấu phẩy ( , )')}</MenuItem>
                <MenuItem value=";">{t('Chấm phẩy ( ; )')}</MenuItem>
                <MenuItem value={'\t'}>Tab</MenuItem>
                <MenuItem value="|">{t('Gạch đứng ( | )')}</MenuItem>
              </TextField>
            )}
            {show.csvOut && (
              <TextField
                select
                size="small"
                label={t('Dấu phân cách của CSV kết quả')}
                value={options.csvOutDelimiter}
                onChange={(e) => set({ csvOutDelimiter: e.target.value as ConvertOptions['csvOutDelimiter'] })}
              >
                <MenuItem value=",">{t('Dấu phẩy ( , )')}</MenuItem>
                <MenuItem value=";">{t('Chấm phẩy ( ; ) — Excel tiếng Việt')}</MenuItem>
                <MenuItem value="|">{t('Gạch đứng ( | )')}</MenuItem>
              </TextField>
            )}
            {show.xmlNames && (
              <>
                <TextField
                  size="small"
                  label={t('Tên thẻ gốc XML')}
                  value={options.xmlRoot}
                  onChange={(e) => set({ xmlRoot: e.target.value })}
                  slotProps={{ htmlInput: { spellCheck: false } }}
                />
                <TextField
                  size="small"
                  label={t('Tên thẻ cho phần tử mảng')}
                  value={options.xmlItem}
                  onChange={(e) => set({ xmlItem: e.target.value })}
                  slotProps={{ htmlInput: { spellCheck: false } }}
                />
              </>
            )}
            {show.headerRow && (
              <FormControlLabel
                control={<Switch checked={options.headerRow} onChange={(e) => set({ headerRow: e.target.checked })} />}
                label={t('Dòng đầu là tiêu đề cột')}
              />
            )}
            {show.flatten && (
              <FormControlLabel
                control={<Switch checked={options.flatten} onChange={(e) => set({ flatten: e.target.checked })} />}
                label={t('Trải dữ liệu lồng nhau thành cột a.b.c')}
              />
            )}
            {show.unflatten && (
              <FormControlLabel
                control={<Switch checked={options.unflatten} onChange={(e) => set({ unflatten: e.target.checked })} />}
                label={t('Cột a.b.c thành đối tượng lồng nhau')}
              />
            )}
            {show.detectTypes && (
              <FormControlLabel
                control={<Switch checked={options.detectTypes} onChange={(e) => set({ detectTypes: e.target.checked })} />}
                label={t('Tự nhận số và true/false')}
              />
            )}
            {show.xmlAttributes && (
              <FormControlLabel
                control={
                  <Switch checked={options.xmlAttributes} onChange={(e) => set({ xmlAttributes: e.target.checked })} />
                }
                label={t('Giữ thuộc tính của thẻ XML')}
              />
            )}
            {show.stringMinify && (
              <FormControlLabel
                control={<Switch checked={options.stringMinify} onChange={(e) => set({ stringMinify: e.target.checked })} />}
                label={t('Nén JSON thành một dòng trước')}
              />
            )}
          </Box>

          <Hint from={from} to={to} />
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
        {/* key: đổi chế độ xuống dòng thì dựng lại ô, tránh React cảnh báo style overflow chồng nhau */}
        <CodeField
          key={from === 'string' ? 'in-wrap' : 'in-nowrap'}
          label={fromInfo.label}
          value={input}
          onChange={setInput}
          placeholder={t('Dán {format} vào đây…', { format: fromInfo.label })}
          noWrap={from !== 'string'}
          minRows={14}
          maxRows={24}
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLES[from])}>
                {t('Mẫu')}
              </Button>
              <Button size="small" onClick={() => fileRef.current?.click()}>
                {t('Mở file')}
              </Button>
              <Button size="small" color="inherit" disabled={!input} onClick={() => setInput('')}>
                {t('Xoá')}
              </Button>
            </>
          }
        />
        <CodeField
          key={to === 'string' ? 'out-wrap' : 'out-nowrap'}
          label={toInfo.label}
          value={output}
          noWrap={to !== 'string'}
          minRows={14}
          maxRows={24}
          placeholder={t('Kết quả hiện ở đây')}
          actions={
            <Button size="small" startIcon={<DownloadIcon />} disabled={!output} onClick={download}>
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
      <input
        ref={fileRef}
        type="file"
        hidden
        accept={fromInfo.accept}
        onChange={(e) => {
          void openFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {fileError && <Alert severity="error">{fileError}</Alert>}
      {error && (
        <Alert severity="error" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {error}
        </Alert>
      )}

      {to === 'html' && output && (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5 }}>
            {t('Xem trước bảng')}
          </Typography>
          {/* sandbox rỗng: nội dung không chạy được script và không đụng được vào trang này */}
          <Box
            component="iframe"
            title={t('Xem trước bảng HTML')}
            sandbox=""
            srcDoc={tablePreviewDocument(output)}
            sx={{ width: '100%', height: 360, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: '#fff' }}
          />
        </Box>
      )}
    </Stack>
  )
}

/** Một dòng giải thích cách cặp đang chọn xử lý những chỗ dễ gây bất ngờ. */
function Hint({ from, to }: { from: FormatId; to: FormatId }) {
  let text: ReactNode = null
  if (from === 'xml' && to !== 'string') {
    text = (
      <>
        {tRich(
          'Thuộc tính của thẻ nằm ở khoá có tiền tố <code>@_</code>; chữ bên trong thẻ có thuộc tính nằm ở <code>#text</code>.',
          { code: (c) => <code>{c}</code> },
        )}
        {isTabular(to) && <> {t('Bảng lấy từ danh sách phần tử lặp lại ngay dưới thẻ gốc.')}</>}
      </>
    )
  } else if (to === 'xml' && from !== 'string') {
    text = tRich(
      'Khoá bắt đầu bằng <code>@_</code> thành thuộc tính. Tên không hợp lệ cho thẻ XML (có dấu cách, bắt đầu bằng số…) được đổi thành dấu gạch dưới. Dữ liệu đã có đúng một khoá gốc thì dùng luôn khoá đó làm thẻ gốc.',
      { code: (c) => <code>{c}</code> },
    )
  } else if (isTabular(to) && isTree(from)) {
    text = t('Mỗi phần tử của mảng thành một dòng; cột là hợp tất cả các khoá. Giá trị thiếu để trống.')
  } else if (from === 'string') {
    text = tRich('Dán chuỗi đã thoát ký tự, ví dụ {example} — có hay không có cặp ngoặc kép bao ngoài đều được.', {
      example: <code>{'"{\\"a\\":1}"'}</code>,
    })
  } else if (to === 'string') {
    text = t('Kết quả là một chuỗi nằm trong ngoặc kép, dán thẳng được vào mã nguồn (JSON, JavaScript, Java, C#…).')
  } else if (from === 'yaml') {
    text = t('YAML có nhiều tài liệu ngăn bởi --- sẽ thành một mảng.')
  }
  if (!text) return null
  return (
    <Typography variant="body2" color="text.secondary">
      {text}
    </Typography>
  )
}
