import { Link as RouterLink } from 'react-router'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { t } from '../i18n/index.ts'

/** Địa chỉ không có công cụ nào. Máy chủ trả mã 404 kèm dist/404.html (xem scripts/prerender.mjs). */
export default function NotFound() {
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h4" component="h1">
        {t('Không tìm thấy trang')}
      </Typography>
      <Typography color="text.secondary">{t('Địa chỉ này không tồn tại hoặc đã được đổi.')}</Typography>
      <Button component={RouterLink} to="/" variant="contained">
        {t('Tất cả công cụ')}
      </Button>
    </Stack>
  )
}
