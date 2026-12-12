import type { ReactNode } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { CONTROL } from '../theme.ts'

interface Props {
  label: ReactNode
  /** Các nút thao tác bên phải nhãn */
  children?: ReactNode
}

/**
 * Hàng "nhãn + các nút" phía trên một ô nhập / ô kết quả. Luôn cao ít nhất bằng một nút nhỏ, nên hai ô
 * đặt cạnh nhau bắt đầu ở cùng một độ cao dù ô có nút hay không; khi hẹp, cụm nút xuống dòng nguyên cụm.
 */
export default function FieldHeader({ label, children }: Props) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 1, mb: 0.5, minHeight: CONTROL.sm }}
    >
      <Typography variant="body2" component="div" color="text.secondary" sx={{ fontWeight: 600, flexGrow: 1, minWidth: 0 }}>
        {label}
      </Typography>
      {children && (
        <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 0.5, ml: 'auto' }}>
          {children}
        </Stack>
      )}
    </Stack>
  )
}
