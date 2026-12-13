import type { ReactNode } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { t } from '../../i18n/index.ts'

/** Khối "Luật chơi" thu gọn được. */
export function RulesBox({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>{title ?? t('Luật chơi & cách chơi')}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Box sx={{ '& p': { mt: 0, mb: 1.25 }, '& ul': { mt: 0, mb: 1.25, pl: 3 }, '& li': { mb: 0.5 } }}>{children}</Box>
      </AccordionDetails>
    </Accordion>
  )
}

const shake = keyframes`
  0% { transform: rotate(0) translateY(0) scale(1); }
  20% { transform: rotate(-20deg) translateY(-8px) scale(1.08); }
  45% { transform: rotate(14deg) translateY(0) scale(1.04); }
  70% { transform: rotate(-6deg) translateY(-3px) scale(1); }
  100% { transform: rotate(0) translateY(0) scale(1); }
`

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

interface DieProps {
  value: number
  /** Đổi giá trị này để chạy lại hiệu ứng lắc */
  rollKey?: number | string
  size?: number
  /** Mặt đã dùng: làm mờ */
  used?: boolean
  face?: string
  pip?: string
}

/** Xúc xắc 6 mặt vẽ bằng CSS, có hiệu ứng lắc khi `rollKey` đổi. */
export function Die({ value, rollKey, size = 48, used, face = '#fbfaf6', pip = '#1d232b' }: DieProps) {
  return (
    <Box
      key={rollKey}
      role="img"
      aria-label={String(value)}
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: `${Math.round(size * 0.18)}px`,
        border: '2px solid rgba(0,0,0,0.55)',
        bgcolor: face,
        boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        p: `${Math.round(size * 0.12)}px`,
        opacity: used ? 0.35 : 1,
        transition: 'opacity 200ms',
        animation: rollKey !== undefined ? `${shake} 450ms ease-out` : 'none',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <Box
          key={i}
          sx={{ borderRadius: '50%', bgcolor: PIPS[value]?.includes(i) ? pip : 'transparent', m: `${Math.max(1, Math.round(size * 0.04))}px` }}
        />
      ))}
    </Box>
  )
}
