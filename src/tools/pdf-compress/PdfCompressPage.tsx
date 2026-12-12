import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import DownloadIcon from '@mui/icons-material/Download'
import ImageIcon from '@mui/icons-material/Image'
import ShareIcon from '@mui/icons-material/Share'
import LockIcon from '@mui/icons-material/LockOutlined'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { sendFiles } from '../../lib/handoff.ts'
import { imageToPdf, isImageFile } from './imageToPdf.ts'
import { CancelledError, Compressor } from './client.ts'
import { LEVELS, TARGET_LADDER, type CompressOptions } from './engine.ts'

type Mode = 'preset' | 'target' | 'custom'

interface Settings {
  mode: Mode
  levelId: string
  targetMb: string
  dpi: number
  quality: number
  grayscale: boolean
}

interface Result {
  url: string
  /** File kết quả (để chia sẻ hoặc chuyển sang công cụ khác) */
  file: File
  size: number
  /** Không nén nhỏ hơn được → trả lại file gốc */
  keptOriginal: boolean
  /** Chế độ mục tiêu nhưng không đạt */
  missedTarget: boolean
  /** Chế độ mục tiêu và file gốc vốn đã đủ nhỏ → không cần nén */
  alreadyUnderTarget: boolean
}

interface Item {
  id: number
  file: File
  /** Ảnh được bọc thành PDF trước khi nén */
  kind: 'pdf' | 'image'
  status: 'queued' | 'working' | 'done' | 'error'
  progress?: { page: number; total: number; attempt?: string }
  /** Đang ở bước đổi ảnh → PDF */
  preparing?: boolean
  result?: Result
  error?: string
}

let nextId = 1

const outputName = (name: string) => name.replace(/\.[^.]+$/, '') + '-nen.pdf'

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
const isOffice = (f: File) => /\.(docx?|xlsx?|pptx?)$/i.test(f.name)
const isDocx = (f: File) => /\.docx$/i.test(f.name)

/** Các công cụ nhận tiếp file PDF vừa nén */
const NEXT_TOOLS = [
  { path: '/pdf/merge', label: 'Gộp PDF' },
  { path: '/pdf/split', label: 'Tách PDF' },
  { path: '/pdf/rotate', label: 'Xoay PDF' },
  { path: '/pdf/extract', label: 'Trích trang' },
  { path: '/pdf/watermark', label: 'Chèn watermark' },
  { path: '/pdf/to-word', label: 'PDF sang Word' },
]

function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true
  } catch {
    return false
  }
}

function parseTarget(mb: string): number {
  const v = Number(mb.replace(',', '.'))
  return Number.isFinite(v) && v > 0 ? v * 1024 * 1024 : 0
}

async function compressFile(
  compressor: Compressor,
  file: File,
  s: Settings,
  onProgress: (p: Item['progress']) => void,
): Promise<Omit<Result, 'url' | 'file'> & { bytes: Uint8Array<ArrayBuffer> | null }> {
  let best: Uint8Array<ArrayBuffer> | null = null
  let missedTarget = false
  let alreadyUnderTarget = false

  if (s.mode === 'target') {
    const target = parseTarget(s.targetMb)
    if (file.size <= target) {
      alreadyUnderTarget = true
    } else {
      missedTarget = true
      for (const [i, step] of TARGET_LADDER.entries()) {
        const attempt = `Lần thử ${i + 1}/${TARGET_LADDER.length}`
        onProgress({ page: 0, total: 0, attempt })
        const out = await compressor.run(file, { ...step, grayscale: s.grayscale }, (page, total) =>
          onProgress({ page, total, attempt }),
        )
        if (!best || out.length < best.length) best = out
        if (out.length <= target) {
          missedTarget = false
          break
        }
      }
    }
  } else {
    const level = LEVELS.find((l) => l.id === s.levelId) ?? LEVELS[1]
    const options: CompressOptions =
      s.mode === 'custom'
        ? { dpi: s.dpi, quality: s.quality, grayscale: s.grayscale }
        : { dpi: level.dpi, quality: level.quality, grayscale: s.grayscale }
    best = await compressor.run(file, options, (page, total) => onProgress({ page, total }))
  }

  const keptOriginal = !best || best.length >= file.size
  return {
    bytes: keptOriginal ? null : best,
    size: keptOriginal ? file.size : best!.length,
    keptOriginal,
    missedTarget,
    alreadyUnderTarget,
  }
}

