import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Rotate90DegreesCcwIcon from '@mui/icons-material/Rotate90DegreesCcw'
import Rotate90DegreesCwIcon from '@mui/icons-material/Rotate90DegreesCw'
import SyncIcon from '@mui/icons-material/Sync'
import { degrees } from 'pdf-lib'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, openPdf, pdfBlob, type LoadedPdf } from './lib.ts'
import { PageGrid, ResultCard, SinglePdfInput, type OutputFile } from './parts.tsx'
import { useThumbnails } from './thumbs.ts'

export default function RotatePdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  /** Góc xoay thêm theo chiều kim đồng hồ cho từng trang: 0/90/180/270 */
  const [angles, setAngles] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const thumbs = useThumbnails(pdf)

  const reset = () => {
    setOutput(null)
    setError('')
  }

  const rotate = (delta: number) => {
    if (!pdf) return
    const targets = selected.length > 0 ? new Set(selected) : null
    setAngles((list) =>
      Array.from({ length: pdf.pageCount }, (_, i) =>
        !targets || targets.has(i) ? ((list[i] ?? 0) + delta + 360) % 360 : (list[i] ?? 0),
      ),
    )
    reset()
  }

  const changed = angles.filter((a) => a !== 0).length

  const save = async () => {
    if (!pdf) return
    setBusy(true)
    reset()
    try {
      const doc = await openPdf(pdf.bytes)
      doc.getPages().forEach((page, i) => {
        const extra = angles[i] ?? 0
        if (extra !== 0) page.setRotation(degrees((page.getRotation().angle + extra) % 360))
      })
      setOutput({
        name: `${baseName(pdf.file.name)}-xoay.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: `đã xoay ${changed} trang`,
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const scope = selected.length > 0 ? `${selected.length} trang đã chọn` : 'tất cả trang'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Xoay PDF"
        description="Xoay tất cả hoặc chỉ những trang bạn chọn theo bội số 90°. Nội dung không bị nén lại."
      />
      <SinglePdfInput
        pdf={pdf}
        disabled={busy}
        onChange={(p) => {
          setPdf(p)
          setSelected([])
          setAngles([])
          reset()
        }}
      />

      {pdf && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Button
                variant="outlined"
                startIcon={<Rotate90DegreesCcwIcon />}
                disabled={busy}
                onClick={() => rotate(-90)}
              >
                Trái 90°
              </Button>
              <Button
                variant="outlined"
                startIcon={<Rotate90DegreesCwIcon />}
                disabled={busy}
                onClick={() => rotate(90)}
              >
                Phải 90°
              </Button>
              <Button variant="outlined" startIcon={<SyncIcon />} disabled={busy} onClick={() => rotate(180)}>
                180°
              </Button>
              <Typography variant="body2" color="text.secondary">
                Áp dụng cho {scope}.
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                size="small"
                disabled={busy}
                onClick={() => setSelected(Array.from({ length: pdf.pageCount }, (_, i) => i))}
              >
                Chọn tất cả
              </Button>
              <Button size="small" disabled={busy || selected.length === 0} onClick={() => setSelected([])}>
                Bỏ chọn
              </Button>
              <Button
                size="small"
                color="inherit"
                disabled={busy || changed === 0}
                onClick={() => {
                  setAngles([])
                  reset()
                }}
              >
                Đặt lại góc xoay
              </Button>
            </Stack>
            <PageGrid
              pageCount={pdf.pageCount}
              thumbs={thumbs}
              selected={selected}
              rotations={angles}
              disabled={busy}
              onToggle={(i) =>
                setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))
              }
            />
          </Stack>
        </Paper>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">Không xoay được. {error}</Alert>}

      {pdf && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Button variant="contained" size="large" disabled={busy || changed === 0} onClick={save}>
            Lưu PDF đã xoay
          </Button>
          {changed === 0 && (
            <Typography variant="body2" color="text.secondary">
              Bấm một nút xoay ở trên trước.
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
