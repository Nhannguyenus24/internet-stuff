import { lazy } from 'react'
import CompressIcon from '@mui/icons-material/Compress'
import HdIcon from '@mui/icons-material/Hd'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'video-compress',
    path: '/media/compress',
    name: t('Nén video'),
    description: t('Giảm dung lượng video theo mức chất lượng hoặc theo số MB mong muốn, xuất MP4.'),
    category: 'Âm thanh & Video',
    icon: <CompressIcon />,
    keywords: [
      'video compressor', 'compress video', 'reduce video size', 'shrink mp4', 'mp4 compressor',
      'nen video', 'giam dung luong video', 'giam kich thuoc video', 'nén video', 'giảm dung lượng video',
    ],
    component: lazy(() => import('./CompressVideoPage.tsx')),
  },
  {
    id: 'image-upscale',
    path: '/image/upscale',
    name: t('Phóng to ảnh bằng AI'),
    description: t('Tăng độ phân giải ảnh 2× hoặc 4× bằng AI, nét hơn kéo giãn thông thường.'),
    category: 'Hình ảnh',
    icon: <HdIcon />,
    keywords: [
      'image upscaler', 'upscale image', 'ai upscale', 'super resolution', 'enhance image', 'increase resolution', 'esrgan',
      'phong to anh', 'lam net anh', 'tang do phan giai', 'phóng to ảnh', 'làm nét ảnh', 'tăng độ phân giải',
    ],
    component: lazy(() => import('./UpscalePage.tsx')),
  },
]
