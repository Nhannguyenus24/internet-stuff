import { useRef, useState, type KeyboardEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import ListItemIcon from '@mui/material/ListItemIcon'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import NoteAddIcon from '@mui/icons-material/NoteAddOutlined'
import Rotate90DegreesCcwIcon from '@mui/icons-material/Rotate90DegreesCcw'
import Rotate90DegreesCwIcon from '@mui/icons-material/Rotate90DegreesCw'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import { degrees, PDFDocument, type PDFPage } from 'pdf-lib'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { baseName, errorMessage, isPdfFile, openPdf, pdfBlob, readPdf, type LoadedPdf } from '../pdf/lib.ts'
import { ResultCard, type OutputFile } from '../pdf/parts.tsx'
import { displaySize } from './geom.ts'
import { useSourceThumbs, type ThumbSource } from './useSourceThumbs.ts'
import { t } from '../../i18n/index.ts'

interface Source extends ThumbSource {
  pdf: LoadedPdf
  /** Kích thước hiển thị từng trang (pt) */
  sizes: { width: number; height: number }[]
  letter: string
}

interface Item {
  key: number
  /** id của file nguồn; null = trang trắng */
  src: number | null
  page: number
  /** Góc xoay thêm, theo chiều kim đồng hồ */
  rotate: number
  width: number
  height: number
}

const A4 = { width: 595.28, height: 841.89 }
let nextKey = 1
let nextSrc = 1

async function loadSource(file: File, index: number): Promise<Source> {
  const pdf = await readPdf(file)
  const doc = await openPdf(pdf.bytes)
  const sizes = doc.getPages().map((p: PDFPage) => displaySize(p))
  return {
    id: nextSrc++,
    pdf,
    bytes: pdf.bytes,
    pageCount: pdf.pageCount,
    sizes,
    letter: String.fromCharCode(65 + (index % 26)),
  }
}

export default function OrganizePdfPage() {
  const [sources, setSources] = useState<Source[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)
  const [menu, setMenu] = useState<{ el: HTMLElement; index: number } | null>(null)
  const dragKey = useRef<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const thumbs = useSourceThumbs(sources)

  const change = (fn: (list: Item[]) => Item[]) => {
    setItems(fn)
    setOutput(null)
    setError('')
  }

  const addFiles = async (files: File[]) => {
    const pdfs = files.filter(isPdfFile)
    if (pdfs.length === 0) {
      setError(t('Đây không phải file PDF.'))
      return
    }
    setLoading(true)
    setError('')
    const errors: string[] = []
    let count = sources.length
    const added: Source[] = []
    for (const file of pdfs) {
      try {
        added.push(await loadSource(file, count++))
      } catch (e) {
        errors.push(`${file.name}: ${errorMessage(e)}`)
      }
    }
    setSources((s) => [...s, ...added])
    change((list) => [
      ...list,
      ...added.flatMap((s) =>
        s.sizes.map((size, page): Item => ({ key: nextKey++, src: s.id, page, rotate: 0, ...size })),
      ),
    ])
    if (errors.length) setError(errors.join('\n'))
    setLoading(false)
  }

  const focusItem = (key: number) =>
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus())

  const move = (from: number, to: number) =>
    change((list) => {
      if (to < 0 || to >= list.length || from === to) return list
      const next = list.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })

  const rotate = (index: number, delta: number) =>
    change((list) => list.map((it, i) => (i === index ? { ...it, rotate: (it.rotate + delta + 360) % 360 } : it)))

  const duplicate = (index: number) =>
    change((list) => {
      const next = list.slice()
      next.splice(index + 1, 0, { ...list[index], key: nextKey++ })
      return next
    })

  const remove = (index: number) => change((list) => list.filter((_, i) => i !== index))

  const insertBlank = (at: number) =>
    change((list) => {
      // Trang trắng lấy cỡ của trang bên cạnh (đã tính góc xoay), không có thì khổ A4
      const near = list[Math.min(at, list.length - 1)] ?? list[at - 1]
      const size = near
        ? near.rotate % 180 === 0
          ? { width: near.width, height: near.height }
          : { width: near.height, height: near.width }
        : A4
      const next = list.slice()
      next.splice(at, 0, { key: nextKey++, src: null, page: -1, rotate: 0, ...size })
      return next
    })

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const it = items[index]
    if (e.target !== e.currentTarget) return
    if ((e.altKey || e.ctrlKey || e.metaKey) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      move(index, index + (e.key === 'ArrowLeft' ? -1 : 1))
      focusItem(it.key)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const other = items[index + (e.key === 'ArrowLeft' ? -1 : 1)]
      if (other) focusItem(other.key)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      const other = items[index + 1] ?? items[index - 1]
      remove(index)
      if (other) focusItem(other.key)
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault()
      rotate(index, e.shiftKey ? -90 : 90)
    } else if (e.key === 'd' || e.key === 'D') {
      e.preventDefault()
      duplicate(index)
    }
  }

  const reset = () => {
    setSources([])
    setItems([])
    setOutput(null)
    setError('')
  }

  const save = async () => {
    setBusy(true)
    setError('')
    setOutput(null)
    try {
      const out = await PDFDocument.create()
      // Chép mỗi file nguồn một lần (trang lặp lại dùng chung tài nguyên)
      const copied = new Map<number, PDFPage[]>()
      for (const s of sources) {
        const wanted = items.filter((it) => it.src === s.id)
        if (wanted.length === 0) continue
        const src = await openPdf(s.pdf.bytes)
        copied.set(s.id, await out.copyPages(src, wanted.map((it) => it.page)))
      }
      const cursor = new Map<number, number>()
      for (const it of items) {
        if (it.src === null) {
          out.addPage([it.width, it.height])
          continue
        }
        const n = cursor.get(it.src) ?? 0
        cursor.set(it.src, n + 1)
        const page = out.addPage(copied.get(it.src)![n])
        if (it.rotate) page.setRotation(degrees((((page.getRotation().angle + it.rotate) % 360) + 360) % 360))
      }
      setOutput({
        name: `${baseName(sources[0]?.pdf.file.name ?? 'document')}-sap-xep.pdf`,
        blob: pdfBlob(await out.save()),
        detail: t('{count} trang', { count: items.length }),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const srcById = new Map(sources.map((s) => [s.id, s]))
  const multi = sources.length > 1

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Sắp xếp trang PDF')}
        description={t(
          'Kéo thả để đổi thứ tự trang, xoay, xoá, nhân đôi, chèn trang trắng hoặc thêm trang từ PDF khác — rồi lưu thành một file.',
        )}
      />

      {sources.length === 0 ? (
        <Stack spacing={1.5}>
          <FileDropzone
            accept="application/pdf,.pdf"
            title={t('Kéo thả PDF vào đây')}
            subtitle={t('hoặc bấm để chọn — chọn nhiều file thì trang được nối tiếp nhau')}
            onFiles={(f) => void addFiles(f)}
          />
          {loading && <LinearProgress />}
        </Stack>
      ) : (
        <Section
          title={t('{count} trang', { count: items.length })}
          action={
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button size="small" startIcon={<AddIcon />} disabled={busy || loading} onClick={() => fileInput.current?.click()}>
                {t('Thêm trang từ PDF khác')}
              </Button>
              <Button size="small" startIcon={<NoteAddIcon />} disabled={busy} onClick={() => insertBlank(items.length)}>
                {t('Thêm trang trắng')}
              </Button>
              <Button
                size="small"
                startIcon={<SwapVertIcon />}
                disabled={busy || items.length < 2}
                onClick={() => change((list) => list.slice().reverse())}
              >
                {t('Đảo ngược thứ tự')}
              </Button>
              <Button size="small" color="inherit" disabled={busy} onClick={reset}>
                {t('Bắt đầu lại')}
              </Button>
            </Stack>
          }
        >
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            hidden
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length) void addFiles(files)
            }}
          />
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
            {sources.map((s) => (
              <Chip
                key={s.id}
                size="small"
                variant="outlined"
                label={`${multi ? `${s.letter} · ` : ''}${s.pdf.file.name}`}
                title={s.pdf.file.name}
                sx={{ maxWidth: '100%' }}
              />
            ))}
          </Stack>
          {loading && <LinearProgress sx={{ mb: 2 }} />}
          {items.length === 0 ? (
            <Alert severity="info">{t('Đã xoá hết trang. Thêm trang trắng hoặc trang từ PDF khác.')}</Alert>
          ) : (
            <Box
              ref={gridRef}
              sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}
            >
              {items.map((it, i) => {
                const src = it.src === null ? undefined : srcById.get(it.src)
                const url = src ? thumbs[src.id]?.[it.page] : undefined
                const label = src
                  ? multi
                    ? `${src.letter}${it.page + 1}`
                    : t('trang gốc {n}', { n: it.page + 1 })
                  : t('trang trắng')
                return (
                  <Paper
                    key={it.key}
                    data-key={it.key}
                    variant="outlined"
                    tabIndex={0}
                    aria-label={t('Vị trí {n}: {label}', { n: i + 1, label })}
                    draggable={!busy}
                    onDragStart={(e) => {
                      dragKey.current = it.key
                      e.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragOver={(e) => {
                      if (dragKey.current === null) return
                      e.preventDefault()
                      const from = items.findIndex((x) => x.key === dragKey.current)
                      if (from >= 0 && from !== i) move(from, i)
                    }}
                    onDragEnd={() => (dragKey.current = null)}
                    onKeyDown={(e) => onKeyDown(e, i)}
                    sx={{
                      p: 1,
                      cursor: 'grab',
                      '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: 1 },
                    }}
                  >
                    <Box sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                      {src ? (
                        url ? (
                          <Box
                            component="img"
                            src={url}
                            alt=""
                            draggable={false}
                            sx={{
                              maxWidth: '100%',
                              maxHeight: '100%',
                              objectFit: 'contain',
                              boxShadow: 1,
                              transform: `rotate(${it.rotate}deg)`,
                              transition: 'transform .2s',
                            }}
                          />
                        ) : (
                          <Skeleton variant="rectangular" width="72%" height="100%" />
                        )
                      ) : (
                        <Box
                          sx={{
                            bgcolor: '#fff',
                            boxShadow: 1,
                            border: 1,
                            borderColor: 'divider',
                            aspectRatio: `${it.width} / ${it.height}`,
                            ...(it.width >= it.height ? { width: '100%' } : { height: '100%' }),
                          }}
                        />
                      )}
                    </Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      sx={{ display: 'block', mt: 0.5, textAlign: 'center' }}
                    >
                      <Box component="b" sx={{ color: 'text.primary' }}>
                        {i + 1}
                      </Box>
                      {` · ${label}`}
                      {it.rotate !== 0 && ` · ${it.rotate}°`}
                    </Typography>
                    <Stack direction="row" sx={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                      <Tooltip title={t('Lên trước')}>
                        <span>
                          <IconButton size="small" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={t('Lên trước')}>
                            <ChevronLeftIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={t('Xoay phải 90°')}>
                        <IconButton size="small" disabled={busy} onClick={() => rotate(i, 90)} aria-label={t('Xoay phải 90°')}>
                          <Rotate90DegreesCwIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t('Xoá trang')}>
                        <IconButton size="small" disabled={busy} onClick={() => remove(i)} aria-label={t('Xoá trang')}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t('Thêm thao tác')}>
                        <IconButton
                          size="small"
                          disabled={busy}
                          onClick={(e) => setMenu({ el: e.currentTarget, index: i })}
                          aria-label={t('Thêm thao tác')}
                        >
                          <MoreVertIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t('Ra sau')}>
                        <span>
                          <IconButton
                            size="small"
                            disabled={busy || i === items.length - 1}
                            onClick={() => move(i, i + 1)}
                            aria-label={t('Ra sau')}
                          >
                            <ChevronRightIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Paper>
                )
              })}
            </Box>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {t(
              'Mẹo: kéo thả thẻ trang để đổi chỗ. Bàn phím: chọn một trang rồi bấm Alt + ←/→ để di chuyển, R để xoay, D để nhân đôi, Delete để xoá.',
            )}
          </Typography>
        </Section>
      )}

      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            if (menu) rotate(menu.index, -90)
            setMenu(null)
          }}
        >
          <ListItemIcon>
            <Rotate90DegreesCcwIcon fontSize="small" />
          </ListItemIcon>
          {t('Xoay trái 90°')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) duplicate(menu.index)
            setMenu(null)
          }}
        >
          <ListItemIcon>
            <ContentCopyIcon fontSize="small" />
          </ListItemIcon>
          {t('Nhân đôi trang')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) insertBlank(menu.index)
            setMenu(null)
          }}
        >
          <ListItemIcon>
            <NoteAddIcon fontSize="small" />
          </ListItemIcon>
          {t('Chèn trang trắng phía trước')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) insertBlank(menu.index + 1)
            setMenu(null)
          }}
        >
          <ListItemIcon>
            <NoteAddIcon fontSize="small" />
          </ListItemIcon>
          {t('Chèn trang trắng phía sau')}
        </MenuItem>
      </Menu>

      {busy && <LinearProgress />}
      {error && (
        <Alert severity="error" sx={{ whiteSpace: 'pre-line' }}>
          {error}
        </Alert>
      )}

      {sources.length > 0 && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Button variant="contained" size="large" disabled={busy || loading || items.length === 0} onClick={save}>
            {t('Lưu PDF')}
          </Button>
        </Stack>
      )}

      {output && <ResultCard output={output} />}
    </Stack>
  )
}
