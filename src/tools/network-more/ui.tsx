import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import InfoIcon from '@mui/icons-material/Info'
import WarningIcon from '@mui/icons-material/Warning'
import type { Level } from './lib/level.ts'

export function LevelIcon({ level, fontSize = 'small' }: { level: Level; fontSize?: 'small' | 'medium' }) {
  if (level === 'pass') return <CheckCircleIcon color="success" fontSize={fontSize} />
  if (level === 'warn') return <WarningIcon color="warning" fontSize={fontSize} />
  if (level === 'fail') return <ErrorIcon color="error" fontSize={fontSize} />
  return <InfoIcon color="info" fontSize={fontSize} />
}

/** Một dòng kết quả kiểm tra: biểu tượng + tiêu đề + chi tiết. */
export function CheckLine({ level, title, children }: { level: Level; title: ReactNode; children?: ReactNode }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
      <Box sx={{ pt: '2px', display: 'flex' }}>
        <LevelIcon level={level} />
      </Box>
      <Box sx={{ minWidth: 0, flexGrow: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        {children && (
          <Typography component="div" variant="body2" color="text.secondary">
            {children}
          </Typography>
        )}
      </Box>
    </Stack>
  )
}
