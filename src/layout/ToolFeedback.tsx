import { useLocation } from 'react-router'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ThumbUpIcon from '@mui/icons-material/ThumbUpOutlined'
import ThumbDownIcon from '@mui/icons-material/ThumbDownOutlined'
import { t } from '../i18n/index.ts'
import { tools } from '../tools/registry.tsx'

/** "Công cụ này có hữu ích không? 👍 👎" ở cuối mỗi trang công cụ — bấm thì mở hộp thoại góp ý. */
export default function ToolFeedback({ onRate }: { onRate: (rating: 1 | -1) => void }) {
  const { pathname } = useLocation()
  if (!tools.some((x) => x.path === pathname)) return null
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ mt: 6, pt: 2, borderTop: 1, borderColor: 'divider', alignItems: 'center', flexWrap: 'wrap', color: 'text.secondary' }}
    >
      <Typography variant="body2" sx={{ mr: 0.5 }}>
        {t('Công cụ này có hữu ích không?')}
      </Typography>
      <Button size="small" color="inherit" startIcon={<ThumbUpIcon />} onClick={() => onRate(1)}>
        {t('Hữu ích')}
      </Button>
      <Button size="small" color="inherit" startIcon={<ThumbDownIcon />} onClick={() => onRate(-1)}>
        {t('Chưa hữu ích')}
      </Button>
    </Stack>
  )
}
