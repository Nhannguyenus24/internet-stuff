import { useState, type FormEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import MapIcon from '@mui/icons-material/Map'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import CoordField, { COORD_HINT } from './CoordField.tsx'
import { formatDDM, formatDecimal, formatDMS, formatUTM, parseLatLng, plusCodeEncode, toUTM, utmDefined, type LatLng } from './geo.ts'
import { MONO } from '../../theme.ts'
import { t, tRich } from '../../i18n/index.ts'

const f6 = (n: number) => n.toFixed(6)

/** Khung nhìn (bbox) quanh điểm ở mức zoom cho trước, cho khung ~800×420 px */
function embedUrl(p: LatLng, zoom: number): string {
  const lngSpan = (360 / (256 * 2 ** zoom)) * 800
  const latSpan = lngSpan * (420 / 800) * Math.max(0.05, Math.cos((p.lat * Math.PI) / 180))
  const south = Math.max(-85, p.lat - latSpan / 2)
  const north = Math.min(85, p.lat + latSpan / 2)
  const bbox = [p.lng - lngSpan / 2, south, p.lng + lngSpan / 2, north].map(f6).join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${f6(p.lat)},${f6(p.lng)}`
}

export default function MapViewPage() {
  const [text, setText] = useState('')
  // Chỉ tải bản đồ sau khi người dùng bấm xem
  const [point, setPoint] = useState<LatLng | null>(null)
  const [zoom, setZoom] = useState(15)
  const [shownZoom, setShownZoom] = useState(15)

  const parsed = parseLatLng(text)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (parsed) setPoint(parsed)
  }

  const formats = point
    ? [
        { label: t('Thập phân'), value: formatDecimal(point) },
        { label: 'DMS', value: formatDMS(point) },
        { label: 'DDM', value: formatDDM(point) },
        ...(utmDefined(point) ? [{ label: 'UTM', value: formatUTM(toUTM(point)) }] : []),
        { label: 'Plus Code', value: plusCodeEncode(point) },
        { label: 'geo: URI', value: `geo:${f6(point.lat)},${f6(point.lng)}` },
      ]
    : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Xem toạ độ trên bản đồ')}
        description={t('Nhập hoặc dán một toạ độ để xem vị trí trên bản đồ OpenStreetMap.')}
        privacy="online"
        note={t('Khi bấm “Xem bản đồ”, toạ độ bạn nhập được gửi tới openstreetmap.org để tải bản đồ. Không có gì được gửi trước khi bạn bấm.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' }, alignItems: 'start' }}>
          <CoordField label={t('Toạ độ')} value={text} onChange={setText} testId="map-coord" />
          <Button type="submit" variant="contained" size="large" startIcon={<MapIcon />} disabled={!parsed}>
            {t('Xem bản đồ')}
          </Button>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {COORD_HINT}
        </Typography>
      </Paper>

      {point && (
        <>
          <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
            <Box
              component="iframe"
              key={`${point.lat},${point.lng},${shownZoom}`}
              title={t('Bản đồ tại {coords}', { coords: formatDecimal(point) })}
              src={embedUrl(point, shownZoom)}
              loading="lazy"
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-popups"
              data-testid="map-frame"
              sx={{ display: 'block', width: '100%', height: { xs: 320, sm: 420 }, border: 0 }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2, alignItems: { sm: 'center' } }}>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="body2" id="map-zoom">
                  {tRich('Mức phóng: <b>{zoom}</b>', { b: (c) => <b>{c}</b>, zoom })}
                </Typography>
                <Slider
                  aria-labelledby="map-zoom"
                  min={2}
                  max={18}
                  step={1}
                  marks
                  value={zoom}
                  onChange={(_, v) => setZoom(v as number)}
                  onChangeCommitted={(_, v) => setShownZoom(v as number)}
                />
              </Box>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button
                  component="a"
                  variant="outlined"
                  size="small"
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<OpenInNewIcon />}
                  href={`https://www.openstreetmap.org/?mlat=${f6(point.lat)}&mlon=${f6(point.lng)}#map=${shownZoom}/${f6(point.lat)}/${f6(point.lng)}`}
                >
                  OpenStreetMap
                </Button>
                <Button
                  component="a"
                  variant="outlined"
                  size="small"
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<OpenInNewIcon />}
                  href={`https://www.google.com/maps?q=${f6(point.lat)},${f6(point.lng)}`}
                >
                  Google Maps
                </Button>
              </Stack>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t('Toạ độ này ở các định dạng khác')}
            </Typography>
            <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
              {formats.map((f) => (
                <Stack key={f.label} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.5 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ width: 88, flexShrink: 0, fontWeight: 600 }}>
                    {f.label}
                  </Typography>
                  <Typography
                    sx={{ flexGrow: 1, minWidth: 0, fontFamily: MONO, fontSize: '0.9375rem', overflowWrap: 'anywhere' }}
                  >
                    {f.value}
                  </Typography>
                  <CopyButton text={f.value} />
                </Stack>
              ))}
            </Stack>
          </Paper>
        </>
      )}
    </Stack>
  )
}
