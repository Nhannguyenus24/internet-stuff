import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import {
  dayDiff,
  formatLocalInput,
  formatOffset,
  formatWall,
  parseLocalInput,
  tzOffsetMinutes,
  wallToInstant,
  zoneParts,
} from './lib.ts'

const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone

function listZones(): string[] {
  const zones = new Set<string>(['UTC', LOCAL_TZ])
  for (const z of Intl.supportedValuesOf('timeZone')) zones.add(z)
  return [...zones].sort((a, b) => a.localeCompare(b))
}

const DEFAULT_TARGETS = ['Asia/Ho_Chi_Minh', 'UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo']

const zoneLabel = (z: string) => z.replace(/_/g, ' ')

export default function TimezonePage() {
  const zones = useMemo(() => listZones(), [])
  const [wall, setWall] = useState(() => formatLocalInput(zoneParts(Date.now(), LOCAL_TZ)))
  const [source, setSource] = useState(LOCAL_TZ)
  const [targets, setTargets] = useState(() => DEFAULT_TARGETS.filter((z) => zones.includes(z)))

  const w = parseLocalInput(wall)
  const resolved = w ? wallToInstant(w, source) : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Đổi múi giờ"
        description="Xem một thời điểm ở múi giờ này là mấy giờ ở các múi giờ khác — tính đúng cả giờ mùa hè (DST)."
      />

      <Section>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              label="Ngày giờ"
              type="datetime-local"
              value={wall}
              onChange={(e) => setWall(e.target.value)}
              sx={{ flex: 1 }}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Autocomplete
              disableClearable
              options={zones}
              value={source}
              onChange={(_, v) => setSource(v)}
              getOptionLabel={zoneLabel}
              sx={{ flex: 1 }}
              renderInput={(params) => <TextField {...params} label="Tại múi giờ" />}
            />
            <Button
              variant="outlined"
              onClick={() => setWall(formatLocalInput(zoneParts(Date.now(), source)))}
              sx={{ height: 56, flexShrink: 0 }}
            >
              Bây giờ
            </Button>
          </Stack>
          <Autocomplete
            multiple
            options={zones}
            value={targets}
            onChange={(_, v) => setTargets(v)}
            getOptionLabel={zoneLabel}
            filterSelectedOptions
            renderInput={(params) => (
              <TextField {...params} label="Đổi sang các múi giờ" placeholder="Gõ để tìm, vd: Tokyo, Paris…" />
            )}
          />
        </Stack>
      </Section>

      {!w && <Alert severity="info">Chọn ngày giờ để bắt đầu.</Alert>}

      {w && resolved && (
        <Stack spacing={1.5}>
          {resolved.kind !== 'ok' && (
            <Alert severity="warning">
              {resolved.kind === 'gap'
                ? `Giờ này không tồn tại ở ${zoneLabel(source)} (đồng hồ nhảy tới khi bắt đầu giờ mùa hè) — đã lấy thời điểm ngay sau khi nhảy.`
                : `Giờ này xảy ra hai lần ở ${zoneLabel(source)} (đồng hồ lùi lại khi hết giờ mùa hè) — đã lấy lần đầu.`}
            </Alert>
          )}
          {[source, ...targets.filter((z) => z !== source)].map((z, i) => {
            const parts = zoneParts(resolved.ms, z)
            const srcParts = zoneParts(resolved.ms, source)
            const delta = dayDiff(
              { y: srcParts.y, m: srcParts.mo, d: srcParts.d },
              { y: parts.y, m: parts.mo, d: parts.d },
            )
            const offset = tzOffsetMinutes(z, resolved.ms)
            const diffMin = offset - tzOffsetMinutes(source, resolved.ms)
            const diffText =
              diffMin === 0
                ? 'cùng giờ'
                : `${diffMin > 0 ? 'nhanh hơn' : 'chậm hơn'} ${String(Math.abs(diffMin) / 60).replace('.', ',')} giờ`
            return (
              <Paper
                key={z}
                variant="outlined"
                data-zone={z}
                sx={{ p: 2, borderColor: i === 0 ? 'primary.main' : 'divider' }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1}
                  sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="div" sx={{ fontWeight: 600 }}>
                      {zoneLabel(z)} {i === 0 && <Chip label="gốc" size="small" color="primary" sx={{ ml: 0.5 }} />}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatOffset(offset)}
                      {i > 0 && ` · ${diffText}`}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {formatWall(parts)}
                    </Typography>
                    {delta !== 0 && (
                      <Chip
                        size="small"
                        variant="outlined"
                        color="secondary"
                        label={delta > 0 ? `+${delta} ngày` : `−${-delta} ngày`}
                      />
                    )}
                  </Stack>
                </Stack>
              </Paper>
            )
          })}
        </Stack>
      )}
    </Stack>
  )
}
