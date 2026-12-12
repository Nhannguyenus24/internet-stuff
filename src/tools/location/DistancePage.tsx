import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import CoordField, { COORD_HINT } from './CoordField.tsx'
import { compass, formatDecimal, formatDMS, haversine, initialBearing, midpoint, parseLatLng, vincenty } from './geo.ts'

const nf = (n: number, digits: number) =>
  n.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits })

function units(m: number) {
  return [
    { unit: 'km', text: nf(m / 1000, 3) },
    { unit: 'm', text: nf(m, 1) },
    { unit: 'dặm (mi)', text: nf(m / 1609.344, 3) },
    { unit: 'hải lý (nmi)', text: nf(m / 1852, 3) },
  ]
}

function DistanceCard({ title, sub, meters, testId }: { title: string; sub: string; meters: number; testId: string }) {
  const u = units(meters)
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="subtitle2">{title}</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        {sub}
      </Typography>
      <Typography data-testid={testId} sx={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>
        {u[0].text}
        <Typography component="span" sx={{ fontSize: '1.125rem', color: 'text.secondary' }}>
          {' '}km
        </Typography>
      </Typography>
      <Stack sx={{ mt: 1 }}>
        {u.slice(1).map((x) => (
          <Stack key={x.unit} direction="row" sx={{ justifyContent: 'space-between', py: 0.25 }}>
            <Typography variant="body2" color="text.secondary">
              {x.unit}
            </Typography>
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {x.text}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  )
}

export default function DistancePage() {
  const [a, setA] = useState('48.8584, 2.2945')
  const [b, setB] = useState('51.5007, -0.1246')

  const pa = parseLatLng(a)
  const pb = parseLatLng(b)
  const both = pa && pb ? { pa, pb } : null
  const great = both && haversine(both.pa, both.pb)
  const ellip = both && vincenty(both.pa, both.pb)
  const same = both && both.pa.lat === both.pb.lat && both.pa.lng === both.pb.lng
  const bearing = both && !same ? (ellip?.initialBearing ?? initialBearing(both.pa, both.pb)) : null
  const mid = both && midpoint(both.pa, both.pb)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tính khoảng cách"
        description="Khoảng cách đường chim bay giữa hai toạ độ, kèm góc phương vị và trung điểm."
        note="Tính ngay trên máy bạn. Nút “vị trí của tôi” chỉ hỏi quyền định vị khi bạn bấm, và vị trí không được gửi đi đâu."
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) auto minmax(0, 1fr)' }, alignItems: 'start' }}>
          <CoordField label="Điểm A" value={a} onChange={setA} locate testId="point-a" />
          <Tooltip title="Đổi chỗ A và B">
            <IconButton
              aria-label="Đổi chỗ điểm A và điểm B"
              sx={{ justifySelf: 'center', mt: { md: 1 }, transform: { md: 'rotate(90deg)' } }}
              onClick={() => {
                setA(b)
                setB(a)
              }}
            >
              <SwapVertIcon />
            </IconButton>
          </Tooltip>
          <CoordField label="Điểm B" value={b} onChange={setB} locate testId="point-b" />
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          {COORD_HINT}
        </Typography>
      </Paper>

      {both && great !== null && (
        <>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            {ellip ? (
              <DistanceCard
                title="Trên ellipsoid WGS-84 (Vincenty)"
                sub="Chính xác tới milimét — nên dùng số này"
                meters={ellip.distance}
                testId="dist-vincenty"
              />
            ) : (
              <Alert severity="info">
                Hai điểm gần như đối xứng nhau qua tâm Trái Đất nên công thức Vincenty không hội tụ — hãy dùng kết quả mặt cầu bên cạnh.
              </Alert>
            )}
            <DistanceCard
              title="Trên mặt cầu (haversine)"
              sub="Coi Trái Đất là hình cầu bán kính 6 371,009 km — sai lệch tới ~0,5%"
              meters={great}
              testId="dist-haversine"
            />
          </Box>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
              <Box>
                <Typography variant="subtitle2">Góc phương vị ban đầu (A → B)</Typography>
                {bearing === null ? (
                  <Typography color="text.secondary">Hai điểm trùng nhau.</Typography>
                ) : (
                  <Typography data-testid="bearing" sx={{ fontSize: '1.5rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {nf(bearing, 2)}°{' '}
                    <Typography component="span" color="text.secondary">
                      hướng {compass(bearing)}
                    </Typography>
                  </Typography>
                )}
                <Typography variant="caption" color="text.secondary">
                  0° = Bắc, 90° = Đông. B: Bắc, Đ: Đông, N: Nam, T: Tây.
                </Typography>
              </Box>
              {mid && (
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2">Trung điểm (trên đường tròn lớn)</Typography>
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Typography data-testid="midpoint" sx={{ fontSize: '1.125rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                      {formatDecimal(mid)}
                    </Typography>
                    <CopyButton text={formatDecimal(mid)} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {formatDMS(mid, 1)}
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>
        </>
      )}
    </Stack>
  )
}
