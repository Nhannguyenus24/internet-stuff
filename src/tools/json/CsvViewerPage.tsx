import { useDeferredValue, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TablePagination from '@mui/material/TablePagination'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import CodeField from '../../components/CodeField.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { columnName, DELIMITERS, detectDelimiter, parseCsv } from './csv.ts'
import { locale, t, tRich } from '../../i18n/index.ts'

const SAMPLE = `id,họ tên,thành phố,điểm,ghi chú
1,Nguyễn Văn A,Hà Nội,8.5,"Thích ""cà phê"", trà"
2,Trần Thị B,Đà Nẵng,9.25,
3,Lê C,"TP. Hồ Chí Minh",7,"Ghi chú
hai dòng"
10,Phạm D,Huế,10,Xuất sắc`

/** File lớn hơn mức này không đổ vào ô văn bản (textarea sẽ rất chậm) */
const TEXTAREA_LIMIT = 200_000

const collator = new Intl.Collator(locale(), { numeric: true, sensitivity: 'base' })
const NUMERIC = /^\s*-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/

function compareCells(a: string, b: string): number {
  if (a === b) return 0
  // Ô trống luôn xuống cuối khi sắp tăng dần
  if (a === '') return 1
  if (b === '') return -1
  if (NUMERIC.test(a) && NUMERIC.test(b)) return Number(a) - Number(b)
  return collator.compare(a, b)
}

export default function CsvViewerPage() {
  const [text, setText] = useState('')
  const [file, setFile] = useState<{ name: string; size: number; text: string } | null>(null)
  const [delimiterChoice, setDelimiterChoice] = useState('auto')
  const [hasHeader, setHasHeader] = useState(true)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ col: number; dir: 'asc' | 'desc' } | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(50)

  const source = useDeferredValue(file ? file.text : text)
  const deferredQuery = useDeferredValue(query)

  const delimiter = useMemo(
    () => (delimiterChoice === 'auto' ? detectDelimiter(source) : delimiterChoice),
    [delimiterChoice, source],
  )
  const all = useMemo(() => parseCsv(source, delimiter), [source, delimiter])

  const { header, body, columns } = useMemo(() => {
    const columns = all.reduce((m, r) => Math.max(m, r.length), 0)
    const first = hasHeader ? all[0] : undefined
    const header = Array.from({ length: columns }, (_, i) => first?.[i]?.trim() || t('Cột {name}', { name: columnName(i) }))
    // Giữ số thứ tự dòng gốc để vẫn tra được sau khi lọc/sắp xếp
    const body = (hasHeader ? all.slice(1) : all).map((cells, i) => ({ n: i + 1, cells }))
    return { header, body, columns }
  }, [all, hasHeader])

  // Chuỗi chữ thường của từng dòng, tính một lần để lọc nhanh
  const haystack = useMemo(() => body.map((r) => r.cells.join('\u0001').toLowerCase()), [body])

  const view = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    const filtered = q ? body.filter((_, i) => haystack[i].includes(q)) : body
    if (!sort) return filtered
    const sign = sort.dir === 'asc' ? 1 : -1
    return [...filtered].sort(
      (a, b) => sign * compareCells(a.cells[sort.col] ?? '', b.cells[sort.col] ?? '') || a.n - b.n,
    )
  }, [body, haystack, deferredQuery, sort])

  const lastPage = Math.max(0, Math.ceil(view.length / rowsPerPage) - 1)
  const safePage = Math.min(page, lastPage)
  const visible = view.slice(safePage * rowsPerPage, (safePage + 1) * rowsPerPage)
  const ragged = useMemo(() => all.some((r) => r.length !== columns), [all, columns])

  const reset = () => {
    setSort(null)
    setPage(0)
    setQuery('')
  }

  const load = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    const content = await f.text()
    reset()
    if (content.length <= TEXTAREA_LIMIT) {
      setFile(null)
      setText(content)
    } else {
      setText('')
      setFile({ name: f.name, size: f.size, text: content })
    }
  }

  const toggleSort = (col: number) => {
    setPage(0)
    setSort((s) =>
      s?.col !== col ? { col, dir: 'asc' } : s.dir === 'asc' ? { col, dir: 'desc' } : null,
    )
  }

  const delimiterLabel = DELIMITERS.find((d) => d.value === delimiter)?.label ?? delimiter

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('CSV Viewer')}
        description={t('Xem file CSV dưới dạng bảng: tự nhận dấu phân cách, sắp xếp theo cột, lọc nhanh, phân trang. Chạy mượt với hàng chục nghìn dòng.')}
      />

      <FileDropzone
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
        title={t('Kéo thả file CSV vào đây')}
        subtitle={t('hoặc bấm để chọn — .csv, .tsv, .txt')}
        multiple={false}
        onFiles={load}
      />

      {file ? (
        <Alert
          severity="info"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setFile(null)
                reset()
              }}
            >
              {t('Bỏ file')}
            </Button>
          }
        >
          {tRich('Đang xem <b>{name}</b> ({size}).', { b: (c) => <b>{c}</b>, name: file.name, size: formatBytes(file.size) })}
        </Alert>
      ) : (
        <CodeField
          label={t('Hoặc dán nội dung CSV')}
          value={text}
          onChange={(v) => {
            setText(v)
            setSort(null)
            setPage(0)
          }}
          placeholder={t('tên,tuổi\nAn,30')}
          minRows={4}
          maxRows={8}
          noWrap
          actions={
            <Button
              size="small"
              onClick={() => {
                reset()
                setText(SAMPLE)
              }}
            >
              {t('Dán mẫu')}
            </Button>
          }
        />
      )}

      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField
          select
          size="small"
          label={t('Dấu phân cách')}
          value={delimiterChoice}
          onChange={(e) => {
            setDelimiterChoice(e.target.value)
            setSort(null)
            setPage(0)
          }}
          sx={{ minWidth: 190 }}
        >
          <MenuItem value="auto">{t('Tự nhận')}</MenuItem>
          {DELIMITERS.map((d) => (
            <MenuItem key={d.value} value={d.value}>
              {d.label}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Switch
              checked={hasHeader}
              onChange={(e) => {
                setHasHeader(e.target.checked)
                setPage(0)
              }}
            />
          }
          label={t('Dòng đầu là tiêu đề')}
        />
        <TextField
          size="small"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(0)
          }}
          placeholder={t('Lọc dòng chứa…')}
          sx={{ flexGrow: 1, minWidth: 200 }}
          slotProps={{
            htmlInput: { 'aria-label': t('Lọc dòng') },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {all.length > 0 && (
        <>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip size="small" label={t('{count} dòng', { count: body.length.toLocaleString(locale()) })} data-testid="csv-rows" />
            <Chip size="small" label={t('{count} cột', { count: columns })} data-testid="csv-cols" />
            <Chip size="small" variant="outlined" label={t('Phân cách: {delimiter}', { delimiter: delimiterLabel })} data-testid="csv-delim" />
            {view.length !== body.length && (
              <Chip
                size="small"
                color="primary"
                label={t('Khớp {count} dòng', { count: view.length.toLocaleString(locale()) })}
                data-testid="csv-matched"
              />
            )}
          </Stack>

          {ragged && (
            <Alert severity="warning">
              {t('Các dòng không có cùng số cột — ô thiếu được để trống. Thử đổi dấu phân cách nếu bảng trông sai.')}
            </Alert>
          )}

          <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
            <TableContainer sx={{ maxHeight: 560 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: 'text.secondary', width: 56 }}>#</TableCell>
                    {header.map((h, i) => (
                      <TableCell
                        key={i}
                        sortDirection={sort?.col === i ? sort.dir : false}
                        sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}
                      >
                        <TableSortLabel
                          active={sort?.col === i}
                          direction={sort?.col === i ? sort.dir : 'asc'}
                          onClick={() => toggleSort(i)}
                        >
                          {h}
                        </TableSortLabel>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.n} hover>
                      <TableCell sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{r.n}</TableCell>
                      {header.map((_, i) => {
                        const cell = r.cells[i] ?? ''
                        return (
                          <TableCell
                            key={i}
                            title={cell.length > 40 ? cell : undefined}
                            sx={{
                              maxWidth: 320,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {cell}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                  {visible.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={columns + 1}>
                        <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                          {t('Không có dòng nào khớp.')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={view.length}
              page={safePage}
              rowsPerPage={rowsPerPage}
              rowsPerPageOptions={[25, 50, 100, 250]}
              labelRowsPerPage={t('Số dòng mỗi trang')}
              labelDisplayedRows={({ from, to, count }) => t('{from}–{to} trong {count}', { from, to, count: count.toLocaleString(locale()) })}
              onPageChange={(_, p) => setPage(p)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(Number(e.target.value))
                setPage(0)
              }}
            />
          </Paper>
        </>
      )}

      {all.length === 0 && source.trim() !== '' && (
        <Alert severity="warning">{t('Không đọc được dòng dữ liệu nào từ nội dung này.')}</Alert>
      )}
      <Box />
    </Stack>
  )
}