export default function PdfCompressPage() {
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const [office, setOffice] = useState<File[]>([])
  const navigate = useNavigate()
  const [settings, setSettings] = useState<Settings>({
    mode: 'preset',
    levelId: 'balanced',
    targetMb: '2',
    dpi: 150,
    quality: 75,
    grayscale: false,
  })
  const compressorRef = useRef<Compressor | null>(null)
  const urlsRef = useRef(new Set<string>())

  useEffect(() => {
    const urls = urlsRef.current
    return () => {
      compressorRef.current?.dispose()
      compressorRef.current = null
      urls.forEach((u) => URL.revokeObjectURL(u))
      urls.clear()
    }
  }, [])

  const patch = (id: number, p: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)))
  const set = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }))

  const revoke = (it: Item) => {
    if (it.result) {
      URL.revokeObjectURL(it.result.url)
      urlsRef.current.delete(it.result.url)
    }
  }

  const addFiles = (files: File[]) => {
    setOffice(files.filter(isOffice))
    const usable = files.filter((f) => isPdf(f) || isImageFile(f))
    if (usable.length === 0) return
    setItems((list) => [
      ...list,
      ...usable.map(
        (file): Item => ({ id: nextId++, file, kind: isPdf(file) ? 'pdf' : 'image', status: 'queued' }),
      ),
    ])
  }

  const remove = (it: Item) => {
    revoke(it)
    setItems((list) => list.filter((x) => x.id !== it.id))
  }

  const clearAll = () => {
    items.forEach(revoke)
    setItems([])
  }

  const requeue = () => {
    items.forEach(revoke)
    setItems((list) => list.map(({ id, file, kind }) => ({ id, file, kind, status: 'queued' })))
  }

  const start = async () => {
    const queue = items.filter((it) => it.status === 'queued')
    if (queue.length === 0) return
    const compressor = (compressorRef.current ??= new Compressor())
    setRunning(true)
    try {
      for (const it of queue) {
        patch(it.id, { status: 'working', progress: { page: 0, total: 0 } })
        try {
          let input = it.file
          if (it.kind === 'image') {
            patch(it.id, { preparing: true })
            input = await imageToPdf(it.file)
            patch(it.id, { preparing: false })
          }
          const r = await compressFile(compressor, input, settings, (progress) =>
            patch(it.id, { progress }),
          )
          // Không nén nhỏ hơn được: PDF giữ bản gốc; ảnh thì dùng PDF vừa tạo
          const outFile = r.bytes
            ? new File([r.bytes], it.kind === 'image' ? input.name : outputName(it.file.name), {
                type: 'application/pdf',
              })
            : input
          const url = URL.createObjectURL(outFile)
          urlsRef.current.add(url)
          patch(it.id, {
            status: 'done',
            progress: undefined,
            result: {
              url,
              file: outFile,
              size: r.size,
              keptOriginal: r.keptOriginal,
              missedTarget: r.missedTarget,
              alreadyUnderTarget: r.alreadyUnderTarget,
            },
          })
        } catch (e) {
          if (e instanceof CancelledError) {
            patch(it.id, { status: 'queued', progress: undefined, preparing: false })
            return
          }
          patch(it.id, {
            status: 'error',
            progress: undefined,
            preparing: false,
            error: e instanceof Error ? e.message : String(e),
          })
        }
      }
    } finally {
      setRunning(false)
    }
  }

  const cancel = () => compressorRef.current?.cancel()

  const downloadAll = () => {
    for (const it of items) {
      if (!it.result) continue
      const a = document.createElement('a')
      a.href = it.result.url
      a.download = it.result.file.name
      a.click()
    }
  }

  const sendTo = (path: string, files: File[]) => {
    sendFiles(path, files)
    void navigate(path)
  }

  const queued = items.filter((it) => it.status === 'queued').length
  const done = items.filter((it) => it.status === 'done')
  const finished = items.filter((it) => it.status === 'done' || it.status === 'error').length
  const savedBefore = done.reduce((n, it) => n + it.file.size, 0)
  const savedAfter = done.reduce((n, it) => n + (it.result?.size ?? 0), 0)
  const targetInvalid = settings.mode === 'target' && parseTarget(settings.targetMb) === 0

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1" gutterBottom>
          Nén PDF
        </Typography>
        <Typography color="text.secondary">
          Giảm độ phân giải và nén lại ảnh bên trong, giữ nguyên chữ, font và hình vector. Thả ảnh JPG/PNG vào
          cũng được — ảnh sẽ thành PDF rồi nén.
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', color: 'text.secondary' }}>
          <LockIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption">Xử lý ngay trên máy bạn — file không được tải lên đâu cả.</Typography>
        </Stack>
      </Box>

      <FileDropzone
        accept="application/pdf,.pdf,image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        title="Kéo thả PDF hoặc ảnh vào đây"
        subtitle="hoặc bấm để chọn — có thể chọn nhiều file"
        onFiles={addFiles}
      />

      {office.length > 0 && (
        <Alert severity="info" onClose={() => setOffice([])}>
          Chưa nén trực tiếp được file Word, Excel, PowerPoint ({office.map((f) => f.name).join(', ')}). Với file
          .docx: đổi sang PDF trước rồi quay lại đây nén. Excel và PowerPoint: hãy xuất PDF từ chính phần mềm đó.
          {office.some(isDocx) && (
            <Box sx={{ mt: 1 }}>
              <Button
                variant="outlined"
                size="small"
                endIcon={<ArrowForwardIcon />}
                onClick={() => sendTo('/convert/docx-pdf', office.filter(isDocx))}
              >
                Mở công cụ DOCX → PDF
              </Button>
            </Box>
          )}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            color="primary"
            value={settings.mode}
            disabled={running}
            onChange={(_, mode: Mode | null) => mode && set({ mode })}
          >
            <ToggleButton value="preset">Mức nén</ToggleButton>
            <ToggleButton value="target">Dung lượng mục tiêu</ToggleButton>
            <ToggleButton value="custom">Tuỳ chỉnh</ToggleButton>
          </ToggleButtonGroup>

          {settings.mode === 'preset' && (
            <Box
              role="radiogroup"
              aria-label="Mức nén"
              sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}
            >
              {LEVELS.map((l) => {
                const selected = l.id === settings.levelId
                return (
                  <ButtonBase
                    key={l.id}
                    role="radio"
                    aria-checked={selected}
                    disabled={running}
                    onClick={() => set({ levelId: l.id })}
                    sx={{
                      display: 'block',
                      textAlign: 'left',
                      p: 1.75,
                      borderRadius: 2,
                      border: 2,
                      borderColor: selected ? 'primary.main' : 'divider',
                      bgcolor: selected ? 'action.selected' : 'transparent',
                    }}
                  >
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <Typography sx={{ fontWeight: 600 }}>{l.label}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {l.dpi} dpi · {l.quality}%
                      </Typography>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">{l.hint}</Typography>
                  </ButtonBase>
                )
              })}
            </Box>
          )}

          {settings.mode === 'target' && (
            <Stack spacing={1}>
              <TextField
                label="Mỗi file không quá"
                value={settings.targetMb}
                disabled={running}
                error={targetInvalid}
                helperText={targetInvalid ? 'Nhập một số lớn hơn 0' : undefined}
                onChange={(e) => set({ targetMb: e.target.value })}
                sx={{ maxWidth: 220 }}
                slotProps={{
                  htmlInput: { inputMode: 'decimal' },
                  input: { endAdornment: <InputAdornment position="end">MB</InputAdornment> },
                }}
              />
              <Typography variant="body2" color="text.secondary">
                Thử lần lượt từ mức nhẹ đến mạnh và dừng ở mức đẹp nhất vừa đủ nhỏ. Lâu hơn vì có thể chạy nhiều lần.
              </Typography>
            </Stack>
          )}

          {settings.mode === 'custom' && (
            <Stack spacing={1}>
              <Typography variant="body2" id="dpi-label">
                Độ phân giải ảnh: <b>{settings.dpi} dpi</b>
              </Typography>
              <Slider
                aria-labelledby="dpi-label"
                value={settings.dpi}
                min={36}
                max={300}
                step={2}
                disabled={running}
                onChange={(_, v) => set({ dpi: v as number })}
                marks={[{ value: 72, label: '72' }, { value: 150, label: '150' }, { value: 300, label: '300' }]}
              />
              <Typography variant="body2" id="quality-label">
                Chất lượng JPEG: <b>{settings.quality}%</b>
              </Typography>
              <Slider
                aria-labelledby="quality-label"
                value={settings.quality}
                min={10}
                max={95}
                disabled={running}
                onChange={(_, v) => set({ quality: v as number })}
              />
            </Stack>
          )}

          <FormControlLabel
            control={
              <Switch
                checked={settings.grayscale}
                disabled={running}
                onChange={(e) => set({ grayscale: e.target.checked })}
              />
            }
            label="Chuyển sang đen trắng (nhỏ hơn nữa)"
          />
        </Stack>
      </Paper>

      {items.length > 0 && (
        <Stack spacing={1.5}>
          {items.map((it) => (
            <FileRow key={it.id} item={it} disabled={running} onRemove={() => remove(it)} onSendTo={sendTo} />
          ))}
        </Stack>
      )}

      {done.length > 1 && savedAfter < savedBefore && (
        <Alert severity="success" variant="outlined">
          Tổng cộng {formatBytes(savedBefore)} → {formatBytes(savedAfter)}, tiết kiệm{' '}
          {Math.round((1 - savedAfter / savedBefore) * 100)}%.
        </Alert>
      )}

      {items.length > 0 && (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {running ? (
            <Button variant="outlined" color="inherit" onClick={cancel}>
              Huỷ
            </Button>
          ) : (
            <>
              {queued > 0 && (
                <Button variant="contained" size="large" disabled={targetInvalid} onClick={start}>
                  Nén {queued > 1 ? `${queued} file` : 'ngay'}
                </Button>
              )}
              {done.length > 1 && (
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={downloadAll}>
                  Tải tất cả
                </Button>
              )}
              {done.length > 1 && (
                <Button
                  variant="outlined"
                  endIcon={<ArrowForwardIcon />}
                  onClick={() => sendTo('/pdf/merge', done.map((it) => it.result!.file))}
                >
                  Gộp các file đã nén
                </Button>
              )}
              {finished > 0 && (
                <Button variant="outlined" disabled={targetInvalid} onClick={requeue}>
                  Nén lại với thiết lập hiện tại
                </Button>
              )}
              <Button color="inherit" onClick={clearAll}>
                Xoá hết
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}

function FileRow({
  item,
  disabled,
  onRemove,
  onSendTo,
}: {
  item: Item
  disabled: boolean
  onRemove: () => void
  onSendTo: (path: string, files: File[]) => void
}) {
  const { file, kind, status, progress, preparing, result, error } = item
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const smaller = result ? result.size < file.size : false
  const shareable = result ? canShareFile(result.file) : false
  const share = async () => {
    if (!result) return
    try {
      await navigator.share({ files: [result.file], title: result.file.name })
    } catch {
      // người dùng đóng bảng chia sẻ — không cần làm gì
    }
  }
  const percent = result ? Math.round((1 - result.size / file.size) * 100) : 0
  const determinate = progress && progress.total > 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        {kind === 'image' ? (
          <ImageIcon color={status === 'error' ? 'error' : 'action'} />
        ) : (
          <PictureAsPdfIcon color={status === 'error' ? 'error' : 'action'} />
        )}
        <Box sx={{ flexGrow: 1, flexBasis: 200, minWidth: 0 }}>
          <Typography noWrap title={file.name} sx={{ fontWeight: 500 }}>
            {file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && (!result.keptOriginal || kind === 'image') && (
              <>
                {' → '}
                <b>{formatBytes(result.size)}</b>
                {kind === 'image' && ' (PDF)'}
              </>
            )}
            {status === 'working' &&
              ` · ${[progress?.attempt, preparing ? 'đang đổi ảnh thành PDF…' : determinate ? `trang ${progress.page}/${progress.total}` : 'đang chuẩn bị…']
                .filter(Boolean)
                .join(' · ')}`}
          </Typography>
        </Box>
        {result && smaller && (!result.keptOriginal || kind === 'image') && (
          <Chip label={`−${percent}%`} color="success" size="small" />
        )}
        {result && (
          <Button
            component="a"
            href={result.url}
            download={result.file.name}
            variant={result.keptOriginal && kind === 'pdf' ? 'text' : 'contained'}
            size="small"
            startIcon={<DownloadIcon />}
            sx={{ flexShrink: 0 }}
          >
            Tải về
          </Button>
        )}
        {result && shareable && (
          <Button size="small" startIcon={<ShareIcon />} onClick={share} sx={{ flexShrink: 0 }}>
            Chia sẻ
          </Button>
        )}
        {result && (
          <>
            <Button
              size="small"
              endIcon={<ArrowForwardIcon />}
              disabled={disabled}
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              aria-haspopup="menu"
              sx={{ flexShrink: 0 }}
            >
              Dùng tiếp
            </Button>
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
              {NEXT_TOOLS.map((t) => (
                <MenuItem key={t.path} onClick={() => onSendTo(t.path, [result.file])}>
                  {t.label}
                </MenuItem>
              ))}
            </Menu>
          </>
        )}
        <Tooltip title="Bỏ file này">
          <span>
            <IconButton size="small" disabled={disabled} onClick={onRemove} aria-label={`Bỏ ${file.name}`}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {status === 'working' && (
        <LinearProgress
          sx={{ mt: 1.5, borderRadius: 1 }}
          variant={determinate ? 'determinate' : 'indeterminate'}
          value={determinate ? (progress.page / progress.total) * 100 : undefined}
        />
      )}
      {status === 'error' && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          Không nén được file này. {error}
        </Alert>
      )}
      {result?.keptOriginal && kind === 'image' && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          Đã đổi ảnh thành PDF; nén thêm không làm nhỏ hơn được nên giữ bản PDF vừa tạo.
        </Alert>
      )}
      {result && kind === 'image' && !smaller && !result.keptOriginal && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          PDF tạo ra không nhỏ hơn ảnh gốc — ảnh này vốn đã được nén tốt.
        </Alert>
      )}
      {result?.keptOriginal && kind === 'pdf' && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          {result.alreadyUnderTarget
            ? 'File đã nhỏ hơn dung lượng mục tiêu — không cần nén.'
            : result.missedTarget
            ? 'File đã được tối ưu sẵn, không nén nhỏ hơn được nên chưa đạt mục tiêu — giữ nguyên bản gốc.'
            : 'File đã được tối ưu sẵn, nén lại không nhỏ hơn — giữ nguyên bản gốc.'}
        </Alert>
      )}
      {result && !result.keptOriginal && result.missedTarget && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          Chưa đạt dung lượng mục tiêu — đây là mức nhỏ nhất nén được. Thử bật đen trắng để giảm thêm.
        </Alert>
      )}
    </Paper>
  )
}
