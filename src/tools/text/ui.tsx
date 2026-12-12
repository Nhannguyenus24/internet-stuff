import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import { MONO } from '../../theme.ts'

export { default as Section } from '../../components/Section.tsx'

export interface StatItem {
  label: string
  value: ReactNode
  hint?: ReactNode
  /** Tô đậm bằng màu chính */
  primary?: boolean
}

/** Lưới các ô "nhãn + con số". */
export function StatGrid({ items, min = 150 }: { items: StatItem[]; min?: number }) {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))` }}>
      {items.map((it) => (
        <Paper
          key={it.label}
          variant="outlined"
          sx={{ p: 1.5, minWidth: 0, borderColor: it.primary ? 'primary.main' : 'divider' }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {it.label}
          </Typography>
          <Typography
            sx={{
              fontSize: '1.25rem',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              overflowWrap: 'anywhere',
              color: it.primary ? 'primary.main' : 'text.primary',
            }}
          >
            {it.value}
          </Typography>
          {it.hint && (
            <Typography variant="caption" color="text.secondary">
              {it.hint}
            </Typography>
          )}
        </Paper>
      ))}
    </Box>
  )
}

/** Một dòng kết quả "nhãn: giá trị" kèm nút chép. */
export function ResultRow({ label, value, copy, mono = true }: { label: string; value: ReactNode; copy?: string; mono?: boolean }) {
  const text = copy ?? (typeof value === 'string' ? value : '')
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ width: { xs: '6.5rem', sm: '10rem' }, flexShrink: 0, overflowWrap: 'anywhere' }}>
        {label}
      </Typography>
      <Typography
        sx={{
          flexGrow: 1,
          minWidth: 0,
          overflowWrap: 'anywhere',
          fontVariantNumeric: 'tabular-nums',
          ...(mono ? { fontFamily: MONO, fontSize: '0.9375rem' } : null),
        }}
      >
        {value}
      </Typography>
      {text && <CopyButton text={text} />}
    </Stack>
  )
}
