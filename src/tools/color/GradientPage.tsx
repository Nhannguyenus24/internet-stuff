import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import ColorInput from './ColorInput.tsx'
import { mix, parseHex, toHex } from './colorMath.ts'
import { gradientCss, paintGradient, sortedStops, type Gradient, type GradientType } from './gradient.ts'
import { CHECKER } from './Swatch.tsx'

let nextId = 1
const stops = (...list: [string, number][]) => list.map(([color, pos]) => ({ id: nextId++, color, pos }))

const PRESETS: { name: string; make: () => Gradient }[] = [
  { name: t('Hoàng hôn'), make: () => ({ type: 'linear', angle: 135, stops: stops(['#ff7e5f', 0], ['#feb47b', 100]) }) },
  { name: t('Đại dương'), make: () => ({ type: 'linear', angle: 90, stops: stops(['#0f766e', 0], ['#22d3ee', 50], ['#1d4ed8', 100]) }) },
  { name: t('Kẹo ngọt'), make: () => ({ type: 'linear', angle: 45, stops: stops(['#f472b6', 0], ['#c084fc', 50], ['#60a5fa', 100]) }) },
  { name: t('Mặt trời'), make: () => ({ type: 'radial', angle: 0, stops: stops(['#fde68a', 0], ['#f59e0b', 55], ['#7c2d12', 100]) }) },
  { name: t('Cầu vồng'), make: () => ({ type: 'conic', angle: 0, stops: stops(['#ff0000', 0], ['#ffff00', 17], ['#00ff00', 33], ['#00ffff', 50], ['#0000ff', 67], ['#ff00ff', 83], ['#ff0000', 100]) }) },
  { name: t('Mờ dần'), make: () => ({ type: 'linear', angle: 180, stops: stops(['#111827', 0], ['#11182700', 100]) }) },
]

const parseSize = (s: string) => {
  const n = Number(s)
  return Number.isInteger(n) && n >= 1 && n <= 8192 ? n : 0
}

