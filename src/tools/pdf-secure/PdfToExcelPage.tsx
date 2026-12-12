import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import TableViewIcon from '@mui/icons-material/TableView'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { baseName, errorMessage, openWithPdfjs, PasswordNeededError, type PdfInfo } from './inspect.ts'
import PasswordField from './PasswordField.tsx'
import { SecurePdfInput } from './parts.tsx'
import {
  extractTables,
  mergeTables,
  parseNumber,
  rowsToCsv,
  tablesToXlsx,
  type DecimalMode,
  type PageTable,
} from './table.ts'
import { t, tRich } from '../../i18n/index.ts'

const PREVIEW_ROWS = 60

export default function PdfToExcelPage() {
  const [info, setInfo] = useState<PdfInfo | null>(null)
  const [password, setPassword] = useState('')
  const [tables, setTables] = useState<PageTable[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ page: 0, total: 0 })
  const [error, setError] = useState('')
  const [layout, setLayout] = useState<'pages' | 'merged'>('pages')
  const [detectNumbers, setDetectNumbers] = useState(true)
  const [decimal, setDecimal] = useState<DecimalMode>('auto')
  const [previewPage, setPreviewPage] = useState(0)

  const read = async (target: PdfInfo, pw: string) => {
    setBusy(true)
    setError('')
    setTables(null)
    setProgress({ page: 0, total: target.pageCount ?? 0 })
    try {
      const doc = await openWithPdfjs(target.bytes, pw || undefined)
      const result = await extractTables(doc, (page, total) => setProgress({ page, total }))
      await doc.loadingTask.destroy()
      setTables(result)
      setPreviewPage(0)
    } catch (e) {
      setError(e instanceof PasswordNeededError ? t('Hãy nhập mật khẩu của file.') : errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const filled = useMemo(() => tables?.filter((tb) => tb.rows.length > 0) ?? [], [tables])
  const emptyPages = (tables?.length ?? 0) - filled.length
  const sheets = useMemo(() => {
    if (!tables) return []
    if (layout === 'merged') return [{ name: t('Tất cả'), rows: mergeTables(filled) }]
    return filled.map((tb) => ({ name: t('Trang {n}', { n: tb.page }), rows: tb.rows }))
  }, [tables, filled, layout])
  const preview = sheets[Math.min(previewPage, Math.max(0, sheets.length - 1))]
  const name = info ? baseName(info.file.name) : 'pdf'

  const saveXlsx = async () => {
    try {
      downloadBlob(await tablesToXlsx(sheets, { detectNumbers, decimal }), `${name}.xlsx`)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const saveCsv = () => downloadBlob(rowsToCsv(mergeTables(filled)), `${name}.csv`)

  const ocrLink = (c: string) => (
    <Link component={RouterLink} to="/pdf/to-image">
      {c}
    </Link>
  )
  const ocrLink2 = (c: string) => (
    <Link component={RouterLink} to="/image/ocr">
      {c}
    </Link>
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('PDF sang Excel')}
        description={t(
          'Lấy bảng và số liệu trong PDF ra file Excel (.xlsx) hoặc CSV. Tự nhận cột, đổi số như 1.234,56 thành số thật để tính toán.',
        )}
        note={t('Xử lý ngay trên máy bạn — file không được tải lên đâu cả.')}
      />
      <SecurePdfInput
        info={info}
        disabled={busy}
        onChange={(i) => {
          setInfo(i)
          setPassword('')
          setTables(null)
          setError('')
          if (i && !i.needsPassword) void read(i, '')
        }}
      />

      {info?.needsPassword && !tables && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={1.5}>
            <Typography>{t('File này cần mật khẩu để mở. Nhập mật khẩu bạn được cung cấp:')}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <PasswordField
                label={t('Mật khẩu của file')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && password && !busy) void read(info, password)
                }}
                disabled={busy}
                fullWidth
              />
              <Button
                variant="contained"
                disabled={busy || !password}
                onClick={() => void read(info, password)}
                sx={{ flexShrink: 0 }}
              >
                {t('Mở file')}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      {busy && (
        <Stack spacing={0.5}>
          <LinearProgress
            variant={progress.total > 0 ? 'determinate' : 'indeterminate'}
            value={progress.total > 0 ? (progress.page / progress.total) * 100 : 0}
          />
          {progress.total > 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('Đang đọc trang {page}/{total}…', progress)}
            </Typography>
          )}
        </Stack>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      {tables && filled.length === 0 && (
        <Alert severity="warning">
          {tRich(
            'Không tìm thấy chữ nào trong PDF — có vẻ đây là bản scan (chỉ có ảnh). Hãy <a>chuyển trang PDF sang ảnh</a> rồi dùng <b>Nhận dạng chữ trong ảnh (OCR)</b>.',
            { a: ocrLink, b: ocrLink2 },
          )}
        </Alert>
      )}

      {tables && filled.length > 0 && (
        <>
          {emptyPages > 0 && (
            <Alert severity="info">
              {tRich(
                '{count} trang không có chữ (có thể là ảnh scan) nên bị bỏ qua. Với các trang này, hãy dùng <b>Nhận dạng chữ trong ảnh (OCR)</b>.',
                { count: emptyPages, b: ocrLink2 },
              )}
            </Alert>
          )}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={layout}
                  onChange={(_, v) => {
                    if (v) {
                      setLayout(v)
                      setPreviewPage(0)
                    }
                  }}
                >
                  <ToggleButton value="pages">{t('Mỗi trang một sheet')}</ToggleButton>
                  <ToggleButton value="merged">{t('Gộp vào một sheet')}</ToggleButton>
                </ToggleButtonGroup>
                <FormControlLabel
                  control={<Switch checked={detectNumbers} onChange={(e) => setDetectNumbers(e.target.checked)} />}
                  label={t('Đổi chữ số thành số')}
                />
                {detectNumbers && (
                  <TextField
                    select
                    size="small"
                    label={t('Dấu thập phân')}
                    value={decimal}
                    onChange={(e) => setDecimal(e.target.value as DecimalMode)}
                    sx={{ minWidth: 200 }}
                  >
                    <MenuItem value="auto">{t('Tự nhận')}</MenuItem>
                    <MenuItem value="comma">{t('Dấu phẩy (1.234,56)')}</MenuItem>
                    <MenuItem value="dot">{t('Dấu chấm (1,234.56)')}</MenuItem>
                  </TextField>
                )}
              </Stack>

              {sheets.length > 1 && (
                <TextField
                  select
                  size="small"
                  label={t('Xem trước')}
                  value={Math.min(previewPage, sheets.length - 1)}
                  onChange={(e) => setPreviewPage(Number(e.target.value))}
                  sx={{ maxWidth: 240 }}
                >
                  {sheets.map((s, i) => (
                    <MenuItem key={s.name} value={i}>
                      {s.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {preview && (
                <PreviewTable rows={preview.rows} detectNumbers={detectNumbers} decimal={decimal} />
              )}
              <Typography variant="body2" color="text.secondary">
                {t(
                  'Ô được nhận là số hiện màu xanh, căn phải. Bảng phức tạp (ô gộp, nhiều dòng trong một ô) có thể cần chỉnh lại trong Excel.',
                )}
              </Typography>
            </Stack>
          </Paper>

          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" size="large" startIcon={<TableViewIcon />} onClick={saveXlsx}>
              {t('Tải file Excel (.xlsx)')}
            </Button>
            <Button variant="outlined" size="large" startIcon={<DownloadIcon />} onClick={saveCsv}>
              {sheets.length > 1 ? t('Tải CSV (gộp mọi trang)') : t('Tải CSV')}
            </Button>
          </Stack>
        </>
      )}
    </Stack>
  )
}

function PreviewTable({ rows, detectNumbers, decimal }: { rows: string[][]; detectNumbers: boolean; decimal: DecimalMode }) {
  const columns = Math.max(0, ...rows.map((r) => r.length))
  const shown = rows.slice(0, PREVIEW_ROWS)
  return (
    <Box sx={{ overflow: 'auto', maxHeight: 480, border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Box
        component="table"
        sx={{
          borderCollapse: 'collapse',
          fontSize: '0.9375rem',
          minWidth: '100%',
          '& td, & th': {
            border: 1,
            borderColor: 'divider',
            px: 1,
            py: 0.5,
            whiteSpace: 'nowrap',
            maxWidth: 320,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          },
          '& th': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 500, position: 'sticky', top: 0 },
        }}
      >
        <thead>
          <tr>
            <th />
            {Array.from({ length: columns }, (_, c) => (
              <th key={c}>{colName(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, r) => (
            <tr key={r}>
              <Box component="th" sx={{ textAlign: 'right' }}>
                {r + 1}
              </Box>
              {Array.from({ length: columns }, (_, c) => {
                const v = row[c] ?? ''
                const isNum = detectNumbers && v !== '' && parseNumber(v, decimal) !== null
                return (
                  <Box
                    component="td"
                    key={c}
                    title={v}
                    sx={isNum ? { textAlign: 'right', color: 'primary.main', fontVariantNumeric: 'tabular-nums' } : undefined}
                  >
                    {v}
                  </Box>
                )
              })}
            </tr>
          ))}
        </tbody>
      </Box>
      {rows.length > PREVIEW_ROWS && (
        <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
          {t('… và {count} dòng nữa (có đủ trong file tải về).', { count: rows.length - PREVIEW_ROWS })}
        </Typography>
      )}
    </Box>
  )
}

/** 0 → A, 25 → Z, 26 → AA */
function colName(i: number): string {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
