import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CasinoIcon from '@mui/icons-material/CasinoOutlined'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import LinkIcon from '@mui/icons-material/Link'
import LinkOffIcon from '@mui/icons-material/LinkOff'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import ColorInput from '../color/ColorInput.tsx'
import { blobCss, radiusCss, shadowCss, type Blob, type Corners, type ShadowLayer } from './shadow.ts'

let nextId = 1
const layer = (x: number, y: number, blur: number, spread: number, color: string, inset = false): ShadowLayer => ({
  id: nextId++,
  x,
  y,
  blur,
  spread,
  color,
  inset,
})

interface Preset {
  name: string
  layers: () => ShadowLayer[]
  bg?: string
  box?: string
}

const PRESETS: Preset[] = [
  { name: t('Mềm'), layers: () => [layer(0, 10, 30, -5, '#00000026')] },
  { name: t('Thẻ (Material)'), layers: () => [layer(0, 1, 3, 0, '#0000001f'), layer(0, 1, 2, 0, '#0000003d')] },
  { name: t('Nổi cao'), layers: () => [layer(0, 25, 50, -12, '#00000040')] },
  {
    name: t('Nhiều lớp mượt'),
    layers: () => [layer(0, 1, 1, 0, '#00000014'), layer(0, 2, 2, 0, '#00000014'), layer(0, 4, 4, 0, '#00000014'), layer(0, 8, 8, 0, '#00000014'), layer(0, 16, 16, 0, '#00000014')],
  },
  { name: t('Viền cứng'), layers: () => [layer(6, 6, 0, 0, '#111111')], box: '#fde68a' },
  { name: t('Phát sáng'), layers: () => [layer(0, 0, 24, 4, '#3b82f699')], bg: '#0f172a', box: '#1e293b' },
  { name: 'Neumorphism', layers: () => [layer(8, 8, 16, 0, '#bebebe'), layer(-8, -8, 16, 0, '#ffffff')], bg: '#e0e0e0', box: '#e0e0e0' },
  { name: t('Lõm vào'), layers: () => [layer(0, 2, 6, 0, '#00000040', true)] },
]

type RadiusMode = 'corners' | 'blob'

function SliderRow({ label, value, min, max, unit = 'px', onChange }: { label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
          {value}
          {unit}
        </Typography>
      </Stack>
      <Slider size="small" min={min} max={max} value={value} aria-label={label} onChange={(_, v) => onChange(v as number)} />
    </Box>
  )
}

