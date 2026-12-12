import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { rowsToHtml } from './convert.ts'
import { tablePreviewDocument } from './htmlPreview.ts'
import { readXlsx, type Sheet } from './xlsx.ts'

/** Trên ngưỡng này không đổ mã vào ô văn bản / khung xem trước nữa (trình duyệt sẽ ì) — chỉ cho chép và tải. */
const MAX_INLINE_CHARS = 400_000
const PREVIEW_ROWS = 200

/** Bỏ các dòng và cột trống ở cuối mà Excel hay để lại. */
function trimSheet(rows: string[][]): string[][] {
  let lastRow = rows.length
  while (lastRow > 0 && rows[lastRow - 1].every((c) => c === '')) lastRow--
  const kept = rows.slice(0, lastRow)
  let width = 0
  for (const r of kept) {
    for (let i = r.length; i > width; i--) {
      if (r[i - 1] !== '') {
        width = i
        break
      }
    }
  }
  return kept.map((r) => r.slice(0, width))
}

export default function ExcelHtmlPage() {
  const [file, setFile] = useState<File | null>(null)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [index, setIndex] = useState(0)
  const [headerRow, setHeaderRow] = useState(true)
  const [fullPage, setFullPage] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async (files: File[]) => {
    const f = files[0]
    if (!f) return
    setError('')
    setSheets([])
    setIndex(0)
    setFile(f)
    if (/\.xls$/i.test(f.name)) {
      setError(t('Đây là file .xls đời cũ — hãy mở bằng Excel rồi lưu lại dạng .xlsx.'))
      return
    }
    setLoading(true)
    try {
      const loaded = await readXlsx(await f.arrayBuffer())
      if (loaded.length === 0) throw new Error(t('File không có trang tính nào.'))
      setSheets(loaded)
    } catch (e) {
      setError(
        t('Không đọc được file này — có thể không phải .xlsx hợp lệ hoặc đang đặt mật khẩu. ({message})', {
          message: e instanceof Error ? e.message : String(e),
        }),
      )
    } finally {
      setLoading(false)
    }
  }

  const sheet = sheets[index]
  const rows = useMemo(() => (sheet ? trimSheet(sheet.rows) : []), [sheet])
  const table = useMemo(() => (rows.length > 0 ? rowsToHtml(rows, { headerRow, indent: 2 }) : ''), [rows, headerRow])
  const title = sheet?.name ?? t('Bảng dữ liệu')
  const code = useMemo(
    () => (table && fullPage ? tablePreviewDocument(table, title) : table),
    [table, fullPage, title],
  )
  const preview = useMemo(() => {
    if (rows.length === 0) return ''
    const head = rows.slice(0, PREVIEW_ROWS + (headerRow ? 1 : 0))
    return tablePreviewDocument(rowsToHtml(head, { headerRow, indent: 2 }), title)
  }, [rows, headerRow, title])

  const dataRows = Math.max(0, rows.length - (headerRow ? 1 : 0))
  const columns = rows[0]?.length ?? 0
  const tooBig = code.length > MAX_INLINE_CHARS
  const baseName = (file?.name ?? 'bang').replace(/\.[^.]+$/, '')
  const outName = `${baseName}${sheets.length > 1 && sheet ? `-${sheet.name}` : ''}.html`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Excel sang bảng HTML')}
        description={t('Lấy một trang tính trong file .xlsx và xuất mã <table> sạch, sẵn sàng dán vào trang web hay email.')}
      />

      <FileDropzone
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        multiple={false}
        title={t('Kéo thả file Excel (.xlsx) vào đây')}
        subtitle={t('hoặc bấm để chọn một file')}
        onFiles={(f) => void load(f)}
      />
      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      {sheet && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                {file?.name}{' '}
                <Typography component="span" variant="body2" color="text.secondary">
                  · {file ? formatBytes(file.size) : ''} · {t('{rows} dòng dữ liệu × {columns} cột', { rows: dataRows, columns })}
                </Typography>
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gap: 2,
                  alignItems: 'center',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
                }}
              >
                {sheets.length > 1 && (
                  <TextField
                    select
                    size="small"
                    label={t('Trang tính')}
                    value={index}
                    onChange={(e) => setIndex(Number(e.target.value))}
                  >
                    {sheets.map((s, i) => (
                      <MenuItem key={`${i}-${s.name}`} value={i}>
                        {s.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <FormControlLabel
                  control={<Switch checked={headerRow} onChange={(e) => setHeaderRow(e.target.checked)} />}
                  label={t('Dòng đầu là tiêu đề (<th>)')}
                />
                <FormControlLabel
                  control={<Switch checked={fullPage} onChange={(e) => setFullPage(e.target.checked)} />}
                  label={t('Xuất cả trang HTML kèm CSS kẻ bảng')}
                />
              </Box>
              <Typography variant="body2" color="text.secondary">
                {t(
                  'Chỉ lấy giá trị các ô (công thức lấy kết quả đã tính). Màu sắc, ô gộp, độ rộng cột và hình ảnh trong Excel không được giữ lại.',
                )}
              </Typography>
            </Stack>
          </Paper>

          {rows.length === 0 ? (
            <Alert severity="info">{t('Trang tính này trống.')}</Alert>
          ) : (
            <>
              {tooBig ? (
                <Alert
                  severity="info"
                  action={
                    <Stack direction="row" spacing={1}>
                      <CopyButton text={code} label={t('Chép mã')} />
                      <Button
                        size="small"
                        startIcon={<DownloadIcon />}
                        onClick={() => downloadText(code, outName, 'text/html;charset=utf-8')}
                      >
                        {t('Tải về')}
                      </Button>
                    </Stack>
                  }
                >
                  {t(
                    'Mã HTML dài {size} — không hiện trong ô văn bản để trình duyệt khỏi bị đơ. Hãy chép hoặc tải về.',
                    { size: formatBytes(code.length) },
                  )}
                </Alert>
              ) : (
                <CodeField
                  label={t('Mã HTML')}
                  value={code}
                  noWrap
                  minRows={10}
                  maxRows={20}
                  actions={
                    <Button
                      size="small"
                      startIcon={<DownloadIcon />}
                      onClick={() => downloadText(code, outName, 'text/html;charset=utf-8')}
                    >
                      {t('Tải về')}
                    </Button>
                  }
                />
              )}
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5 }}>
                  {dataRows > PREVIEW_ROWS ? t('Xem trước ({count} dòng đầu)', { count: PREVIEW_ROWS }) : t('Xem trước')}
                </Typography>
                {/* sandbox rỗng: nội dung từ file không chạy được script và không đụng được vào trang này */}
                <Box
                  component="iframe"
                  title={t('Xem trước bảng HTML')}
                  sandbox=""
                  srcDoc={preview}
                  sx={{ width: '100%', height: 420, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: '#fff' }}
                />
              </Box>
            </>
          )}
        </>
      )}
    </Stack>
  )
}
