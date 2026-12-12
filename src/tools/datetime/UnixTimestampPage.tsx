import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { ResultRow, Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import {
  formatLocalInput,
  formatOffset,
  parseLocalInput,
  parseTimestamp,
  relativeText,
  TS_UNIT_LABEL,
  tzOffsetMinutes,
  wallToInstant,
  zoneParts,
  type TsUnit,
} from './lib.ts'

const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone

const fmtLocal = new Intl.DateTimeFormat(locale(), { dateStyle: 'full', timeStyle: 'medium' })
const fmtUTC = new Intl.DateTimeFormat(locale(), { dateStyle: 'full', timeStyle: 'medium', timeZone: 'UTC' })

export default function UnixTimestampPage() {
  const [now, setNow] = useState(() => Date.now())
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)))
  const [unit, setUnit] = useState<TsUnit | 'auto'>('auto')
  const [wall, setWall] = useState(() => formatLocalInput(zoneParts(Date.now(), LOCAL_TZ), true))
  const [zone, setZone] = useState<'local' | 'utc'>('local')

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const parsed = parseTimestamp(input, unit === 'auto' ? undefined : unit)
  const nowSec = String(Math.floor(now / 1000))

  const w = parseLocalInput(wall)
  const tz = zone === 'utc' ? 'UTC' : LOCAL_TZ
  const resolved = w ? wallToInstant(w, tz) : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi Unix timestamp')}
        description={t('Chuyển qua lại giữa Unix timestamp (giây, mili giây, micro giây, nano giây) và ngày giờ đọc được.')}
      />

      <Section title={t('Bây giờ')}>
        <ResultRow label={t('Giây')} value={nowSec} />
        <ResultRow label={t('Mili giây')} value={String(Math.floor(now / 1000) * 1000)} />
        <ResultRow label={t('Giờ máy bạn')} value={`${fmtLocal.format(now)} (${LOCAL_TZ})`} mono={false} />
      </Section>

      <Section title={t('Timestamp → ngày giờ')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'flex-start' } }}>
            <TextField
              label={t('Timestamp')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              error={input.trim() !== '' && !parsed}
              helperText={input.trim() !== '' && !parsed ? t('Không phải timestamp hợp lệ') : undefined}
              sx={{ flexGrow: 1 }}
              slotProps={{ htmlInput: { inputMode: 'numeric', spellCheck: false } }}
            />
            <Button variant="outlined" onClick={() => setInput(nowSec)}>
              {t('Lấy hiện tại')}
            </Button>
          </Stack>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={unit}
            onChange={(_, v: TsUnit | 'auto' | null) => v && setUnit(v)}
            aria-label={t('Đơn vị của timestamp')}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="auto">{t('Tự nhận diện')}</ToggleButton>
            <ToggleButton value="s">{t('Giây')}</ToggleButton>
            <ToggleButton value="ms">{t('Mili giây')}</ToggleButton>
            <ToggleButton value="µs">{t('Micro giây')}</ToggleButton>
            <ToggleButton value="ns">{t('Nano giây')}</ToggleButton>
          </ToggleButtonGroup>
          {parsed && (
            <div>
              <ResultRow label={t('Đơn vị')} value={unit === 'auto' ? t('{unit} (tự nhận diện)', { unit: TS_UNIT_LABEL[parsed.unit] }) : TS_UNIT_LABEL[parsed.unit]} mono={false} copy="" />
              <ResultRow
                label={t('Giờ máy bạn')}
                value={`${fmtLocal.format(parsed.ms)} (${formatOffset(tzOffsetMinutes(LOCAL_TZ, parsed.ms))})`}
                mono={false}
              />
              <ResultRow label="UTC" value={fmtUTC.format(parsed.ms)} mono={false} />
              <ResultRow label="ISO 8601" value={new Date(parsed.ms).toISOString()} />
              <ResultRow label={t('Tương đối')} value={relativeText(parsed.ms, now)} mono={false} />
            </div>
          )}
        </Stack>
      </Section>

      <Section title={t('Ngày giờ → timestamp')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
            <TextField
              label={t('Ngày giờ')}
              type="datetime-local"
              value={wall}
              onChange={(e) => setWall(e.target.value)}
              sx={{ flexGrow: 1 }}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 1 } }}
            />
            <ToggleButtonGroup
              exclusive
              color="primary"
              value={zone}
              onChange={(_, v: 'local' | 'utc' | null) => v && setZone(v)}
              aria-label={t('Múi giờ của ngày giờ nhập')}
            >
              <ToggleButton value="local">{t('Giờ máy bạn')}</ToggleButton>
              <ToggleButton value="utc">UTC</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          {resolved ? (
            <div>
              <ResultRow label={t('Giây')} value={String(Math.floor(resolved.ms / 1000))} />
              <ResultRow label={t('Mili giây')} value={String(resolved.ms)} />
              <ResultRow label="ISO 8601" value={new Date(resolved.ms).toISOString()} />
              {resolved.kind !== 'ok' && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  {resolved.kind === 'gap'
                    ? t('Giờ này không tồn tại ở múi giờ của bạn (đồng hồ nhảy tới khi đổi giờ) — đã lấy thời điểm ngay sau khi nhảy.')
                    : t('Giờ này xảy ra hai lần ở múi giờ của bạn (đồng hồ lùi lại khi đổi giờ) — đã lấy lần đầu.')}
                </Alert>
              )}
            </div>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('Chọn ngày giờ để xem timestamp.')}
            </Typography>
          )}
        </Stack>
      </Section>
    </Stack>
  )
}
