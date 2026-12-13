import type { ReactNode } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import UndoIcon from '@mui/icons-material/Undo'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import LightbulbIcon from '@mui/icons-material/LightbulbOutlined'
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined'
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined'
import TimerIcon from '@mui/icons-material/TimerOutlined'
import { t } from '../../i18n/index.ts'
import { formatClock } from './hooks.ts'

/** Khối "Cách chơi" thu gọn được. */
export function RulesSection({ children }: { children: ReactNode }) {
  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>{t('Cách chơi')}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.25} sx={{ '& ul': { m: 0, pl: 3 }, '& li': { mb: 0.5 } }}>
          {children}
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

/** Đồng hồ hiển thị cạnh bàn chơi. */
export function Clock({ ms }: { ms: number }) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }} aria-label={t('Thời gian')}>
      <TimerIcon fontSize="small" sx={{ color: 'text.secondary' }} />
      <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', minWidth: '3.5em' }}>{formatClock(ms)}</Typography>
    </Stack>
  )
}

interface PuzzleActionsProps {
  canUndo: boolean
  onUndo: () => void
  onRestart: () => void
  onHint: () => void
  onCheck: () => void
  onReveal: () => void
  showErrors: boolean
  onShowErrors: (v: boolean) => void
  done: boolean
}

/** Hàng nút chung của các trò giải đố: hoàn tác, làm lại, gợi ý, kiểm tra, xem đáp án, bật/tắt tô lỗi. */
export function PuzzleActions(p: PuzzleActionsProps) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
      <Button size="small" startIcon={<UndoIcon />} onClick={p.onUndo} disabled={!p.canUndo || p.done}>
        {t('Hoàn tác')}
      </Button>
      <Button size="small" startIcon={<RestartAltIcon />} onClick={p.onRestart}>
        {t('Làm lại')}
      </Button>
      <Button size="small" startIcon={<LightbulbIcon />} onClick={p.onHint} disabled={p.done}>
        {t('Gợi ý')}
      </Button>
      <Button size="small" startIcon={<FactCheckIcon />} onClick={p.onCheck} disabled={p.done}>
        {t('Kiểm tra')}
      </Button>
      <Button size="small" startIcon={<VisibilityIcon />} onClick={p.onReveal} disabled={p.done}>
        {t('Xem đáp án')}
      </Button>
      <Box sx={{ flexGrow: 1 }} />
      <FormControlLabel
        control={<Switch checked={p.showErrors} onChange={(e) => p.onShowErrors(e.target.checked)} />}
        label={t('Tô đỏ lỗi')}
      />
    </Stack>
  )
}

