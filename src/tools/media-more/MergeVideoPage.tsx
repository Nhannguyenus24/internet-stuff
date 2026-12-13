import { useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CloseIcon from '@mui/icons-material/Close'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { t } from '../../i18n/index.ts'
import { PlanError } from '../media/ffmpeg.ts'
import { VIDEO_ACCEPT, isVideoFile } from '../media/accept.ts'
import { LimitsNote, ResultCard } from '../media/parts.tsx'
import { formatTime } from '../media/time.ts'
import { MergeIncompatible, planMerge, type MergeMode, type MergeSize } from './merge.ts'
import { MultiStatus } from './parts.tsx'
import { probeVideo, type BrowserMeta } from './probe.ts'
import { useMulti } from './useMulti.ts'

interface Item {
  id: number
  file: File
  /** undefined = đang đọc, null = trình duyệt không đọc được (ffmpeg vẫn có thể xử lý) */
  meta?: BrowserMeta | null
}

let nextId = 1

const BLOCKER_TEXT = {
  video: t('Các clip dùng bộ mã hoá hình khác nhau.'),
  size: t('Các clip có kích thước khung hình khác nhau.'),
  fps: t('Các clip có số khung hình/giây khác nhau.'),
  audio: t('Các clip có âm thanh khác nhau (bộ mã hoá, tần số hoặc số kênh), hoặc clip có tiếng, clip không.'),
}

export default function MergeVideoPage() {
  const [items, setItems] = useState<Item[]>([])
  const [mode, setMode] = useState<MergeMode>('auto')
  const [size, setSize] = useState<MergeSize>('first')
  const [copied, setCopied] = useState<boolean | null>(null)
  const dragId = useRef<number | null>(null)
  const { state, run, cancel, reset } = useMulti()
  const running = state.status === 'running'

  const change = (fn: (list: Item[]) => Item[]) => {
    reset()
    setItems(fn)
  }

  const addFiles = (files: File[]) => {
    const added = files.filter(isVideoFile).map((file): Item => ({ id: nextId++, file }))
    if (added.length === 0) return
    change((list) => [...list, ...added])
    for (const it of added) {
      void probeVideo(it.file).then((meta) => setItems((list) => list.map((x) => (x.id === it.id ? { ...x, meta } : x))))
    }
  }

  const move = (from: number, to: number) =>
    change((list) => {
      if (to < 0 || to >= list.length || from === to) return list
      const next = list.slice()
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })

  const totalDuration = items.reduce((s, it) => s + (it.meta?.duration ?? 0), 0)
  const totalSize = items.reduce((s, it) => s + it.file.size, 0)

  const merge = () => {
    if (items.length < 2) return
    const list = items
    setCopied(null)
    void run(
      list.map((it) => it.file),
      ({ inputs, infos }) => {
        const noVideo = infos.findIndex((i) => !i.video)
        if (noVideo >= 0) throw new PlanError(t('File “{name}” không có hình ảnh.', { name: list[noVideo].file.name }))
        try {
          const plan = planMerge(
            inputs.map((path, i) => ({ path, info: infos[i], fallbackDuration: list[i].meta?.duration ?? 0 })),
            mode,
            size,
          )
          setCopied(plan.copied)
          const base = list[0].file.name.replace(/\.[^.]+$/, '')
          return {
            commands: [plan.args],
            files: plan.list ? [plan.list] : [],
            outputs: [{ name: plan.out.name, mime: plan.out.mime, downloadName: `${base}-ghep.${plan.out.ext}` }],
            totalSeconds: plan.totalSeconds,
          }
        } catch (e) {
          if (e instanceof MergeIncompatible) {
            throw new PlanError(
              t('Không ghép nhanh được: {reason} Hãy chọn “Mã hoá lại”.', {
                reason: BLOCKER_TEXT[e.message as keyof typeof BLOCKER_TEXT] ?? '',
              }),
            )
          }
          throw e
        }
      },
    )
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Ghép video')}
        description={t('Nối nhiều đoạn video thành một file theo thứ tự bạn sắp xếp. Clip cùng định dạng được ghép nhanh không giảm chất lượng; clip khác nhau được đưa về cùng khung hình.')}
      />
      <FileDropzone
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả các video vào đây')}
        subtitle={t('hoặc bấm để chọn — thêm bao nhiêu lần cũng được')}
        onFiles={addFiles}
      />

      {items.length > 0 && (
        <Stack spacing={1}>
          {items.map((it, i) => (
            <Paper
              key={it.id}
              variant="outlined"
              draggable={!running}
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
              sx={{ p: 1.5 }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <DragIndicatorIcon
                  fontSize="small"
                  sx={{ color: 'text.disabled', cursor: 'grab', display: { xs: 'none', sm: 'block' } }}
                />
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ width: 24, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
                >
                  {i + 1}
                </Typography>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={it.file.name} sx={{ fontWeight: 500 }}>
                    {it.file.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {it.meta === undefined
                      ? t('Đang đọc…')
                      : it.meta === null
                        ? `${t('Trình duyệt không xem trước được — vẫn ghép được')} · ${formatBytes(it.file.size)}`
                        : `${it.meta.width}×${it.meta.height} · ${formatTime(it.meta.duration)} · ${formatBytes(it.file.size)}`}
                  </Typography>
                </Box>
                <Tooltip title={t('Đưa lên')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={running || i === 0}
                      onClick={() => move(i, i - 1)}
                      aria-label={t('Đưa {name} lên', { name: it.file.name })}
                    >
                      <ArrowUpwardIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('Đưa xuống')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={running || i === items.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label={t('Đưa {name} xuống', { name: it.file.name })}
                    >
                      <ArrowDownwardIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={t('Bỏ file này')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={running}
                      onClick={() => change((list) => list.filter((x) => x.id !== it.id))}
                      aria-label={t('Bỏ {name}', { name: it.file.name })}
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      {items.length > 0 && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('Cách ghép')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                color="primary"
                size="small"
                value={mode}
                disabled={running}
                onChange={(_, v: MergeMode | null) => v && setMode(v)}
                aria-label={t('Cách ghép')}
                sx={{ flexWrap: 'wrap' }}
              >
                <ToggleButton value="auto" sx={{ px: 2 }}>{t('Tự động')}</ToggleButton>
                <ToggleButton value="copy" sx={{ px: 2 }}>{t('Nhanh')}</ToggleButton>
                <ToggleButton value="encode" sx={{ px: 2 }}>{t('Mã hoá lại')}</ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {mode === 'auto'
                  ? t('Nếu mọi clip cùng định dạng, kích thước và fps (vd quay cùng một máy) thì ghép nhanh, không giảm chất lượng; nếu không thì mã hoá lại ra MP4.')
                  : mode === 'copy'
                    ? t('Nối thẳng dữ liệu, xong trong vài giây và giữ nguyên chất lượng. Chỉ dùng được khi các clip cùng định dạng, kích thước và fps.')
                    : t('Đưa mọi clip về cùng khung hình (thêm viền đen nếu khác tỉ lệ), cùng fps, xuất MP4 (H.264 + AAC). Chậm hơn nhiều.')}
              </Typography>
            </Box>

            {mode !== 'copy' && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Khung hình khi phải mã hoá lại')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  size="small"
                  value={size}
                  disabled={running}
                  onChange={(_, v: MergeSize | null) => v && setSize(v)}
                  aria-label={t('Khung hình khi phải mã hoá lại')}
                  sx={{ flexWrap: 'wrap' }}
                >
                  <ToggleButton value="first" sx={{ px: 2 }}>{t('Theo clip đầu tiên')}</ToggleButton>
                  {([1080, 720, 480] as const).map((p) => (
                    <ToggleButton key={p} value={p} sx={{ px: 2 }}>
                      {p}p
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
            )}

            {!running && (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Button variant="contained" size="large" disabled={items.length < 2} onClick={merge}>
                  {t('Ghép {count} video', { count: items.length })}
                </Button>
                <Button color="inherit" onClick={() => change(() => [])}>
                  {t('Xoá hết')}
                </Button>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {items.length < 2
                    ? t('Cần ít nhất 2 video.')
                    : totalDuration > 0
                      ? t('Tổng {duration} · {size}', { duration: formatTime(totalDuration), size: formatBytes(totalSize) })
                      : formatBytes(totalSize)}
                </Typography>
              </Stack>
            )}
          </Stack>
        </Paper>
      )}

      <MultiStatus state={state} onCancel={cancel} />
      {state.status === 'done' && copied !== null && (
        <Alert severity="success">
          {copied
            ? t('Đã ghép nhanh — dữ liệu gốc được giữ nguyên, không giảm chất lượng.')
            : mode === 'auto' ? t('Các clip khác định dạng nên đã được mã hoá lại ra MP4.') : t('Đã mã hoá lại ra MP4 (H.264 + AAC).')}
        </Alert>
      )}
      {state.status === 'done' && state.results.map((r) => <ResultCard key={r.url} result={r} />)}
      <LimitsNote />
    </Stack>
  )
}
