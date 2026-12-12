import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import { zipSync } from 'fflate'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import {
  baseName,
  errorMessage,
  formatPages,
  parseRanges,
  pdfBlob,
  pickPages,
  type LoadedPdf,
} from './lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from './parts.tsx'
import { t } from '../../i18n/index.ts'

type Mode = 'ranges' | 'every' | 'each'

/** Trả về các nhóm trang cần xuất, hoặc thông báo lỗi. */
function plan(mode: Mode, rangeText: string, everyText: string, pageCount: number) {
  if (mode === 'ranges') return parseRanges(rangeText, pageCount)
  const size = mode === 'each' ? 1 : Number(everyText)
  if (!Number.isInteger(size) || size < 1) return { groups: [], error: t('Nhập số nguyên từ 1 trở lên.') }
  const groups: number[][] = []
  for (let i = 0; i < pageCount; i += size) {
    groups.push(Array.from({ length: Math.min(size, pageCount - i) }, (_, k) => i + k))
  }
  return { groups, error: undefined }
}

export default function SplitPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [mode, setMode] = useState<Mode>('ranges')
  const [rangeText, setRangeText] = useState('')
  const [everyText, setEveryText] = useState('2')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [outputs, setOutputs] = useState<OutputFile[]>([])

  const reset = () => {
    setOutputs([])
    setError('')
  }
  const { groups, error: planError } = pdf
    ? plan(mode, rangeText, everyText, pdf.pageCount)
    : { groups: [], error: undefined }
  const showPlanError = planError && !(mode === 'ranges' && rangeText.trim() === '')

  const split = async () => {
    if (!pdf) return
    setBusy(true)
    reset()
    try {
      const base = baseName(pdf.file.name)
      const pad = String(groups.length).length
      const result: OutputFile[] = []
      for (const [i, group] of groups.entries()) {
        const label = formatPages(group)
        result.push({
          name: `${base}-${String(i + 1).padStart(pad, '0')}-trang-${label.replace(/, /g, '_')}.pdf`,
          blob: pdfBlob(await pickPages(pdf.bytes, group)),
          detail: t('trang {pages}', { pages: label }),
        })
      }
      setOutputs(result)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const downloadZip = async () => {
    if (!pdf) return
    const entries: Record<string, Uint8Array> = {}
    for (const o of outputs) entries[o.name] = new Uint8Array(await o.blob.arrayBuffer())
    // PDF đã nén sẵn → chỉ đóng gói, không nén lại
    const zip = zipSync(entries, { level: 0 })
    downloadBlob(
      new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
      `${baseName(pdf.file.name)}-tach.zip`,
    )
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tách PDF')}
        description={t('Cắt một PDF thành nhiều file: theo khoảng trang, theo từng N trang, hoặc mỗi trang một file.')}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          setPdf(p)
          reset()
        }}
      />

      {pdf && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={mode}
              disabled={busy}
              onChange={(_, m: Mode | null) => {
                if (!m) return
                setMode(m)
                reset()
              }}
            >
              <ToggleButton value="ranges">{t('Theo khoảng trang')}</ToggleButton>
              <ToggleButton value="every">{t('Mỗi N trang')}</ToggleButton>
              <ToggleButton value="each">{t('Từng trang')}</ToggleButton>
            </ToggleButtonGroup>

            {mode === 'ranges' && (
              <TextField
                label={t('Các khoảng trang')}
                placeholder={t('vd: 1-3, 5, 8-10')}
                value={rangeText}
                disabled={busy}
                error={Boolean(showPlanError)}
                helperText={
                  showPlanError
                    ? planError
                    : t(
                        'Mỗi khoảng (cách nhau bằng dấu phẩy) thành một file. Tài liệu có {count} trang; “7-” nghĩa là từ trang 7 đến hết.',
                        { count: pdf.pageCount },
                      )
                }
                onChange={(e) => {
                  setRangeText(e.target.value)
                  reset()
                }}
                slotProps={{ htmlInput: { 'aria-label': t('Các khoảng trang') } }}
              />
            )}
            {mode === 'every' && (
              <TextField
                label={t('Số trang mỗi file')}
                value={everyText}
                disabled={busy}
                error={Boolean(planError)}
                helperText={planError}
                onChange={(e) => {
                  setEveryText(e.target.value)
                  reset()
                }}
                sx={{ maxWidth: 220 }}
                slotProps={{ htmlInput: { inputMode: 'numeric', 'aria-label': t('Số trang mỗi file') } }}
              />
            )}
            {!planError && (
              <Typography variant="body2" color="text.secondary">
                {t('Sẽ tạo {count} file.', { count: groups.length })}
              </Typography>
            )}
          </Stack>
        </Paper>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không tách được. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            size="large"
            disabled={busy || Boolean(planError) || groups.length === 0}
            onClick={split}
          >
            {t('Tách PDF')}
          </Button>
          {outputs.length > 1 && (
            <Button variant="outlined" startIcon={<FolderZipIcon />} onClick={downloadZip}>
              {t('Tải tất cả (.zip)')}
            </Button>
          )}
        </Stack>
      )}

      {outputs.length > 0 && (
        <Stack spacing={1}>
          {outputs.map((o) => (
            <ResultCard key={o.name} output={o} />
          ))}
        </Stack>
      )}
    </Stack>
  )
}
