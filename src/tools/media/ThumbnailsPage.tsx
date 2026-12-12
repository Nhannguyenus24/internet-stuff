import { useState } from 'react'
import { zipSync } from 'fflate'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { PlanError } from './ffmpeg.ts'
import { VIDEO_ACCEPT } from './accept.ts'
import { JobStatus, LimitsNote, MediaPicker } from './parts.tsx'
import { formatTime, parseTime } from './time.ts'
import { useJob, type ResultFile } from './useJob.ts'

type Mode = 'even' | 'times'
type Format = 'jpg' | 'png'
/** 0 = giữ nguyên kích thước gốc */
const WIDTHS = [0, 1280, 640, 320]

function parseTimes(text: string): number[] | null {
  const parts = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)
  if (parts.length === 0 || parts.length > 60) return null
  const times = parts.map(parseTime)
  return times.some(Number.isNaN) ? null : times
}

export default function ThumbnailsPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<Mode>('even')
  const [count, setCount] = useState(6)
  const [timesText, setTimesText] = useState('0:01, 0:05')
  const [format, setFormat] = useState<Format>('jpg')
  const [width, setWidth] = useState(0)
  const [requested, setRequested] = useState(0)
  const { state, run, cancel, reset } = useJob()
  const running = state.status === 'running'

  const times = mode === 'times' ? parseTimes(timesText) : []
  const invalid = times === null

  const generate = () => {
    if (!file || invalid) return
    const base = file.name.replace(/\.[^.]+$/, '')
    void run(file, ({ input, info }) => {
      if (!info.video) throw new PlanError('File này không có hình ảnh.')
      let stamps = times ?? []
      if (mode === 'even') {
        if (!(info.duration > 0)) throw new PlanError('Không đọc được độ dài video — hãy nhập mốc thời gian cụ thể.')
        // Lấy giữa mỗi khoảng để tránh khung đen ở đầu/cuối
        stamps = Array.from({ length: count }, (_, i) => (info.duration * (i + 0.5)) / count)
      }
      setRequested(stamps.length)
      const pad = String(stamps.length).length
      return {
        // Mỗi khung một lần chạy: nhảy thẳng tới mốc (-ss trước -i) nên nhanh kể cả video dài
        commands: stamps.map((t, i) => [
          '-ss', t.toFixed(3),
          '-i', input,
          '-frames:v', '1',
          ...(width ? ['-vf', `scale=${width}:-2:flags=lanczos`] : []),
          // `-huffman default`: bảng Huffman tối ưu làm bộ mã hoá JPEG của bản WASM này sập khi đặt chất lượng
          ...(format === 'jpg' ? ['-c:v', 'mjpeg', '-qscale:v', '2', '-huffman', 'default'] : []),
          '-update', '1',
          `thumb_${i}.${format}`,
        ]),
        outputs: stamps.map((t, i) => ({
          name: `thumb_${i}.${format}`,
          mime: format === 'jpg' ? 'image/jpeg' : 'image/png',
          downloadName: `${base}-${String(i + 1).padStart(pad, '0')}.${format}`,
          label: formatTime(t),
        })),
      }
    })
  }

  const downloadZip = async (results: ResultFile[]) => {
    const entries: Record<string, Uint8Array> = {}
    for (const r of results) entries[r.name] = new Uint8Array(await r.blob.arrayBuffer())
    // Ảnh đã nén sẵn → chỉ đóng gói, không nén thêm
    const zip = zipSync(entries, { level: 0 })
    downloadBlob(new Blob([zip.slice()], { type: 'application/zip' }), `${file?.name.replace(/\.[^.]+$/, '') ?? 'thumbnails'}-thumbnails.zip`)
  }

  const results = state.status === 'done' ? state.results : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tạo ảnh thumbnail từ video"
        description="Chụp các khung hình của video thành ảnh JPG/PNG — rải đều theo độ dài hoặc tại những mốc thời gian bạn chọn."
      />

      <MediaPicker
        file={file}
        onFile={(f) => {
          reset()
          setFile(f)
        }}
        accept={VIDEO_ACCEPT}
        title="Kéo thả video vào đây"
        subtitle="hoặc bấm để chọn — MP4, MOV, MKV, WebM, AVI…"
        disabled={running}
      />

      {file && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              size="small"
              value={mode}
              disabled={running}
              onChange={(_, v: Mode | null) => v && setMode(v)}
              aria-label="Cách chọn khung hình"
            >
              <ToggleButton value="even">Rải đều</ToggleButton>
              <ToggleButton value="times">Theo mốc thời gian</ToggleButton>
            </ToggleButtonGroup>

            {mode === 'even' ? (
              <Box>
                <Typography variant="body2" id="thumb-count-label">
                  Số ảnh: <b>{count}</b>
                </Typography>
                <Slider
                  aria-labelledby="thumb-count-label"
                  value={count}
                  min={1}
                  max={24}
                  disabled={running}
                  onChange={(_, v) => setCount(v as number)}
                />
              </Box>
            ) : (
              <TextField
                label="Các mốc thời gian"
                value={timesText}
                disabled={running}
                error={invalid}
                helperText={
                  invalid
                    ? 'Nhập tối đa 60 mốc dạng phút:giây hoặc số giây, cách nhau bằng dấu phẩy'
                    : 'Ví dụ: 0:05, 1:30, 95.5'
                }
                onChange={(e) => setTimesText(e.target.value)}
                fullWidth
              />
            )}

            <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Định dạng
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  size="small"
                  value={format}
                  disabled={running}
                  onChange={(_, v: Format | null) => v && setFormat(v)}
                  aria-label="Định dạng ảnh"
                >
                  <ToggleButton value="jpg" sx={{ px: 2 }}>JPG</ToggleButton>
                  <ToggleButton value="png" sx={{ px: 2 }}>PNG</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Chiều rộng (px)
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  color="primary"
                  size="small"
                  value={width}
                  disabled={running}
                  onChange={(_, v: number | null) => v !== null && setWidth(v)}
                  aria-label="Chiều rộng ảnh"
                >
                  {WIDTHS.map((w) => (
                    <ToggleButton key={w} value={w} sx={{ px: 2 }}>
                      {w || 'Gốc'}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
            </Stack>

            {!running && (
              <Box>
                <Button variant="contained" size="large" disabled={invalid} onClick={generate}>
                  Tạo thumbnail
                </Button>
              </Box>
            )}
          </Stack>
        </Paper>
      )}

      <JobStatus state={state} onCancel={cancel} />

      {results.length > 0 && (
        <Stack spacing={2}>
          {results.length < requested && (
            <Alert severity="warning">
              {requested - results.length} mốc nằm ngoài độ dài video nên không có ảnh.
            </Alert>
          )}
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
            }}
          >
            {results.map((r) => (
              <Paper key={r.url} variant="outlined" sx={{ overflow: 'hidden' }} data-testid="media-thumb">
                <Box
                  component="img"
                  src={r.url}
                  alt={`Khung hình tại ${r.label}`}
                  sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', bgcolor: 'black' }}
                />
                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', px: 1.5, py: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {r.label} · {formatBytes(r.size)}
                  </Typography>
                  <Button component="a" href={r.url} download={r.name} size="small" sx={{ minWidth: 0 }}>
                    Tải
                  </Button>
                </Stack>
              </Paper>
            ))}
          </Box>
          {results.length > 1 && (
            <Box>
              <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => void downloadZip(results)}>
                Tải tất cả (.zip)
              </Button>
            </Box>
          )}
        </Stack>
      )}
      <LimitsNote />
    </Stack>
  )
}
