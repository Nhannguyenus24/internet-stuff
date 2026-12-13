import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import CardActionArea from '@mui/material/CardActionArea'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined'
import { sellingPoints } from '../lib/seo.ts'
import { CATEGORIES, CATEGORY_LABELS, categorySlug } from '../tools/types.ts'
import { recentToolIds } from '../lib/recent.ts'
import { searchTools, tools, type ToolDef } from '../tools/registry.tsx'

const GRID = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
} as const
import { t } from '../i18n/index.ts'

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

export default function Home() {
  const [query, setQuery] = useState('')
  // Đến từ breadcrumb (/#hinh-anh): cuộn tới đúng nhóm
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [hash])
  const found = searchTools(query)
  const recent = query.trim() ? [] : recentToolIds().flatMap((id) => tools.filter((x) => x.id === id))
  const groups = CATEGORIES.map((category) => ({
    category,
    items: found.filter((t) => t.category === category),
  })).filter((g) => g.items.length > 0)

  return (
    <Stack spacing={4}>
      <Box>
        <Typography variant="h4" component="h1" gutterBottom>
          {t('Bộ công cụ làm mọi thứ')}
        </Typography>
        <Typography color="text.secondary">
          {t('{count} công cụ, phần lớn chạy hoàn toàn trên trình duyệt của bạn — file không rời khỏi máy.', { count: tools.length })}
        </Typography>
        <Stack component="ul" direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', listStyle: 'none', p: 0, m: 0, mt: 2 }}>
          {sellingPoints().map((label) => (
            <li key={label}>
              <Chip
                icon={<CheckCircleOutlineIcon />}
                label={label}
                variant="outlined"
                color="success"
                sx={{ fontWeight: 500, height: 'auto', minHeight: '2rem', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.5 } }}
              />
            </li>
          ))}
        </Stack>
      </Box>
      <TextField
        fullWidth
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('Tìm công cụ… (vd: nén pdf, json, qr, base64)')}
        slotProps={{
          htmlInput: { 'aria-label': t('Tìm công cụ') },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
      />
      {groups.length === 0 && (
        <Typography color="text.secondary">{t('Không có công cụ nào khớp với “{query}”.', { query })}</Typography>
      )}
      {recent.length > 0 && (
        <Box component="section">
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            {t('Dùng gần đây')}
          </Typography>
          <Box sx={GRID}>
            {recent.map((x) => <ToolCard key={x.id} tool={x} />)}
          </Box>
        </Box>
      )}
      {groups.map(({ category, items }) => (
        <Box key={category} component="section" id={categorySlug(category)} sx={{ scrollMarginTop: 80 }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            {CATEGORY_LABELS[category]}
          </Typography>
          <Box sx={GRID}>
            {items.map((t) => <ToolCard key={t.id} tool={t} />)}
          </Box>
        </Box>
      ))}
    </Stack>
  )
}
