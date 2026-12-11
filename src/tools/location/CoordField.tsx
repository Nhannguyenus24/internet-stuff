import { useState } from 'react'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import MyLocationIcon from '@mui/icons-material/MyLocation'
import { formatDecimal, parseLatLng, type LatLng } from './geo.ts'

interface Props {
  label: string
  value: string
  onChange: (text: string) => void
  /** Hiện nút "vị trí của tôi" (chỉ hỏi quyền khi người dùng bấm) */
  locate?: boolean
  testId?: string
}

export const COORD_HINT = 'Ví dụ: 48.8584, 2.2945 · 48°51\'30.2"N 2°17\'40.2"E · 48°51.504\'N 2°17.67\'E'

function geoError(e: GeolocationPositionError): string {
  if (e.code === e.PERMISSION_DENIED) return 'Bạn chưa cho phép truy cập vị trí.'
  if (e.code === e.TIMEOUT) return 'Lấy vị trí quá lâu — hãy thử lại.'
  return 'Không xác định được vị trí trên thiết bị này.'
}

/** Ô nhập một cặp toạ độ "vĩ độ, kinh độ" ở dạng thập phân / DMS / DDM. */
export default function CoordField({ label, value, onChange, locate, testId }: Props) {
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState('')
  const parsed: LatLng | null = parseLatLng(value)
  const invalid = value.trim() !== '' && !parsed

  const useMine = () => {
    if (!navigator.geolocation) {
      setLocError('Trình duyệt không hỗ trợ định vị.')
      return
    }
    setLocating(true)
    setLocError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChange(formatDecimal({ lat: pos.coords.latitude, lng: pos.coords.longitude }))
      },
      (e) => {
        setLocating(false)
        setLocError(geoError(e))
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  return (
    <TextField
      label={label}
      fullWidth
      value={value}
      error={invalid || !!locError}
      helperText={
        locError ||
        (invalid
          ? 'Không đọc được toạ độ — vĩ độ −90…90, kinh độ −180…180.'
          : parsed
            ? `= ${formatDecimal(parsed)}`
            : 'Vĩ độ, kinh độ')
      }
      onChange={(e) => {
        setLocError('')
        onChange(e.target.value)
      }}
      slotProps={{
        htmlInput: { spellCheck: false, 'data-testid': testId, placeholder: '48.8584, 2.2945' },
        input: locate
          ? {
              endAdornment: (
                <InputAdornment position="end">
                  <Tooltip title="Dùng vị trí của tôi">
                    <span>
                      <IconButton edge="end" disabled={locating} onClick={useMine} aria-label={`Dùng vị trí của tôi cho ${label}`}>
                        <MyLocationIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                </InputAdornment>
              ),
            }
          : undefined,
      }}
    />
  )
}
