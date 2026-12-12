import type { ReactNode } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { PANEL_PADDING } from '../theme.ts'

interface Props {
  title?: ReactNode
  /** Nút / ô chọn nằm bên phải tiêu đề; tự xuống dòng khi hẹp */
  action?: ReactNode
  children: ReactNode
}

/** Khối có viền + tiêu đề — đơn vị bố cục chuẩn của mọi trang công cụ. */
export default function Section({ title, action, children }: Props) {
  return (
    <Paper variant="outlined" sx={{ p: PANEL_PADDING, minWidth: 0 }}>
      {(title || action) && (
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', mb: 2, columnGap: 2, rowGap: 1 }}
        >
          <Typography variant="h6" component="h2" sx={{ minWidth: 0 }}>
            {title}
          </Typography>
          {action}
        </Stack>
      )}
      {children}
    </Paper>
  )
}