export default function GradientPage() {
  const [g, setG] = useState<Gradient>(() => PRESETS[1].make())
  const [width, setWidth] = useState('1200')
  const [height, setHeight] = useState('630')

  const css = gradientCss(g)
  const ordered = sortedStops(g)
  const w = parseSize(width)
  const h = parseSize(height)

  const patchStop = (id: number, p: Partial<{ color: string; pos: number }>) =>
    setG((cur) => ({ ...cur, stops: cur.stops.map((s) => (s.id === id ? { ...s, ...p } : s)) }))

  const addStop = () =>
    setG((cur) => {
      // Chèn vào giữa khoảng trống rộng nhất, màu là trung bình hai đầu
      const s = sortedStops(cur)
      let at = 0
      for (let i = 1; i < s.length - 1; i++) if (s[i + 1].pos - s[i].pos > s[at + 1].pos - s[at].pos) at = i
      const a = parseHex(s[at].color)
      const b = parseHex(s[at + 1].color)
      const color = a && b ? toHex(mix(a, b, 0.5)) : '#888888'
      return { ...cur, stops: [...cur.stops, { id: nextId++, color, pos: Math.round((s[at].pos + s[at + 1].pos) / 2) }] }
    })

  const downloadPng = () => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    paintGradient(ctx, g, w, h)
    canvas.toBlob((blob) => blob && downloadBlob(blob, `gradient-${w}x${h}.png`), 'image/png')
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo gradient')}
        description={t('Dựng gradient thẳng, toả tròn hoặc hình nón với bao nhiêu điểm màu tuỳ ý — chép CSS hoặc tải ảnh PNG.')}
      />

      <Box
        data-testid="gradient-preview"
        role="img"
        aria-label={t('Xem trước gradient')}
        sx={{
          height: { xs: 180, sm: 260 },
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
          background: `${css}, ${CHECKER}`,
        }}
      />

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {PRESETS.map((p) => {
          const sample = p.make()
          return (
            <Tooltip key={p.name} title={p.name}>
              <ButtonBase
                onClick={() => setG(p.make())}
                aria-label={t('Mẫu {name}', { name: p.name })}
                sx={{
                  width: 64,
                  height: 40,
                  borderRadius: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  background: `${gradientCss(sample)}, ${CHECKER}`,
                }}
              />
            </Tooltip>
          )
        })}
      </Stack>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              size="small"
              color="primary"
              value={g.type}
              onChange={(_, type: GradientType | null) => type && setG({ ...g, type })}
              aria-label={t('Kiểu gradient')}
            >
              <ToggleButton value="linear">{t('Thẳng')}</ToggleButton>
              <ToggleButton value="radial">{t('Toả tròn')}</ToggleButton>
              <ToggleButton value="conic">{t('Hình nón')}</ToggleButton>
            </ToggleButtonGroup>

            {g.type !== 'radial' && (
              <Box>
                <Typography variant="body2" id="angle-label">
                  {g.type === 'linear'
                    ? tRich('Góc: <b>{angle}°</b>', { b: (c) => <b>{c}</b>, angle: g.angle })
                    : tRich('Góc bắt đầu: <b>{angle}°</b>', { b: (c) => <b>{c}</b>, angle: g.angle })}
                </Typography>
                <Slider
                  aria-labelledby="angle-label"
                  min={0}
                  max={360}
                  value={g.angle}
                  onChange={(_, v) => setG({ ...g, angle: v as number })}
                  marks={[0, 90, 180, 270, 360].map((value) => ({ value }))}
                />
              </Box>
            )}

            <Stack spacing={1.5}>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="subtitle2">{t('Điểm màu ({count})', { count: g.stops.length })}</Typography>
                <Button size="small" startIcon={<AddIcon />} onClick={addStop}>
                  {t('Thêm điểm màu')}
                </Button>
              </Stack>
              {ordered.map((s, i) => (
                <Box
                  key={s.id}
                  data-testid="stop-row"
                  sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'start' }}
                >
                  <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                    <ColorInput label={t('Màu {index}', { index: i + 1 })} value={s.color} alpha onChange={(color) => patchStop(s.id, { color })} />
                    <Stack direction="row" spacing={2} sx={{ alignItems: 'center', pl: 0.5 }}>
                      <Slider
                        size="small"
                        min={0}
                        max={100}
                        value={s.pos}
                        aria-label={t('Vị trí màu {index}', { index: i + 1 })}
                        onChange={(_, v) => patchStop(s.id, { pos: v as number })}
                      />
                      <Typography variant="caption" sx={{ minWidth: '3rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {s.pos}%
                      </Typography>
                    </Stack>
                  </Stack>
                  <Tooltip title={g.stops.length <= 2 ? t('Cần ít nhất 2 điểm màu') : t('Xoá điểm màu')}>
                    <span>
                      <IconButton
                        disabled={g.stops.length <= 2}
                        aria-label={t('Xoá màu {index}', { index: i + 1 })}
                        onClick={() => setG((cur) => ({ ...cur, stops: cur.stops.filter((x) => x.id !== s.id) }))}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>
              ))}
            </Stack>
          </Stack>
        </Paper>

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <CodeField label="CSS" value={`background: ${css};`} minRows={3} maxRows={8} />
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
              {t('Tải ảnh PNG')}
            </Typography>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {(
                [
                  [t('Rộng'), width, setWidth, w],
                  [t('Cao'), height, setHeight, h],
                ] as const
              ).map(([label, value, set, parsed]) => (
                <TextField
                  key={label}
                  label={label}
                  size="small"
                  value={value}
                  error={!parsed}
                  helperText={!parsed ? '1–8192' : undefined}
                  onChange={(e) => set(e.target.value)}
                  sx={{ width: 130 }}
                  slotProps={{
                    htmlInput: { inputMode: 'numeric' },
                    input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                  }}
                />
              ))}
              <Button variant="contained" size="small" startIcon={<DownloadIcon />} disabled={!w || !h} onClick={downloadPng}>
                {t('Tải PNG')}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </Box>
    </Stack>
  )
}
