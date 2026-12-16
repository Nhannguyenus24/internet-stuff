import { Link as RouterLink } from 'react-router'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ToolDef } from '../tools/registry.tsx'

const GRID = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
} as const

function ToolCard({ tool }: { tool: ToolDef }) {
  return (
    <Card variant="outlined">
      <CardActionArea component={RouterLink} to={tool.path} sx={{ height: '100%' }}>
        <Stack direction="row" spacing={1.5} sx={{ p: 2, height: '100%', alignItems: 'flex-start' }}>
          <Box sx={GRID}>
            {tool.icon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{tool.name}</Typography>
            <Typography variant="body2" color="text.secondary">{tool.description}</Typography>
          </Box>
        </Stack>
      </CardActionArea>
    </Card>
  )
}

/** Lưới thẻ công cụ — dùng ở trang chủ và trang riêng của nhóm. */
export default function ToolGrid({ tools }: { tools: ToolDef[] }) {
  return (
    <Box sx={GRID}>
      {tools.map((x) => <ToolCard key={x.id} tool={x} />)}
    </Box>
  )
}
