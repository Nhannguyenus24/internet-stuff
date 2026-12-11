import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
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
import DownloadIcon from '@mui/icons-material/Download'
import LockIcon from '@mui/icons-material/LockOutlined'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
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
  status: 'queued' | 'working' | 'done' | 'error'
  progress?: { page: number; total: number; attempt?: string }
  result?: Result
  error?: string
}

let nextId = 1

const outputName = (name: string) => name.replace(/\.pdf$/i, '') + '-nen.pdf'

function parseTarget(mb: string): number {
  const v = Number(mb.replace(',', '.'))
  return Number.isFinite(v) && v > 0 ? v * 1024 * 1024 : 0
}

async function compressFile(
  compressor: Compressor,
  file: File,
  s: Settings,
  onProgress: (p: Item['progress']) => void,
): Promise<Omit<Result, 'url'> & { bytes: Uint8Array<ArrayBuffer> | null }> {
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
    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (pdfs.length === 0) return
    setItems((list) => [
      ...list,
      ...pdfs.map((file): Item => ({ id: nextId++, file, status: 'queued' })),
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
    setItems((list) => list.map(({ id, file }) => ({ id, file, status: 'queued' })))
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
          const r = await compressFile(compressor, it.file, settings, (progress) =>
            patch(it.id, { progress }),
          )
          const blob = r.bytes ? new Blob([r.bytes], { type: 'application/pdf' }) : it.file
          const url = URL.createObjectURL(blob)
          urlsRef.current.add(url)
          patch(it.id, {
            status: 'done',
            progress: undefined,
            result: {
              url,
              size: r.size,
              keptOriginal: r.keptOriginal,
              missedTarget: r.missedTarget,
              alreadyUnderTarget: r.alreadyUnderTarget,
            },
          })
        } catch (e) {
          if (e instanceof CancelledError) {
            patch(it.id, { status: 'queued', progress: undefined })
            return
          }
          patch(it.id, {
            status: 'error',
            progress: undefined,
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
      a.download = outputName(it.file.name)
      a.click()
    }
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
          Giảm độ phân giải và nén lại ảnh bên trong, giữ nguyên chữ, font và hình vector.
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', color: 'text.secondary' }}>
          <LockIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption">Xử lý ngay trên máy bạn — file không được tải lên đâu cả.</Typography>
        </Stack>
      </Box>

      <FileDropzone
        accept="application/pdf,.pdf"
        title="Kéo thả PDF vào đây"
        subtitle="hoặc bấm để chọn — có thể chọn nhiều file"
        onFiles={addFiles}
      />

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
              sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}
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
            <FileRow key={it.id} item={it} disabled={running} onRemove={() => remove(it)} />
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

function FileRow({ item, disabled, onRemove }: { item: Item; disabled: boolean; onRemove: () => void }) {
  const { file, status, progress, result, error } = item
  const percent = result ? Math.round((1 - result.size / file.size) * 100) : 0
  const determinate = progress && progress.total > 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <PictureAsPdfIcon color={status === 'error' ? 'error' : 'action'} />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={file.name} sx={{ fontWeight: 500 }}>
            {file.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatBytes(file.size)}
            {result && !result.keptOriginal && <> → <b>{formatBytes(result.size)}</b></>}
            {status === 'working' &&
              ` · ${[progress?.attempt, determinate ? `trang ${progress.page}/${progress.total}` : 'đang chuẩn bị…']
                .filter(Boolean)
                .join(' · ')}`}
          </Typography>
        </Box>
        {result && !result.keptOriginal && <Chip label={`−${percent}%`} color="success" size="small" />}
        {result && (
          <Button
            component="a"
            href={result.url}
            download={result.keptOriginal ? file.name : outputName(file.name)}
            variant={result.keptOriginal ? 'text' : 'contained'}
            size="small"
            startIcon={<DownloadIcon />}
            sx={{ flexShrink: 0 }}
          >
            Tải về
          </Button>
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
      {result?.keptOriginal && (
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
