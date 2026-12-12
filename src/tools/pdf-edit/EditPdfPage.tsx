import { useEffect, useRef, useState, type ReactElement } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CheckIcon from '@mui/icons-material/Check'
import CropSquareIcon from '@mui/icons-material/CropSquare'
import ImageIcon from '@mui/icons-material/Image'
import NearMeIcon from '@mui/icons-material/NearMe'
import RectangleIcon from '@mui/icons-material/Rectangle'
import SaveIcon from '@mui/icons-material/Save'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, openPdf, pdfBlob, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, SinglePdfInput, type OutputFile } from '../pdf/parts.tsx'
import { t } from '../../i18n/index.ts'
import { fillFields, readFields, type FieldInfo, type FieldValues } from './formFields.ts'
import Inspector from './Inspector.tsx'
import { applyObjects, loadImage, newId, patchText, type EditObject, type ImageObject } from './objects.ts'
import PageEditor from './PageEditor.tsx'
import { usePages } from './usePages.ts'

type Tool = 'select' | 'text' | 'image' | 'whiteout' | 'rect' | 'check'

const TOOLS: { id: Tool; label: string; icon: ReactElement; hint: string }[] = [
  { id: 'select', label: t('Chọn'), icon: <NearMeIcon />, hint: '' },
  { id: 'text', label: t('Chữ'), icon: <TextFieldsIcon />, hint: t('Bấm vào trang ở chỗ muốn thêm chữ') },
  { id: 'image', label: t('Ảnh'), icon: <ImageIcon />, hint: t('Bấm vào trang ở chỗ muốn đặt ảnh') },
  { id: 'whiteout', label: t('Che trắng'), icon: <RectangleIcon />, hint: t('Bấm vào trang ở chỗ muốn che') },
  { id: 'rect', label: t('Khung'), icon: <CropSquareIcon />, hint: t('Bấm vào trang ở chỗ muốn vẽ khung') },
  { id: 'check', label: t('Dấu tích'), icon: <CheckIcon />, hint: t('Bấm vào ô cần đánh dấu tích') },
]

