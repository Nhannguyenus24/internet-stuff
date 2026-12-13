import Box from '@mui/material/Box'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

/** Thanh trượt có nhãn phía trên (nhãn thường kèm giá trị hiện tại). */
export function LabeledSlider({
  id,
  label,
  value,
  onChange,
  onCommit,
  ...rest
}: {
  id: string
  label: string
  value: number
  onChange: (v: number) => void
  /** Gọi khi thả tay (dùng cho thao tác nặng) */
  onCommit?: (v: number) => void
  min: number
  max: number
  step?: number
  disabled?: boolean
}) {
  return (
    <Box>
      <Typography variant="body2" id={id}>
        {label}
      </Typography>
      <Slider
        aria-labelledby={id}
        value={value}
        onChange={(_, v) => onChange(v as number)}
        onChangeCommitted={onCommit ? (_, v) => onCommit(v as number) : undefined}
        {...rest}
      />
    </Box>
  )
}

/** Ô màu hệ thống + nhãn bên cạnh. */
export function ColorSwatch({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: string
  onChange: (hex: string) => void
  disabled?: boolean
}) {
  return (
    <Stack component="label" direction="row" spacing={1} sx={{ alignItems: 'center', cursor: disabled ? 'default' : 'pointer' }}>
      <Box
        component="input"
        type="color"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        sx={{ width: 40, height: 32, p: 0, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'transparent', cursor: 'inherit' }}
      />
      <Typography variant="body2">{label}</Typography>
    </Stack>
  )
}