export default function ShadowRadiusPage() {
  const [layers, setLayers] = useState<ShadowLayer[]>(() => PRESETS[0].layers())
  const [active, setActive] = useState(0)
  const [bg, setBg] = useState('#f1f5f9')
  const [boxColor, setBoxColor] = useState('#ffffff')
  const [width, setWidth] = useState(240)
  const [height, setHeight] = useState(180)
  const [radiusMode, setRadiusMode] = useState<RadiusMode>('corners')
  const [corners, setCorners] = useState<Corners>({ tl: 16, tr: 16, br: 16, bl: 16 })
  const [unit, setUnit] = useState<'px' | '%'>('px')
  const [linked, setLinked] = useState(true)
  const [blob, setBlob] = useState<Blob>({ top: 30, right: 30, bottom: 70, left: 70 })

  const cur = layers[Math.min(active, layers.length - 1)]
  const patch = (p: Partial<ShadowLayer>) => setLayers((ls) => ls.map((l) => (l.id === cur.id ? { ...l, ...p } : l)))
  const shadow = shadowCss(layers)
  const radius = radiusMode === 'blob' ? blobCss(blob) : radiusCss(corners, unit)
  const css = `box-shadow: ${shadow};\nborder-radius: ${radius};`
  const maxCorner = unit === '%' ? 50 : Math.ceil(Math.min(width, height) / 2)

  const applyPreset = (p: Preset) => {
    setLayers(p.layers())
    setActive(0)
    if (p.bg) setBg(p.bg)
    else if (bg === '#0f172a' || bg === '#e0e0e0') setBg('#f1f5f9')
    if (p.box) setBoxColor(p.box)
    else if (boxColor !== '#ffffff') setBoxColor('#ffffff')
  }

  const setCorner = (k: keyof Corners, v: number) => setCorners((c) => (linked ? { tl: v, tr: v, br: v, bl: v } : { ...c, [k]: v }))

  const randomBlob = () => {
    const r = () => 20 + Math.floor(Math.random() * 61)
    setBlob({ top: r(), right: r(), bottom: r(), left: r() })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo box-shadow / border-radius CSS')}
        description={t('Chỉnh bóng đổ nhiều lớp (cả bóng lõm) và bo góc từng góc hoặc kiểu "blob" bằng thanh trượt, xem ngay kết quả và chép CSS.')}
      />

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: { xs: 300, sm: 380 },
          borderRadius: 3,
          border: 1,
          borderColor: 'divider',
          bgcolor: bg,
          overflow: 'hidden',
          transition: 'background-color .2s',
        }}
      >
        <Box
          data-testid="shadow-preview"
          role="img"
          aria-label={t('Xem trước')}
          sx={{ width: `min(${width}px, 80%)`, height, maxHeight: '80%', bgcolor: boxColor }}
          style={{ boxShadow: shadow, borderRadius: radius }}
        />
      </Box>

      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
        {PRESETS.map((p) => (
          <ButtonBase
            key={p.name}
            onClick={() => applyPreset(p)}
            sx={{ px: 1.5, py: 1, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: p.bg ?? 'background.paper', gap: 1 }}
          >
            <Box sx={{ width: 22, height: 22, borderRadius: 1, bgcolor: p.box ?? '#ffffff' }} style={{ boxShadow: shadowCss(p.layers()) }} />
            <Typography variant="body2" sx={{ color: p.bg === '#0f172a' ? '#f8fafc' : p.bg ? '#1b222c' : 'text.primary' }}>
              {p.name}
            </Typography>
          </ButtonBase>
        ))}
      </Stack>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Section
          title="box-shadow"
          action={
            <Button size="small" startIcon={<AddIcon />} onClick={() => {
              setLayers((ls) => [...ls, layer(0, 4, 12, 0, '#00000033')])
              setActive(layers.length)
            }}>
              {t('Thêm lớp')}
            </Button>
          }
        >
          {layers.length === 0 ? (
            <Typography color="text.secondary">{t('Chưa có lớp bóng nào.')}</Typography>
          ) : (
            <Stack spacing={1.5}>
              <Stack direction="row" sx={{ alignItems: 'center' }}>
                <Tabs value={Math.min(active, layers.length - 1)} onChange={(_, v: number) => setActive(v)} variant="scrollable" sx={{ flexGrow: 1, minHeight: 40 }}>
                  {layers.map((l, i) => (
                    <Tab key={l.id} label={t('Lớp {index}', { index: i + 1 })} sx={{ minHeight: 40 }} />
                  ))}
                </Tabs>
                <Tooltip title={t('Xoá lớp này')}>
                  <IconButton
                    aria-label={t('Xoá lớp này')}
                    onClick={() => {
                      setLayers((ls) => ls.filter((l) => l.id !== cur.id))
                      setActive((a) => Math.max(0, a - 1))
                    }}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Tooltip>
              </Stack>
              <SliderRow label={t('Lệch ngang (X)')} value={cur.x} min={-100} max={100} onChange={(x) => patch({ x })} />
              <SliderRow label={t('Lệch dọc (Y)')} value={cur.y} min={-100} max={100} onChange={(y) => patch({ y })} />
              <SliderRow label={t('Độ nhoè (blur)')} value={cur.blur} min={0} max={150} onChange={(blur) => patch({ blur })} />
              <SliderRow label={t('Độ loang (spread)')} value={cur.spread} min={-60} max={60} onChange={(spread) => patch({ spread })} />
              <ColorInput label={t('Màu bóng')} value={cur.color} alpha onChange={(color) => patch({ color })} />
              <FormControlLabel control={<Switch checked={cur.inset} onChange={(e) => patch({ inset: e.target.checked })} />} label={t('Bóng lõm vào trong (inset)')} />
            </Stack>
          )}
        </Section>

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Section title="border-radius">
            <Stack spacing={1.5}>
              <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={radiusMode} onChange={(_, v: RadiusMode | null) => v && setRadiusMode(v)} aria-label={t('Kiểu bo góc')}>
                <ToggleButton value="corners">{t('Từng góc')}</ToggleButton>
                <ToggleButton value="blob">{t('Blob (elip)')}</ToggleButton>
              </ToggleButtonGroup>
              {radiusMode === 'corners' ? (
                <>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <ToggleButtonGroup exclusive size="small" value={unit} onChange={(_, v: 'px' | '%' | null) => {
                      if (!v) return
                      setUnit(v)
                      setCorners((c) => {
                        const cap = v === '%' ? 50 : 999
                        return { tl: Math.min(c.tl, cap), tr: Math.min(c.tr, cap), br: Math.min(c.br, cap), bl: Math.min(c.bl, cap) }
                      })
                    }} aria-label={t('Đơn vị')}>
                      <ToggleButton value="px">px</ToggleButton>
                      <ToggleButton value="%">%</ToggleButton>
                    </ToggleButtonGroup>
                    <Tooltip title={linked ? t('Đang chỉnh cả 4 góc cùng lúc') : t('Đang chỉnh riêng từng góc')}>
                      <Button size="small" startIcon={linked ? <LinkIcon /> : <LinkOffIcon />} onClick={() => setLinked(!linked)}>
                        {linked ? t('4 góc như nhau') : t('Từng góc riêng')}
                      </Button>
                    </Tooltip>
                  </Stack>
                  {linked ? (
                    <SliderRow label={t('Cả 4 góc')} value={corners.tl} min={0} max={maxCorner} unit={unit} onChange={(v) => setCorner('tl', v)} />
                  ) : (
                    <>
                      <SliderRow label={t('Trên trái')} value={corners.tl} min={0} max={maxCorner} unit={unit} onChange={(v) => setCorner('tl', v)} />
                      <SliderRow label={t('Trên phải')} value={corners.tr} min={0} max={maxCorner} unit={unit} onChange={(v) => setCorner('tr', v)} />
                      <SliderRow label={t('Dưới phải')} value={corners.br} min={0} max={maxCorner} unit={unit} onChange={(v) => setCorner('br', v)} />
                      <SliderRow label={t('Dưới trái')} value={corners.bl} min={0} max={maxCorner} unit={unit} onChange={(v) => setCorner('bl', v)} />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Typography variant="body2" color="text.secondary">
                    {t('Mỗi thanh là một điểm trên một cạnh của hộp; hai góc kề nhau chia nhau cạnh đó nên hình luôn mềm mại.')}
                  </Typography>
                  <SliderRow label={t('Cạnh trên (từ trái)')} value={blob.top} min={0} max={100} unit="%" onChange={(top) => setBlob({ ...blob, top })} />
                  <SliderRow label={t('Cạnh phải (từ trên)')} value={blob.right} min={0} max={100} unit="%" onChange={(right) => setBlob({ ...blob, right })} />
                  <SliderRow label={t('Cạnh dưới (từ trái)')} value={blob.bottom} min={0} max={100} unit="%" onChange={(bottom) => setBlob({ ...blob, bottom })} />
                  <SliderRow label={t('Cạnh trái (từ trên)')} value={blob.left} min={0} max={100} unit="%" onChange={(left) => setBlob({ ...blob, left })} />
                  <Box>
                    <Button size="small" startIcon={<CasinoIcon />} onClick={randomBlob}>
                      {t('Hình ngẫu nhiên')}
                    </Button>
                  </Box>
                </>
              )}
            </Stack>
          </Section>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
              {t('Hộp xem trước')}
            </Typography>
            <Stack spacing={1.5}>
              <SliderRow label={t('Rộng')} value={width} min={60} max={400} onChange={setWidth} />
              <SliderRow label={t('Cao')} value={height} min={60} max={320} onChange={setHeight} />
              <ColorInput label={t('Màu hộp')} value={boxColor} onChange={setBoxColor} />
              <ColorInput label={t('Màu nền')} value={bg} onChange={setBg} />
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <CodeField label="CSS" value={css} minRows={2} maxRows={10} />
    </Stack>
  )
}
