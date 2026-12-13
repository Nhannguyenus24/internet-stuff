import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { t } from '../../i18n/index.ts'
import { JobStatus } from '../media/parts.tsx'
import type { MultiState } from './useMulti.ts'

/** Như JobStatus của nhóm media, thêm bước "chuẩn bị" (vd vẽ phụ đề) trước khi ffmpeg chạy. */
export function MultiStatus({ state, onCancel, prepareLabel }: { state: MultiState; onCancel: () => void; prepareLabel?: string }) {
  if (state.status === 'running' && state.stage === 'prepare') {
    const percent = Math.round(state.progress * 100)
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ mb: 1, fontVariantNumeric: 'tabular-nums' }}>
              {prepareLabel ? `${prepareLabel} ${percent}%` : t('Đang chuẩn bị…')}
            </Typography>
            <LinearProgress variant="determinate" value={percent} sx={{ borderRadius: 1 }} />
          </Box>
          <Button variant="outlined" color="inherit" onClick={onCancel} sx={{ flexShrink: 0 }}>
            {t('Huỷ')}
          </Button>
        </Stack>
      </Paper>
    )
  }
  if (state.status === 'running') {
    return <JobStatus state={{ status: 'running', stage: state.stage === 'engine' ? 'engine' : 'work', progress: state.progress }} onCancel={onCancel} />
  }
  if (state.status === 'error') return <JobStatus state={state} onCancel={onCancel} />
  return null
}
