import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import FileDropzone from '../../components/FileDropzone.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { PlanError, renameWith } from '../media/ffmpeg.ts'
import { VIDEO_ACCEPT } from '../media/accept.ts'
import { LimitsNote, MediaPicker, ResultCard } from '../media/parts.tsx'
import {
  bandTop,
  canvasPng,
  concatList,
  DEFAULT_STYLE,
  drawBand,
  measureHeight,
  timeline,
  type SubPosition,
  type SubStyle,
} from './burn.ts'
import { MultiStatus } from './parts.tsx'
import { even } from './probe.ts'
import { decodeSubtitle, parseSubtitles, type Cue } from './subtitles.ts'
import { useMulti } from './useMulti.ts'

const SUB_ACCEPT = '.srt,.vtt,.ass,.ssa,text/vtt,application/x-subrip'

const FONTS = [
  { label: 'Arial', css: 'Arial, "Helvetica Neue", Helvetica, sans-serif' },
  { label: t('Phông hệ thống'), css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { label: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  { label: 'Tahoma', css: 'Tahoma, Verdana, sans-serif' },
  { label: 'Times New Roman', css: '"Times New Roman", Times, serif' },
  { label: 'Georgia', css: 'Georgia, serif' },
  { label: 'Courier New', css: '"Courier New", Courier, monospace' },
]

const SAMPLE = t('Phụ đề mẫu: Chào mừng các bạn!\nTiếng Việt có dấu hiển thị đúng: ắ ặ ẫ ữ ự ỵ')

interface SubFile {
  name: string
  cues: Cue[]
}

export default function BurnSubtitlesPage() {
  const [video, setVideo] = useState<File | null>(null)
  const [dims, setDims] = useState({ width: 0, height: 0 })
  const [sub, setSub] = useState<SubFile | null>(null)
  const [subError, setSubError] = useState('')
  const [style, setStyle] = useState<SubStyle>(DEFAULT_STYLE)
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const { state, run, cancel, reset } = useMulti()
  const running = state.status === 'running'

  const set = (patch: Partial<SubStyle>) => {
    reset()
    setStyle((s) => ({ ...s, ...patch }))
  }

  const loadSub = async (file: File | undefined) => {
    reset()
    setSubError('')
    if (!file) return
    try {
      const text = decodeSubtitle(new Uint8Array(await file.arrayBuffer()))
      const { cues } = parseSubtitles(text)
      if (cues.length === 0) {
        setSub(null)
        setSubError(t('Không tìm thấy câu phụ đề nào trong file “{name}”. Hỗ trợ SRT, VTT và ASS/SSA.', { name: file.name }))
        return
      }
      setSub({ name: file.name, cues })
    } catch {
      setSub(null)
      setSubError(t('Không đọc được file phụ đề.'))
    }
  }

  // Xem trước: khung hình hiện tại + phụ đề đúng thời điểm, vẽ bằng chính hàm dùng khi xuất
  const drawPreview = useCallback(() => {
    const canvas = previewRef.current
    const el = mediaRef.current
    if (!canvas || !(el instanceof HTMLVideoElement) || !el.videoWidth) return
    const w = el.videoWidth
    const h = el.videoHeight
    const scale = Math.min(1, 960 / w)
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const g = canvas.getContext('2d')!
    g.drawImage(el, 0, 0, canvas.width, canvas.height)
    const now = el.currentTime * 1000
    const active = sub?.cues.filter((c) => c.start <= now && c.end > now) ?? []
    const text = sub ? active.map((c) => c.text).join('\n') : SAMPLE
    if (!text) return
    const band = document.createElement('canvas')
    const bandH = Math.min(h, measureHeight(band.getContext('2d')!, text, style, w, h))
    drawBand(band, text, style, w, h, bandH)
    g.drawImage(band, 0, bandTop(style, h, bandH) * scale, w * scale, bandH * scale)
  }, [style, sub])

  useEffect(() => {
    const el = mediaRef.current
    drawPreview()
    if (!el) return
    const events = ['loadeddata', 'seeked', 'timeupdate'] as const
    events.forEach((e) => el.addEventListener(e, drawPreview))
    return () => events.forEach((e) => el.removeEventListener(e, drawPreview))
  }, [drawPreview, dims])

  const burn = () => {
    if (!video || !sub) return
    const cues = sub.cues
    const s = style
    void run([video], async ({ inputs, infos }, onPrepare) => {
      const info = infos[0]
      if (!info.video) throw new PlanError(t('File này không có hình ảnh.'))
      const w = info.video.width
      const h = info.video.height
      const segs = timeline(cues)
      if (segs.every((x) => !x.text)) throw new PlanError(t('Phụ đề không có câu nào có chữ.'))
      const texts = [...new Set(segs.map((x) => x.text).filter(Boolean))]
      const canvas = document.createElement('canvas')
      const g = canvas.getContext('2d')!
      const bandH = even(Math.min(h, Math.max(...texts.map((tx) => measureHeight(g, tx, s, w, h)))))
      const files: { name: string; data: Uint8Array | string }[] = []
      const nameOf = new Map<string, string>()
      drawBand(canvas, '', s, w, h, bandH)
      files.push({ name: 'sub_blank.png', data: await canvasPng(canvas) })
      for (const [i, tx] of texts.entries()) {
        drawBand(canvas, tx, s, w, h, bandH)
        const name = `sub_${i}.png`
        files.push({ name, data: await canvasPng(canvas) })
        nameOf.set(tx, name)
        if (i % 10 === 0) onPrepare(i / texts.length)
      }
      onPrepare(1)
      files.push({ name: 'subs.txt', data: concatList(segs, (tx) => nameOf.get(tx)!, 'sub_blank.png') })
      const y = bandTop(s, h, bandH)
      const audio = !info.audio
        ? []
        : ['aac', 'mp3'].includes(info.audio.codec)
          ? ['-map', '0:a:0', '-c:a', 'copy']
          : ['-map', '0:a:0', '-c:a', 'aac', '-b:a', '160k']
      return {
        files,
        commands: [
          [
            '-i', inputs[0],
            '-f', 'concat', '-i', 'subs.txt',
            '-filter_complex', `[1:v]format=rgba[s];[0:v][s]overlay=0:${y}:eof_action=repeat,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p[v]`,
            '-map', '[v]',
            ...audio,
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
            '-movflags', '+faststart',
            'out.mp4',
          ],
        ],
        outputs: [{ name: 'out.mp4', mime: 'video/mp4', downloadName: renameWith(video.name, 'mp4', '-phude') }],
        totalSeconds: info.duration,
      }
    })
  }

  const fontValue = FONTS.some((f) => f.css === style.font) ? style.font : FONTS[0].css

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Gắn phụ đề vào video')}
        description={t('In cứng phụ đề SRT, VTT hoặc ASS lên hình — xem được trên mọi trình phát, mạng xã hội. Chỉnh phông, cỡ chữ, màu, viền, vị trí; hiển thị đúng tiếng Việt có dấu.')}
      />

      <MediaPicker
        file={video}
        onFile={(f) => {
          reset()
          setDims({ width: 0, height: 0 })
          setVideo(f)
        }}
        accept={VIDEO_ACCEPT}
        title={t('Kéo thả video vào đây')}
        subtitle={t('hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…')}
        onMediaEl={(el) => {
          mediaRef.current = el
        }}
        onMeta={(m) => setDims({ width: m.width, height: m.height })}
        disabled={running}
      />

      {sub ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography noWrap title={sub.name} sx={{ fontWeight: 500 }}>
                {sub.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('{count} câu phụ đề', { count: sub.cues.length })}
              </Typography>
            </Box>
            <Button size="small" color="inherit" disabled={running} onClick={() => setSub(null)} sx={{ flexShrink: 0 }}>
              {t('Chọn file khác')}
            </Button>
          </Stack>
        </Paper>
      ) : (
        <FileDropzone
          accept={SUB_ACCEPT}
          multiple={false}
          title={t('Kéo thả file phụ đề vào đây')}
          subtitle={t('hoặc bấm để chọn — SRT, VTT, ASS/SSA')}
          onFiles={(files) => void loadSub(files[0])}
        />
      )}
      {subError && <Alert severity="error">{subError}</Alert>}

      {video && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {sub ? t('Xem trước tại vị trí đang phát') : t('Xem trước (chữ mẫu — hãy chọn file phụ đề)')}
              </Typography>
              <Box
                component="canvas"
                ref={previewRef}
                sx={{ display: 'block', width: '100%', maxHeight: 420, objectFit: 'contain', borderRadius: 1, bgcolor: 'black' }}
              />
              {dims.width === 0 && (
                <Typography variant="caption" color="text.secondary">
                  {t('Bản xem trước hiện khi trình duyệt mở được video.')}
                </Typography>
              )}
            </Box>

            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
              <TextField
                select
                size="small"
                label={t('Phông chữ')}
                value={fontValue}
                disabled={running}
                onChange={(e) => set({ font: e.target.value })}
              >
                {FONTS.map((f) => (
                  <MenuItem key={f.css} value={f.css} sx={{ fontFamily: f.css }}>
                    {f.label}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <ColorField label={t('Màu chữ')} value={style.color} disabled={running} onChange={(color) => set({ color })} />
                <ColorField label={t('Màu viền')} value={style.outlineColor} disabled={running} onChange={(outlineColor) => set({ outlineColor })} />
              </Stack>
              <Box>
                <Typography variant="body2" id="size-label">
                  {t('Cỡ chữ: {value}% cạnh ngắn của video', { value: style.sizePct })}
                </Typography>
                <Slider
                  aria-labelledby="size-label"
                  value={style.sizePct}
                  min={2.5}
                  max={12}
                  step={0.5}
                  disabled={running}
                  onChange={(_, v) => set({ sizePct: v as number })}
                />
              </Box>
              <Box>
                <Typography variant="body2" id="outline-label">
                  {t('Độ dày viền: {value}', { value: style.outlinePct === 0 ? t('không viền') : `${style.outlinePct}%` })}
                </Typography>
                <Slider
                  aria-labelledby="outline-label"
                  value={style.outlinePct}
                  min={0}
                  max={20}
                  step={1}
                  disabled={running}
                  onChange={(_, v) => set({ outlinePct: v as number })}
                />
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Vị trí')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  size="small"
                  value={style.position}
                  disabled={running}
                  onChange={(_, v: SubPosition | null) => v && set({ position: v })}
                  aria-label={t('Vị trí')}
                >
                  <ToggleButton value="bottom" sx={{ px: 2 }}>{t('Dưới')}</ToggleButton>
                  <ToggleButton value="middle" sx={{ px: 2 }}>{t('Giữa')}</ToggleButton>
                  <ToggleButton value="top" sx={{ px: 2 }}>{t('Trên')}</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography variant="body2" id="margin-label">
                  {t('Cách mép: {value}% chiều cao', { value: style.marginPct })}
                </Typography>
                <Slider
                  aria-labelledby="margin-label"
                  value={style.marginPct}
                  min={0}
                  max={25}
                  step={1}
                  disabled={running || style.position === 'middle'}
                  onChange={(_, v) => set({ marginPct: v as number })}
                />
              </Box>
            </Box>

            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <FormControlLabel
                control={<Switch checked={style.bold} disabled={running} onChange={(e) => set({ bold: e.target.checked })} />}
                label={t('Chữ đậm')}
              />
              <FormControlLabel
                control={<Switch checked={style.box} disabled={running} onChange={(e) => set({ box: e.target.checked })} />}
                label={t('Nền tối sau chữ')}
              />
            </Stack>

            {!running && (
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Button variant="contained" size="large" disabled={!sub} onClick={burn}>
                  {t('Gắn phụ đề')}
                </Button>
                <Button color="inherit" onClick={() => set(DEFAULT_STYLE)}>
                  {t('Kiểu mặc định')}
                </Button>
                {!sub && (
                  <Typography variant="body2" color="text.secondary">
                    {t('Hãy chọn file phụ đề.')}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>
        </Paper>
      )}

      <MultiStatus state={state} onCancel={cancel} prepareLabel={t('Đang vẽ phụ đề…')} />
      {state.status === 'done' && state.results.map((r) => <ResultCard key={r.url} result={r} originalSize={video?.size} />)}
      <Typography variant="caption" color="text.secondary" component="p">
        {t('Phụ đề lệch giờ? Dùng công cụ “Đổi & chỉnh phụ đề SRT/VTT” để dời hoặc co giãn thời gian trước. Định dạng riêng của ASS (màu, vị trí từng câu, hiệu ứng) không được giữ — mọi câu dùng kiểu bạn chọn ở trên.')}
      </Typography>
      <LimitsNote />
    </Stack>
  )
}

function ColorField({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <Stack component="label" direction="row" spacing={1} sx={{ alignItems: 'center', cursor: disabled ? 'default' : 'pointer' }}>
      <Box
        component="input"
        type="color"
        value={value}
        disabled={disabled}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={{ width: 40, height: 40, p: 0, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'transparent', cursor: 'inherit' }}
      />
      <Typography variant="body2">{label}</Typography>
    </Stack>
  )
}
