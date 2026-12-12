import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import { DELIMITERS, detectDelimiter, parseCsv, toCsv } from './csv.ts'
import { readXlsx, rowsToXlsx, type Sheet } from './xlsx.ts'

const PREVIEW_ROWS = 8
const PREVIEW_COLS = 12
const PREVIEW_CHARS = 100_000

const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'du-lieu'

function PreviewTable({ rows, header }: { rows: string[][]; header: boolean }) {
  const shown = rows.slice(0, PREVIEW_ROWS)
  const columns = Math.min(PREVIEW_COLS, Math.max(0, ...shown.map((r) => r.length)))
  const totalColumns = Math.max(0, ...rows.map((r) => r.length))
  return (
    <Box>
      <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 2 }}>
        <Table size="small" aria-label={t('Xem trước dữ liệu')}>
          <TableBody>
            {shown.map((row, r) => (
              <TableRow key={r}>
                {Array.from({ length: columns }, (_, c) => (
                  <TableCell
                    key={c}
                    sx={{
                      whiteSpace: 'nowrap',
                      maxWidth: 240,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      fontWeight: header && r === 0 ? 700 : 400,
                    }}
                  >
                    {row[c] ?? ''}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {rows.length > PREVIEW_ROWS || totalColumns > PREVIEW_COLS
          ? t('{rows} dòng × {columns} cột — chỉ xem trước phần đầu', { rows: rows.length, columns: totalColumns })
          : t('{rows} dòng × {columns} cột', { rows: rows.length, columns: totalColumns })}
      </Typography>
    </Box>
  )
}

function DelimiterSelect({
  value,
  onChange,
  auto,
}: {
  value: string
  onChange: (v: string) => void
  auto?: string
}) {
  return (
    <TextField
      select
      size="small"
      label={t('Dấu phân cách')}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ minWidth: 200 }}
    >
      {auto !== undefined && (
        <MenuItem value="auto">
          {t('Tự nhận ({delimiter})', { delimiter: DELIMITERS.find((d) => d.id === auto)?.label ?? auto })}
        </MenuItem>
      )}
      {DELIMITERS.map((d) => (
        <MenuItem key={d.id} value={d.id}>
          {d.label}
        </MenuItem>
      ))}
    </TextField>
  )
}

function CsvToXlsx() {
  const [text, setText] = useState('')
  const [name, setName] = useState('du-lieu')
  const [delimiter, setDelimiter] = useState('auto')
  const [headerRow, setHeaderRow] = useState(true)
  const [detectNumbers, setDetectNumbers] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const detected = useMemo(() => detectDelimiter(text), [text])
  const rows = useMemo(
    () => (text.trim() ? parseCsv(text, delimiter === 'auto' ? detected : delimiter) : []),
    [text, delimiter, detected],
  )

  const load = async ([file]: File[]) => {
    setError('')
    setName(baseName(file.name))
    setText(await file.text())
  }

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      downloadBlob(await rowsToXlsx(rows, { headerRow, detectNumbers }), `${name}.xlsx`)
    } catch (e) {
      setError(t('Không tạo được file XLSX. {message}', { message: e instanceof Error ? e.message : '' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        multiple={false}
        title={t('Kéo thả file CSV vào đây')}
        subtitle={t('hoặc bấm để chọn — cũng có thể dán nội dung vào ô bên dưới')}
        onFiles={load}
      />
      <CodeField
        label={t('Nội dung CSV')}
        value={text}
        onChange={setText}
        noWrap
        minRows={5}
        maxRows={12}
        placeholder={'Họ tên,Tuổi,Thành phố\nNguyễn Văn A,30,"Hà Nội"'}
        actions={
          <Button
            size="small"
            onClick={() =>
              setText('Họ tên,Tuổi,Thành phố,Ghi chú\nNguyễn Văn A,30,Hà Nội,"Thích phở, bún chả"\nTrần Thị B,25,Đà Nẵng,"Nói: ""xin chào"""\nLê C,41,TP. Hồ Chí Minh,Mã 00123\n')
            }
          >
            {t('Mẫu')}
          </Button>
        }
      />
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <DelimiterSelect value={delimiter} onChange={setDelimiter} auto={detected} />
          <FormControlLabel
            control={<Switch checked={headerRow} onChange={(e) => setHeaderRow(e.target.checked)} />}
            label={t('Dòng đầu là tiêu đề (in đậm, cố định)')}
          />
          <FormControlLabel
            control={<Switch checked={detectNumbers} onChange={(e) => setDetectNumbers(e.target.checked)} />}
            label={t('Tự nhận ô số')}
          />
        </Stack>
      </Paper>
      {rows.length > 0 && <PreviewTable rows={rows} header={headerRow} />}
      {error && <Alert severity="error">{error}</Alert>}
      <Box>
        <Button
          variant="contained"
          size="large"
          startIcon={<DownloadIcon />}
          disabled={rows.length === 0 || busy}
          onClick={save}
        >
          {busy ? t('Đang tạo…') : t('Tải file XLSX')}
        </Button>
      </Box>
    </Stack>
  )
}

function XlsxToCsv() {
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [index, setIndex] = useState(0)
  const [name, setName] = useState('du-lieu')
  const [delimiter, setDelimiter] = useState(',')
  const [bom, setBom] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const sheet = sheets[index]
  const csv = useMemo(() => (sheet ? toCsv(sheet.rows, delimiter) : ''), [sheet, delimiter])

  const load = async ([file]: File[]) => {
    setBusy(true)
    setError('')
    setSheets([])
    try {
      const loaded = await readXlsx(await file.arrayBuffer())
      if (loaded.length === 0) throw new Error('empty')
      setSheets(loaded)
      setIndex(0)
      setName(baseName(file.name))
    } catch {
      setError(
        t('Không đọc được file này. Chỉ hỗ trợ .xlsx — không đọc được .xls đời cũ hoặc file có mật khẩu.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    const suffix = sheets.length > 1 ? `-${sheet.name}` : ''
    downloadBlob(
      new Blob([bom ? '﻿' : '', csv], { type: 'text/csv;charset=utf-8' }),
      `${name}${suffix}.csv`,
    )
  }

  return (
    <Stack spacing={3}>
      <FileDropzone
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        multiple={false}
        title={t('Kéo thả file XLSX vào đây')}
        subtitle={t('hoặc bấm để chọn một file Excel (.xlsx)')}
        onFiles={load}
      />
      {busy && <Typography color="text.secondary">{t('Đang đọc file…')}</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      {sheet && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <TextField
                select
                size="small"
                label={t('Trang tính')}
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
                sx={{ minWidth: 200 }}
              >
                {sheets.map((s, i) => (
                  <MenuItem key={i} value={i}>
                    {t('{name} ({count} dòng)', { name: s.name, count: s.rows.length })}
                  </MenuItem>
                ))}
              </TextField>
              <DelimiterSelect value={delimiter} onChange={setDelimiter} />
              <FormControlLabel
                control={<Switch checked={bom} onChange={(e) => setBom(e.target.checked)} />}
                label={t('Thêm BOM UTF-8 (để Excel hiện đúng tiếng Việt)')}
              />
            </Stack>
          </Paper>
          <PreviewTable rows={sheet.rows} header={false} />
          <CodeField
            label={csv.length > PREVIEW_CHARS ? t('CSV (xem trước phần đầu)') : 'CSV'}
            value={csv.length > PREVIEW_CHARS ? csv.slice(0, PREVIEW_CHARS) + '…' : csv}
            noWrap
            minRows={5}
            maxRows={12}
          />
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" size="large" startIcon={<DownloadIcon />} onClick={save}>
              {t('Tải file CSV')}
            </Button>
            <CopyButton text={csv} label={t('Chép toàn bộ')} size="medium" />
          </Stack>
        </>
      )}
    </Stack>
  )
}

export default function CsvXlsxPage() {
  const [direction, setDirection] = useState<'csv' | 'xlsx'>('csv')
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('CSV ↔ XLSX')}
        description={t('Đổi file CSV thành bảng tính Excel (.xlsx) và xuất trang tính Excel ra CSV.')}
      />
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        color="primary"
        value={direction}
        onChange={(_, v: 'csv' | 'xlsx' | null) => v && setDirection(v)}
        aria-label={t('Chiều chuyển đổi')}
      >
        <ToggleButton value="csv">CSV → XLSX</ToggleButton>
        <ToggleButton value="xlsx">XLSX → CSV</ToggleButton>
      </ToggleButtonGroup>
      {/* Giữ cả hai phía trong cây để không mất dữ liệu khi đổi chiều */}
      <Box sx={{ display: direction === 'csv' ? 'block' : 'none' }}>
        <CsvToXlsx />
      </Box>
      <Box sx={{ display: direction === 'xlsx' ? 'block' : 'none' }}>
        <XlsxToCsv />
      </Box>
    </Stack>
  )
}
