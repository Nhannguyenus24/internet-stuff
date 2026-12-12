import Box from '@mui/material/Box'
import Slider from '@mui/material/Slider'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import type { OutputFormat } from '../image-convert/convert.ts'
import { t, tRich } from '../../i18n/index.ts'

interface FormatQualityProps {
  formats: OutputFormat[]
  formatId: string
  onFormat: (id: string) => void
  quality: number
  onQuality: (q: number) => void
  disabled?: boolean
  label?: string
}

/** Chọn định dạng xuất + chất lượng (ẩn với định dạng không mất dữ liệu). */
export function FormatQuality({
  formats,
  formatId,
  onFormat,
  quality,
  onQuality,
  disabled,
  label = t('Định dạng xuất'),
}: FormatQualityProps) {
  const format = formats.find((f) => f.id === formatId) ?? formats[0]
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        color="primary"
        value={format?.id ?? null}
        disabled={disabled}
        onChange={(_, id: string | null) => id && onFormat(id)}
        aria-label={label}
      >
        {formats.map((f) => (
          <ToggleButton key={f.id} value={f.id}>
            {f.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {format?.lossy && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" id={`quality-${label}`}>
            {tRich('Chất lượng: <b>{quality}%</b>', { b: (c) => <b>{c}</b>, quality })}
          </Typography>
          <Slider
            aria-labelledby={`quality-${label}`}
            value={quality}
            min={10}
            max={100}
            disabled={disabled}
            onChange={(_, v) => onQuality(v as number)}
          />
        </Box>
      )}
    </Box>
  )
}
