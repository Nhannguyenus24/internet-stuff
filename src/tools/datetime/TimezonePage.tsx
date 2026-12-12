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
import { t } from '../../i18n/index.ts'
import {
  dayDiff,
  formatLocalInput,
  formatOffset,
  formatWall,
  parseLocalInput,
  tzOffsetMinutes,
  unitText,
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
        title={t('Đổi múi giờ')}
        description={t('Xem một thời điểm ở múi giờ này là mấy giờ ở các múi giờ khác — tính đúng cả giờ mùa hè (DST).')}
      />

      <Section>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              label={t('Ngày giờ')}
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
              renderInput={(params) => <TextField {...params} label={t('Tại múi giờ')} />}
            />
            <Button
              variant="outlined"
              onClick={() => setWall(formatLocalInput(zoneParts(Date.now(), source)))}
            >
              {t('Bây giờ')}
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
              <TextField {...params} label={t('Đổi sang các múi giờ')} placeholder={t('Gõ để tìm, vd: Tokyo, Paris…')} />
            )}
          />
        </Stack>
      </Section>

      {!w && <Alert severity="info">{t('Chọn ngày giờ để bắt đầu.')}</Alert>}

      {w && resolved && (
        <Stack spacing={1.5}>
          {resolved.kind !== 'ok' && (
            <Alert severity="warning">
              {resolved.kind === 'gap'
                ? t('Giờ này không tồn tại ở {zone} (đồng hồ nhảy tới khi bắt đầu giờ mùa hè) — đã lấy thời điểm ngay sau khi nhảy.', { zone: zoneLabel(source) })
                : t('Giờ này xảy ra hai lần ở {zone} (đồng hồ lùi lại khi hết giờ mùa hè) — đã lấy lần đầu.', { zone: zoneLabel(source) })}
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
                ? t('cùng giờ')
                : diffMin > 0
                  ? t('nhanh hơn {duration}', { duration: unitText(Math.abs(diffMin) / 60, 'hour') })
                  : t('chậm hơn {duration}', { duration: unitText(Math.abs(diffMin) / 60, 'hour') })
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
                      {zoneLabel(z)} {i === 0 && <Chip label={t('gốc')} size="small" color="primary" sx={{ ml: 0.5 }} />}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatOffset(offset)}
                      {i > 0 && ` · ${diffText}`}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {formatWall(parts)}
                    </Typography>
                    {delta !== 0 && (
                      <Chip
                        size="small"
                        variant="outlined"
                        color="secondary"
                        label={delta > 0 ? `+${unitText(delta, 'day')}` : `−${unitText(-delta, 'day')}`}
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
