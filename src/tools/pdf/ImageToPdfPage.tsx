import { useEffect, useRef, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CloseIcon from '@mui/icons-material/Close'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { errorMessage, pdfBlob } from './lib.ts'
import { imagesToPdf, type Orientation, type PageSize } from './imagesToPdf.ts'
import { ResultCard, type OutputFile } from './parts.tsx'
import { t } from '../../i18n/index.ts'

interface Item {
  id: number
  file: File
  url: string
}

let nextId = 1

const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i.test(f.name)

const MARGINS: { value: number; label: string }[] = [
  { value: 0, label: t('Không lề') },
  { value: 18, label: t('Lề nhỏ') },
  { value: 40, label: t('Lề lớn') },
]

function OptionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>
        {label}
      </Typography>
      {children}
    </Stack>
  )
}

export default function ImageToPdfPage() {
  const [items, setItems] = useState<Item[]>([])
  const [size, setSize] = useState<PageSize>('a4')
  const [orientation, setOrientation] = useState<Orientation>('auto')
  const [margin, setMargin] = useState(18)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [error, setError] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])
  const [output, setOutput] = useState<OutputFile | null>(null)
  const dragId = useRef<number | null>(null)
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  })
  useEffect(() => () => itemsRef.current.forEach((it) => URL.revokeObjectURL(it.url)), [])

  const change = (fn: (list: Item[]) => Item[]) => {
    setItems(fn)
    setOutput(null)
    setError('')
  }

  const addFiles = (files: File[]) => {
    const ok = files.filter(isImage)
    setSkipped(files.filter((f) => !isImage(f)).map((f) => f.name))
    if (ok.length === 0) return
    change((list) => [...list, ...ok.map((file) => ({ id: nextId++, file, url: URL.createObjectURL(file) }))])
  }

  const remove = (id: number) =>
    change((list) => {
      const it = list.find((x) => x.id === id)
      if (it) URL.revokeObjectURL(it.url)
      return list.filter((x) => x.id !== id)
    })

  const clear = () =>
    change((list) => {
      list.forEach((it) => URL.revokeObjectURL(it.url))
      return []
    })

  const move = (from: number, to: number) =>
    change((list) => {
      if (to < 0 || to >= list.length || from === to) return list
      const next = list.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })

  const build = async () => {
    setBusy(true)
    setDone(0)
    setError('')
    setOutput(null)
    try {
      const bytes = await imagesToPdf(
        items.map((it) => it.file),
        { size, orientation, margin },
        setDone,
      )
      const first = items[0].file.name.replace(/\.[^.]+$/, '') || 'anh'
      setOutput({
        name: `${items.length === 1 ? first : `${first}-va-${items.length - 1}-anh`}.pdf`,
        blob: pdfBlob(bytes),
        detail: t('{count} trang', { count: items.length }),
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
        title={t('Ảnh sang PDF')}
        description={t('Ghép ảnh JPG, PNG, WebP… thành một file PDF, mỗi ảnh một trang, sắp thứ tự tuỳ ý.')}
      />
      <FileDropzone
        accept="image/*"
        title={t('Kéo thả ảnh vào đây')}
        subtitle={t('JPG, PNG, WebP, GIF, BMP — thêm bao nhiêu lần cũng được')}
        onFiles={addFiles}
      />
      {skipped.length > 0 && (
        <Alert severity="warning" onClose={() => setSkipped([])}>
          {t('Bỏ qua file không phải ảnh: {names}', { names: skipped.join(', ') })}
        </Alert>
      )}

      {items.length > 0 && (
        <Section
          title={t('{count} ảnh', { count: items.length })}
          action={
            <Button color="inherit" disabled={busy} onClick={clear}>
              {t('Xoá hết')}
            </Button>
          }
        >
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {t('Kéo thả hoặc dùng mũi tên để đổi thứ tự trang.')}
          </Typography>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
            {items.map((it, i) => (
              <Paper
                key={it.id}
                variant="outlined"
                draggable={!busy}
                onDragStart={(e) => {
                  dragId.current = it.id
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(e) => {
                  if (dragId.current === null) return
                  e.preventDefault()
                  const from = items.findIndex((x) => x.id === dragId.current)
                  if (from >= 0 && from !== i) move(from, i)
                }}
                onDragEnd={() => (dragId.current = null)}
                sx={{ p: 1, cursor: busy ? 'default' : 'grab' }}
              >
                <Box
                  sx={{
                    aspectRatio: '1',
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                    bgcolor: 'action.hover',
                    borderRadius: 1,
                    position: 'relative',
                  }}
                >
                  <Box
                    component="img"
                    src={it.url}
                    alt=""
                    draggable={false}
                    sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      minWidth: 22,
                      height: 22,
                      px: 0.5,
                      borderRadius: 11,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                    }}
                  >
                    {i + 1}
                  </Box>
                </Box>
                <Typography variant="caption" noWrap title={it.file.name} sx={{ display: 'block', mt: 0.5 }}>
                  {it.file.name}
                </Typography>
                <Stack direction="row" sx={{ alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
                    {formatBytes(it.file.size)}
                  </Typography>
                  <Tooltip title={t('Lên trước')}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={busy || i === 0}
                        onClick={() => move(i, i - 1)}
                        aria-label={t('Đưa {name} lên', { name: it.file.name })}
                      >
                        <ArrowBackIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title={t('Ra sau')}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={busy || i === items.length - 1}
                        onClick={() => move(i, i + 1)}
                        aria-label={t('Đưa {name} xuống', { name: it.file.name })}
                      >
                        <ArrowForwardIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title={t('Bỏ ảnh này')}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={busy}
                        onClick={() => remove(it.id)}
                        aria-label={t('Bỏ {name}', { name: it.file.name })}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              </Paper>
            ))}
          </Box>
        </Section>
      )}

      {items.length > 0 && (
        <Section title={t('Trang PDF')}>
          <Stack spacing={2}>
            <OptionRow label={t('Khổ giấy')}>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={size}
                disabled={busy}
                onChange={(_, v: PageSize | null) => {
                  if (!v) return
                  setSize(v)
                  setOutput(null)
                }}
              >
                <ToggleButton value="fit">{t('Vừa khít ảnh')}</ToggleButton>
                <ToggleButton value="a4">A4</ToggleButton>
                <ToggleButton value="letter">Letter</ToggleButton>
              </ToggleButtonGroup>
            </OptionRow>
            {size !== 'fit' && (
              <OptionRow label={t('Hướng giấy')}>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={orientation}
                  disabled={busy}
                  onChange={(_, v: Orientation | null) => {
                    if (!v) return
                    setOrientation(v)
                    setOutput(null)
                  }}
                >
                  <ToggleButton value="auto">{t('Tự động theo ảnh')}</ToggleButton>
                  <ToggleButton value="portrait">{t('Dọc')}</ToggleButton>
                  <ToggleButton value="landscape">{t('Ngang')}</ToggleButton>
                </ToggleButtonGroup>
              </OptionRow>
            )}
            <OptionRow label={t('Lề')}>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={margin}
                disabled={busy}
                onChange={(_, v: number | null) => {
                  if (v === null) return
                  setMargin(v)
                  setOutput(null)
                }}
              >
                {MARGINS.map((m) => (
                  <ToggleButton key={m.value} value={m.value}>
                    {m.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </OptionRow>
          </Stack>
        </Section>
      )}

      {busy && <LinearProgress variant="determinate" value={(done / Math.max(1, items.length)) * 100} />}
      {error && <Alert severity="error">{t('Không tạo được PDF. {error}', { error })}</Alert>}

      {items.length > 0 && (
        <Box>
          <Button variant="contained" size="large" disabled={busy} onClick={build}>
            {t('Tạo PDF ({count} trang)', { count: items.length })}
          </Button>
        </Box>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
