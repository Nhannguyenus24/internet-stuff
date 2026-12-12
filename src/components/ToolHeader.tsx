import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import LockIcon from '@mui/icons-material/LockOutlined'
import PublicIcon from '@mui/icons-material/Public'
import { t } from '../i18n/index.ts'

interface Props {
  title: string
  description?: ReactNode
  /**
   * 'local' (mặc định): hiện dòng "xử lý trên máy bạn".
   * 'online': công cụ gửi dữ liệu ra dịch vụ bên ngoài — truyền `note` nói rõ gửi gì, cho ai.
   * false: không hiện.
   */
  privacy?: 'local' | 'online' | false
  note?: ReactNode
}

/** Tiêu đề + mô tả chuẩn ở đầu mỗi trang công cụ. */
export default function ToolHeader({ title, description, privacy = 'local', note }: Props) {
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      {description && <Typography color="text.secondary">{description}</Typography>}
      {privacy && (
        <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', color: 'text.secondary' }}>
          {privacy === 'local' ? <LockIcon sx={{ fontSize: 16 }} /> : <PublicIcon sx={{ fontSize: 16 }} />}
          <Typography variant="caption">
            {note ?? t('Xử lý ngay trên máy bạn — dữ liệu không được tải lên đâu cả.')}
          </Typography>
        </Stack>
      )}
    </Box>
  )
}