/** Ô form PDF */
function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldInfo
  value: string | boolean
  onChange: (v: string | boolean) => void
}) {
  if (field.kind === 'check') {
    return (
      <FormControlLabel
        control={<Checkbox checked={value === true} onChange={(e) => onChange(e.target.checked)} />}
        label={field.name}
      />
    )
  }
  if (field.kind === 'choice') {
    const id = `field-${field.name}`
    return (
      <FormControl fullWidth>
        <InputLabel id={id}>{field.name}</InputLabel>
        <Select labelId={id} label={field.name} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          <MenuItem value="">
            <em>{t('(để trống)')}</em>
          </MenuItem>
          {field.options.map((o) => (
            <MenuItem key={o} value={o}>
              {o}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    )
  }
  return (
    <TextField
      label={field.name}
      value={String(value)}
      multiline={field.multiline}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{ htmlInput: { maxLength: field.maxLength } }}
      fullWidth
    />
  )
}

export default function EditPdfPage() {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null)
  const pages = usePages(pdf)
  const [objects, setObjects] = useState<EditObject[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tool, setTool] = useState<Tool>('select')
  const [pendingImage, setPendingImage] = useState<Omit<ImageObject, 'id' | 'page' | 'x' | 'y' | 'w' | 'h'> & { ratio: number } | null>(null)
  const [fields, setFields] = useState<FieldInfo[]>([])
  const [values, setValues] = useState<FieldValues>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const urls = useRef(new Set<string>())

  // Đổi file → bỏ mọi thứ đã đặt, đọc các ô form (nếu có)
  const choosePdf = (next: LoadedPdf | null) => {
    setPdf(next)
    setObjects([])
    setSelectedId(null)
    setOutput(null)
    setError('')
    setFields([])
    setValues({})
  }
  useEffect(() => {
    if (!pdf) return
    let alive = true
    openPdf(pdf.bytes)
      .then((doc) => {
        if (!alive) return
        const list = readFields(doc)
        setFields(list)
        setValues(Object.fromEntries(list.map((f) => [f.name, f.value])))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [pdf])
  useEffect(() => {
    const set = urls.current
    return () => set.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const changeObjects = (next: EditObject[]) => {
    setObjects(next)
    setOutput(null)
  }
  const selected = objects.find((o) => o.id === selectedId) ?? null

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    try {
      const img = await loadImage(file)
      const url = URL.createObjectURL(new Blob([img.bytes as Uint8Array<ArrayBuffer>], { type: img.mime }))
      urls.current.add(url)
      setPendingImage({ kind: 'image', bytes: img.bytes, mime: img.mime, url, ratio: img.height / img.width })
      setTool('image')
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const place = (page: number, x: number, y: number, pageW: number): EditObject | null => {
    const base = { id: newId(), page }
    let created: EditObject | null = null
    switch (tool) {
      case 'text': {
        const fontSize = 14
        created = patchText(
          { ...base, kind: 'text', text: t('Nhập chữ'), fontSize, color: '#000000', bold: false, x, y: y - fontSize * 0.6, w: 0, h: 0 },
          {},
        )
        break
      }
      case 'image': {
        if (!pendingImage) return null
        const { ratio, ...img } = pendingImage
        const w = Math.min(200, pageW * 0.4)
        created = { ...base, ...img, x: x - w / 2, y: y - (w * ratio) / 2, w, h: w * ratio }
        break
      }
      case 'whiteout':
        created = { ...base, kind: 'rect', fill: '#ffffff', stroke: null, strokeWidth: 2, x, y, w: 120, h: 28 }
        break
      case 'rect':
        created = { ...base, kind: 'rect', fill: null, stroke: '#c62828', strokeWidth: 2, x, y, w: 140, h: 70 }
        break
      case 'check':
        created = { ...base, kind: 'check', color: '#000000', x: x - 9, y: y - 9, w: 18, h: 18 }
        break
      default:
        return null
    }
    setTool('select')
    return created
  }

  const save = async () => {
    if (!pdf) return
    setBusy(true)
    setError('')
    setOutput(null)
    try {
      const doc = await openPdf(pdf.bytes)
      const changed = Object.fromEntries(
        Object.entries(values).filter(([k, v]) => fields.find((f) => f.name === k)?.value !== v),
      )
      if (Object.keys(changed).length > 0) await fillFields(doc, changed)
      await applyObjects(doc, objects)
      const bytes = await doc.save({ updateFieldAppearances: false })
      setOutput({
        name: `${baseName(pdf.file.name)}-da-sua.pdf`,
        blob: pdfBlob(bytes),
        detail: t('{count} thay đổi', { count: objects.length + Object.keys(changed).length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const activeHint = TOOLS.find((x) => x.id === tool)?.hint

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chỉnh sửa PDF')}
        description={t(
          'Thêm chữ, ảnh, dấu tích, che trắng chỗ cần xoá và điền form PDF — ngay trên trình duyệt, không cần cài phần mềm.',
        )}
        note={t('Xử lý ngay trên máy bạn — file không được tải lên đâu cả.')}
      />
      <SinglePdfInput pdf={pdf} onChange={choosePdf} disabled={busy} />
      {pdf && (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 340px' },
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
              placeHint={activeHint}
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
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                {t('Công cụ')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={tool}
                onChange={(_, v: Tool | null) => {
                  if (!v) return
                  if (v === 'image') imageInput.current?.click()
                  else setTool(v)
                }}
                sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75 }}
              >
                {TOOLS.map((x) => (
                  <ToggleButton
                    key={x.id}
                    value={x.id}
                    sx={{
                      flexDirection: 'column',
                      gap: 0.25,
                      py: 1,
                      textTransform: 'none',
                      fontSize: '0.9375rem',
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: '8px !important',
                      ml: '0 !important',
                    }}
                  >
                    {x.icon}
                    {x.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <input
                ref={imageInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void pickImage(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              {activeHint && (
                <Alert severity="info" sx={{ mt: 1.5 }}>
                  {activeHint}
                </Alert>
              )}
            </Paper>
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
            {fields.length > 0 && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  {t('Điền form ({count} ô)', { count: fields.length })}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {t('File này có sẵn các ô để điền. Nhập giá trị vào đây.')}
                </Typography>
                <Stack spacing={2}>
                  {fields.map((f) => (
                    <FieldInput
                      key={f.name}
                      field={f}
                      value={values[f.name] ?? f.value}
                      onChange={(v) => {
                        setValues((s) => ({ ...s, [f.name]: v }))
                        setOutput(null)
                      }}
                    />
                  ))}
                </Stack>
              </Paper>
            )}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Button variant="contained" size="large" startIcon={<SaveIcon />} disabled={busy} onClick={save}>
                  {t('Lưu PDF')}
                </Button>
                {objects.length > 0 && (
                  <Button
                    color="inherit"
                    disabled={busy}
                    onClick={() => {
                      changeObjects([])
                      setSelectedId(null)
                    }}
                  >
                    {t('Xoá hết đối tượng đã thêm')}
                  </Button>
                )}
                {busy && <LinearProgress />}
                {error && <Alert severity="error">{error}</Alert>}
                {output && <ResultCard output={output} />}
                <Typography variant="body2" color="text.secondary">
                  {t(
                    'Chữ không dấu được ghi bằng font chuẩn (tìm và sao chép được). Chữ có dấu tiếng Việt và các bảng chữ khác được ghi dưới dạng ảnh nét cao.',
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
