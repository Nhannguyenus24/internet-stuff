import { useEffect, useState } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import InputAdornment from '@mui/material/InputAdornment'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined'
import { sellingPoints } from '../lib/seo.ts'
import { CATEGORIES, CATEGORY_LABELS, categoryPath, categorySlug } from '../tools/types.ts'
import { recentToolIds } from '../lib/recent.ts'
import { searchTools, tools } from '../tools/registry.tsx'
import ToolGrid from '../components/ToolGrid.tsx'

import { t } from '../i18n/index.ts'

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
          <ToolGrid tools={recent} />
        </Box>
      )}
      {groups.map(({ category, items }) => (
        <Box key={category} component="section" id={categorySlug(category)} sx={{ scrollMarginTop: 80 }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            <Link component={RouterLink} to={categoryPath(category)} color="inherit" underline="hover">
              {CATEGORY_LABELS[category]}
            </Link>
          </Typography>
          <ToolGrid tools={items} />
        </Box>
      ))}
    </Stack>
  )
}
