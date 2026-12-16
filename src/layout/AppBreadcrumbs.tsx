import { Link as RouterLink, useLocation } from 'react-router'
import Breadcrumbs from '@mui/material/Breadcrumbs'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import { t } from '../i18n/index.ts'
import { tools } from '../tools/registry.tsx'
import { CATEGORY_LABELS, categoryAt, categoryPath } from '../tools/types.ts'

/** Tất cả công cụ › Nhóm › Công cụ trên trang công cụ; Tất cả công cụ › Nhóm trên trang riêng của nhóm. */
export default function AppBreadcrumbs() {
  const { pathname } = useLocation()
  const tool = tools.find((x) => x.path === pathname)
  const category = tool?.category ?? categoryAt(pathname)
  if (!category) return null
  return (
    <Breadcrumbs
      aria-label={t('Vị trí trang')}
      separator={<NavigateNextIcon fontSize="small" sx={{ transform: (th) => (th.direction === 'rtl' ? 'scaleX(-1)' : undefined) }} />}
      sx={{ mb: 2, fontSize: '0.875rem' }}
    >
      <Link component={RouterLink} to="/" underline="hover" color="inherit">
        {t('Tất cả công cụ')}
      </Link>
      {tool ? (
        <Link component={RouterLink} to={categoryPath(category)} underline="hover" color="inherit">
          {CATEGORY_LABELS[category]}
        </Link>
      ) : null}
      <Typography component="span" color="text.primary" aria-current="page" sx={{ fontSize: 'inherit' }}>
        {tool ? tool.name : CATEGORY_LABELS[category]}
      </Typography>
    </Breadcrumbs>
  )
}
