import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import DrawIcon from '@mui/icons-material/Draw'
import EventIcon from '@mui/icons-material/Event'
import SaveIcon from '@mui/icons-material/Save'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, openPdf, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { locale, t } from '../../i18n/index.ts'
import Inspector from './Inspector.tsx'
import { applyObjects, newId, patchText, type EditObject, type TextObject } from './objects.ts'
import PageEditor from './PageEditor.tsx'
import { usePages } from './usePages.ts'
import SignatureMaker, { type Signature } from './SignatureMaker.tsx'

type Tool = 'select' | 'sign' | 'date'

const today = () => {
  try {
    return new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

const dateObject = (page: number, x: number, y: number): TextObject =>
  patchText({ id: newId(), page, kind: 'text', text: today(), fontSize: 11, color: '#000000', bold: false, x, y, w: 0, h: 0 }, {})

export default function SignPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const pages = usePages(pdf)
  const [signature, setSignature] = useState<Signature | null>(null)
  const [making, setMaking] = useState(true)
  const [withDate, setWithDate] = useState(false)
  const [objects, setObjects] = useState<EditObject[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tool, setTool] = useState<Tool>('select')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const urls = useRef(new Set<string>())

  const choosePdf = (next: LoadedPdf | null) => {
    setPdf(next)
    setObjects([])
    setSelectedId(null)
    setOutput(null)
    setError('')
  }
  useEffect(() => {
    const set = urls.current
    return () => set.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const changeObjects = (next: EditObject[]) => {
    setObjects(next)
    setOutput(null)
  }
  const selected = objects.find((o) => o.id === selectedId) ?? null

  const place = (page: number, x: number, y: number, pageW: number): EditObject | EditObject[] | null => {
    if (tool === 'date') {
      setTool('select')
      return dateObject(page, x, y - 7)
    }
    if (tool !== 'sign' || !signature) return null
    const w = Math.min(180, pageW * 0.35)
    const h = (w * signature.height) / signature.width
    const sig: EditObject = {
      id: newId(),
      page,
      kind: 'image',
      bytes: signature.png,
      mime: 'image/png',
      url: signature.url,
      signature: true,
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
    }
    setTool('select')
    if (!withDate) return sig
    // Ngày ký đặt ngay dưới chữ ký, căn giữa
    const d = dateObject(page, sig.x, sig.y + h + 2)
    d.x = sig.x + (w - d.w) / 2
    return [sig, d]
  }

  const save = async () => {
    if (!pdf) return
    setBusy(true)
    setError('')
    setOutput(null)
    try {
      const doc = await openPdf(pdf.bytes)
      await applyObjects(doc, objects)
      setOutput({
        name: `${baseName(pdf.file.name)}-da-ky.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: t('{count} chữ ký', { count: objects.filter((o) => o.kind === 'image').length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const hasSignature = objects.some((o) => o.kind === 'image')

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ký tên vào PDF')}
        description={t('Vẽ, gõ hoặc tải ảnh chữ ký lên rồi đặt vào bất kỳ trang nào, kèm ngày ký nếu cần.')}
        note={t('Xử lý ngay trên máy bạn — file và chữ ký không được tải lên đâu cả.')}
      />
      <SinglePdfInput pdf={pdf} onChange={choosePdf} disabled={busy} />
      {pdf && (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 360px' },
            alignItems: 'start',
          }}
        >
          <Box sx={{ order: { xs: 2, md: 1 }, minWidth: 0 }}>
            <PageEditor
              pages={pages}
              objects={objects}
              onChange={changeObjects}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onPlace={place}
              placing={tool !== 'select'}
              placeHint={
                tool === 'sign'
                  ? t('Bấm vào trang ở chỗ muốn đặt chữ ký')
                  : tool === 'date'
                    ? t('Bấm vào trang ở chỗ muốn ghi ngày')
                    : undefined
              }
            />
          </Box>
          <Stack
            spacing={2}
            sx={{
              order: { xs: 1, md: 2 },
              position: { md: 'sticky' },
              top: { md: 80 },
              maxHeight: { md: 'calc(100vh - 96px)' },
              overflowY: { md: 'auto' },
            }}
          >
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
                {t('1. Tạo chữ ký')}
              </Typography>
              {making || !signature ? (
                <SignatureMaker
                  onDone={(s) => {
                    urls.current.add(s.url)
                    setSignature(s)
                    setMaking(false)
                    setTool('sign')
                  }}
                />
              ) : (
                <Stack spacing={1.5}>
                  <Box
                    sx={{ bgcolor: '#fff', border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, textAlign: 'center' }}
                  >
                    <Box component="img" src={signature.url} alt={t('Chữ ký của bạn')} sx={{ maxWidth: '100%', maxHeight: 100 }} />
                  </Box>
                  <Button color="inherit" onClick={() => setMaking(true)}>
                    {t('Tạo chữ ký khác')}
                  </Button>
                </Stack>
              )}
            </Paper>
            {signature && !making && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
                  {t('2. Đặt vào trang')}
                </Typography>
                <Stack spacing={1.5}>
                  <Button
                    variant={tool === 'sign' ? 'contained' : 'outlined'}
                    size="large"
                    startIcon={<DrawIcon />}
                    onClick={() => setTool(tool === 'sign' ? 'select' : 'sign')}
                  >
                    {hasSignature ? t('Đặt thêm chữ ký') : t('Đặt chữ ký')}
                  </Button>
                  <FormControlLabel
                    control={<Switch checked={withDate} onChange={(e) => setWithDate(e.target.checked)} />}
                    label={t('Ghi ngày ký ({date}) dưới chữ ký', { date: today() })}
                  />
                  <Button
                    variant={tool === 'date' ? 'contained' : 'outlined'}
                    startIcon={<EventIcon />}
                    onClick={() => setTool(tool === 'date' ? 'select' : 'date')}
                  >
                    {t('Thêm ngày ở chỗ khác')}
                  </Button>
                  {tool !== 'select' && (
                    <Alert severity="info">
                      {tool === 'sign' ? t('Bấm vào trang ở chỗ muốn đặt chữ ký') : t('Bấm vào trang ở chỗ muốn ghi ngày')}
                    </Alert>
                  )}
                </Stack>
              </Paper>
            )}
            {selected && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
                  {t('Đối tượng đang chọn')}
                </Typography>
                <Inspector
                  key={selected.id}
                  object={selected}
                  onChange={(o) => changeObjects(objects.map((x) => (x.id === o.id ? o : x)))}
                  onDelete={() => {
                    changeObjects(objects.filter((x) => x.id !== selected.id))
                    setSelectedId(null)
                  }}
                  onDuplicate={(o) => {
                    changeObjects([...objects, o])
                    setSelectedId(o.id)
                  }}
                />
              </Paper>
            )}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<SaveIcon />}
                  disabled={busy || objects.length === 0}
                  onClick={save}
                >
                  {t('Lưu PDF đã ký')}
                </Button>
                {objects.length === 0 && (
                  <Typography variant="body2" color="text.secondary">
                    {t('Chưa đặt chữ ký nào lên trang.')}
                  </Typography>
                )}
                {busy && <LinearProgress />}
                {error && <Alert severity="error">{error}</Alert>}
                {output && <ResultCard output={output} />}
                <Typography variant="body2" color="text.secondary">
                  {t(
                    'Đây là chữ ký hình ảnh (giống ký tay rồi scan), không phải chữ ký số có chứng thư. Với hợp đồng cần chữ ký số, hãy dùng dịch vụ chữ ký số được công nhận.',
                  )}
                </Typography>
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}
    </Stack>
  )
}
