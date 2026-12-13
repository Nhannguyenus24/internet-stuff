import { Link as RouterLink, useLocation } from 'react-router'
import Breadcrumbs from '@mui/material/Breadcrumbs'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import { t } from '../i18n/index.ts'
import { tools } from '../tools/registry.tsx'
import { CATEGORY_LABELS, categorySlug } from '../tools/types.ts'

/** Tất cả công cụ › Nhóm › Công cụ — chỉ hiện trên trang công cụ. Nhóm dẫn tới đúng mục đó ở trang chủ. */
export default function AppBreadcrumbs() {
  const { pathname } = useLocation()
  const tool = tools.find((x) => x.path === pathname)
  if (!tool) return null
  return (
    <Breadcrumbs
      aria-label={t('Vị trí trang')}
      separator={<NavigateNextIcon fontSize="small" sx={{ transform: (th) => (th.direction === 'rtl' ? 'scaleX(-1)' : undefined) }} />}
      sx={{ mb: 2, fontSize: '0.875rem' }}
    >
      <Link component={RouterLink} to="/" underline="hover" color="inherit">
        {t('Tất cả công cụ')}
      </Link>
      <Link component={RouterLink} to={{ pathname: '/', hash: categorySlug(tool.category) }} underline="hover" color="inherit">
        {CATEGORY_LABELS[tool.category]}
      </Link>
      <Typography component="span" color="text.primary" aria-current="page" sx={{ fontSize: 'inherit' }}>
        {tool.name}
      </Typography>
    </Breadcrumbs>
  )
}
