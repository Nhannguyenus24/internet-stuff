import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import { PDFDocument } from 'pdf-lib'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { baseName, errorMessage, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { StatGrid } from '../text/ui.tsx'
import { collectGarbage } from './clean.ts'
import { displaySize, ptToMm } from './geom.ts'
import { clearMetadata, hasXmp, readMeta, sanitizeKey, toLocalInput, writeMeta, type PdfMeta } from './meta.ts'
import { t } from '../../i18n/index.ts'

interface Loaded {
  pdf: LoadedPdf
  meta: PdfMeta
  version: string
  xmp: boolean
  pageSize: string
}

const TEXT_FIELDS: { key: 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'; label: string; hint?: string }[] = [
  { key: 'title', label: t('Tiêu đề') },
  { key: 'author', label: t('Tác giả') },
  { key: 'subject', label: t('Chủ đề') },
  { key: 'keywords', label: t('Từ khoá'), hint: t('Cách nhau bằng dấu phẩy') },
  { key: 'creator', label: t('Phần mềm tạo (Creator)') },
  { key: 'producer', label: t('Phần mềm xuất PDF (Producer)') },
]

async function inspect(pdf: LoadedPdf): Promise<Loaded> {
  const doc = await PDFDocument.load(pdf.bytes, { updateMetadata: false })
  const header = new TextDecoder('latin1').decode(pdf.bytes.subarray(0, 1024))
  const version = /%PDF-(\d\.\d)/.exec(header)?.[1] ?? '?'
  const size = displaySize(doc.getPage(0))
  const mm = (pt: number) => Math.round(ptToMm(pt))
  return {
    pdf,
    meta: readMeta(doc),
    version,
    xmp: hasXmp(doc),
    pageSize: `${mm(size.width)} × ${mm(size.height)} mm`,
  }
}

export default function MetadataPdfPage() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [meta, setMeta] = useState<PdfMeta | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)

  const update = (patch: Partial<PdfMeta>) => {
    setMeta((m) => m && { ...m, ...patch })
    setOutput(null)
  }

  const save = async (wipe: boolean) => {
    if (!loaded || !meta) return
    setBusy(true)
    setError('')
    setOutput(null)
    try {
      const doc = await PDFDocument.load(loaded.pdf.bytes, { updateMetadata: false })
      if (wipe) clearMetadata(doc)
      else writeMeta(doc, meta)
      collectGarbage(doc)
      setOutput({
        name: `${baseName(loaded.pdf.file.name)}${wipe ? '-khong-metadata' : ''}.pdf`,
        blob: pdfBlob(await doc.save()),
        detail: wipe ? t('đã xoá toàn bộ thông tin') : t('đã cập nhật thông tin'),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Sửa thông tin PDF')}
        description={t(
          'Xem và sửa tiêu đề, tác giả, chủ đề, từ khoá, phần mềm tạo, ngày tạo/sửa của file PDF — hoặc xoá sạch mọi thông tin ẩn trước khi gửi đi.',
        )}
      />
      <SinglePdfInput
        pdf={loaded?.pdf ?? null}
        disabled={busy}
        onChange={(p) => {
          setOutput(null)
          setError('')
          if (!p) {
            setLoaded(null)
            setMeta(null)
            return
          }
          inspect(p).then(
            (l) => {
              setLoaded(l)
              setMeta(l.meta)
            },
            (e) => setError(errorMessage(e)),
          )
        }}
      />

      {loaded && meta && (
        <>
          <StatGrid
            min={130}
            items={[
              { label: t('Số trang'), value: loaded.pdf.pageCount },
              { label: t('Phiên bản PDF'), value: loaded.version },
              { label: t('Dung lượng'), value: formatBytes(loaded.pdf.file.size) },
              { label: t('Khổ trang 1'), value: loaded.pageSize },
            ]}
          />

          <Section
            title={t('Thông tin tài liệu')}
            action={
              <Button size="small" color="inherit" disabled={busy} onClick={() => update(loaded.meta)}>
                {t('Hoàn tác thay đổi')}
              </Button>
            }
          >
            <Stack spacing={2}>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                {TEXT_FIELDS.map((f) => (
                  <TextField
                    key={f.key}
                    label={f.label}
                    value={meta[f.key]}
                    disabled={busy}
                    helperText={f.hint}
                    onChange={(e) => update({ [f.key]: e.target.value })}
                    fullWidth
                  />
                ))}
                {(['created', 'modified'] as const).map((key) => (
                  <Stack key={key} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                    <TextField
                      type="datetime-local"
                      label={key === 'created' ? t('Ngày tạo') : t('Ngày sửa')}
                      value={meta[key]}
                      disabled={busy}
                      onChange={(e) => update({ [key]: e.target.value })}
                      slotProps={{ inputLabel: { shrink: true } }}
                      fullWidth
                    />
                    <Button
                      size="small"
                      disabled={busy}
                      onClick={() => update({ [key]: toLocalInput(new Date()) })}
                      sx={{ mt: 1.25, flexShrink: 0 }}
                    >
                      {t('Bây giờ')}
                    </Button>
                  </Stack>
                ))}
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('Mục tự đặt')}
                </Typography>
                <Stack spacing={1.5}>
                  {meta.custom.length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      {t('Không có mục nào khác.')}
                    </Typography>
                  )}
                  {meta.custom.map((c, i) => (
                    <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <TextField
                        size="small"
                        label={t('Tên')}
                        value={c.key}
                        disabled={busy}
                        onChange={(e) =>
                          update({ custom: meta.custom.map((x, k) => (k === i ? { ...x, key: sanitizeKey(e.target.value) } : x)) })
                        }
                        sx={{ width: { xs: '40%', sm: 220 } }}
                      />
                      <TextField
                        size="small"
                        label={t('Giá trị')}
                        value={c.value}
                        disabled={busy}
                        onChange={(e) =>
                          update({ custom: meta.custom.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })
                        }
                        sx={{ flexGrow: 1 }}
                      />
                      <Tooltip title={t('Xoá mục này')}>
                        <IconButton
                          size="small"
                          disabled={busy}
                          aria-label={t('Xoá mục này')}
                          onClick={() => update({ custom: meta.custom.filter((_, k) => k !== i) })}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  ))}
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    disabled={busy}
                    onClick={() => update({ custom: [...meta.custom, { key: '', value: '' }] })}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    {t('Thêm mục')}
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </Section>

          {loaded.xmp && (
            <Alert severity="info">
              {t(
                'File có thêm khối thông tin XMP. Khi lưu, khối này được bỏ đi để mọi trình đọc PDF đều hiện đúng thông tin bạn vừa sửa.',
              )}
            </Alert>
          )}

          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Button variant="contained" size="large" disabled={busy} onClick={() => save(false)}>
              {t('Lưu thông tin')}
            </Button>
            <Button variant="outlined" color="error" disabled={busy} onClick={() => save(true)}>
              {t('Xoá toàn bộ thông tin')}
            </Button>
          </Stack>
        </>
      )}

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{t('Không lưu được. {error}', { error })}</Alert>}
      {output && <ResultCard output={output} />}
    </Stack>
  )
}
