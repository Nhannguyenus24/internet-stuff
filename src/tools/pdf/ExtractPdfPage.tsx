import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import {
  baseName,
  errorMessage,
  formatPages,
  parseRanges,
  pdfBlob,
  pickPages,
  type LoadedPdf,
} from './lib.ts'
import { PageGrid, ResultCard, SinglePdfInput, type OutputFile } from './parts.tsx'
import { useThumbnails } from './thumbs.ts'
import { t } from '../../i18n/index.ts'

export default function ExtractPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  /** Trang đã chọn, theo thứ tự sẽ xuất */
  const [selected, setSelected] = useState<number[]>([])
  const [text, setText] = useState('')
  const [textError, setTextError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const thumbs = useThumbnails(pdf)

  const reset = () => {
    setOutput(null)
    setError('')
  }

  /** Cập nhật từ lưới ảnh → đồng bộ lại ô nhập */
  const select = (next: number[]) => {
    setSelected(next)
    setText(formatPages(next))
    setTextError('')
    reset()
  }

  /** Cập nhật từ ô nhập → đồng bộ lưới ảnh nếu hợp lệ */
  const onText = (value: string) => {
    setText(value)
    reset()
    if (!pdf) return
    if (value.trim() === '') {
      setSelected([])
      setTextError('')
      return
    }
    const { groups, error: e } = parseRanges(value, pdf.pageCount)
    if (e) return setTextError(e)
    setTextError('')
    // Trang lặp lại chỉ giữ lần đầu
    setSelected([...new Set(groups.flat())])
  }

  const extract = async () => {
    if (!pdf) return
    setBusy(true)
    reset()
    try {
      setOutput({
        name: `${baseName(pdf.file.name)}-trich.pdf`,
        blob: pdfBlob(await pickPages(pdf.bytes, selected)),
        detail: t('{count} trang: {pages}', { count: selected.length, pages: formatPages(selected) }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const sorted = selected.every((p, i) => i === 0 || selected[i - 1] < p)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Trích trang PDF')}
        description={t('Chọn những trang cần giữ và xuất thành một PDF mới, theo đúng thứ tự bạn chọn.')}
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          setPdf(p)
          setSelected([])
          setText('')
          setTextError('')
          reset()
        }}
      />

      {pdf && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <TextField
              label={t('Trang cần lấy')}
              placeholder={t('vd: 1-3, 5, 8-10')}
              value={text}
              disabled={busy}
              error={Boolean(textError)}
              helperText={
                textError ||
                t('Gõ số trang hoặc bấm vào ảnh bên dưới. Thứ tự gõ/bấm là thứ tự trong file mới (có {count} trang).', {
                  count: pdf.pageCount,
                })
              }
              onChange={(e) => onText(e.target.value)}
              slotProps={{ htmlInput: { 'aria-label': t('Trang cần lấy') } }}
            />
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                size="small"
                disabled={busy}
                onClick={() => select(Array.from({ length: pdf.pageCount }, (_, i) => i))}
              >
                {t('Chọn tất cả')}
              </Button>
              <Button size="small" disabled={busy || selected.length === 0} onClick={() => select([])}>
                {t('Bỏ chọn')}
              </Button>
              <Button
                size="small"
                disabled={busy || sorted}
                onClick={() => select([...selected].sort((a, b) => a - b))}
              >
                {t('Sắp theo thứ tự gốc')}
              </Button>
            </Stack>
            <PageGrid
              pageCount={pdf.pageCount}
              thumbs={thumbs}
              selected={selected}
              showOrder
              disabled={busy}
              onToggle={(i) =>
                select(selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i])
              }
            />
          </Stack>
        </Paper>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không trích được. {error}', { error })}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Button
            variant="contained"
            size="large"
            disabled={busy || selected.length === 0 || Boolean(textError)}
            onClick={extract}
          >
            {selected.length > 0 ? t('Trích {count} trang', { count: selected.length }) : t('Trích trang')}
          </Button>
          {selected.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('Chưa chọn trang nào.')}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
