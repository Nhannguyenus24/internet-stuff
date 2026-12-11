import { lazy } from 'react'
import BrandingWatermarkIcon from '@mui/icons-material/BrandingWatermark'
import CallSplitIcon from '@mui/icons-material/CallSplit'
import FilterNoneIcon from '@mui/icons-material/FilterNone'
import MergeIcon from '@mui/icons-material/Merge'
import RotateRightIcon from '@mui/icons-material/RotateRight'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'pdf-merge',
    path: '/pdf/merge',
    name: 'Gộp PDF',
    description: 'Ghép nhiều file PDF thành một, tự sắp thứ tự.',
    category: 'PDF',
    icon: <MergeIcon />,
    keywords: ['merge', 'combine', 'join', 'gop pdf', 'ghep pdf', 'noi pdf'],
    component: lazy(() => import('./MergePdfPage.tsx')),
  },
  {
    id: 'pdf-split',
    path: '/pdf/split',
    name: 'Tách PDF',
    description: 'Cắt PDF thành nhiều file theo khoảng trang.',
    category: 'PDF',
    icon: <CallSplitIcon />,
    keywords: ['split', 'tach pdf', 'cat pdf', 'chia pdf'],
    component: lazy(() => import('./SplitPdfPage.tsx')),
  },
  {
    id: 'pdf-rotate',
    path: '/pdf/rotate',
    name: 'Xoay PDF',
    description: 'Xoay tất cả hoặc từng trang 90°, 180°, 270°.',
    category: 'PDF',
    icon: <RotateRightIcon />,
    keywords: ['rotate', 'xoay pdf', 'xoay trang', 'lat trang'],
    component: lazy(() => import('./RotatePdfPage.tsx')),
  },
  {
    id: 'pdf-extract',
    path: '/pdf/extract',
    name: 'Trích trang PDF',
    description: 'Lấy riêng những trang cần thành một PDF mới.',
    category: 'PDF',
    icon: <FilterNoneIcon />,
    keywords: ['extract pages', 'trich trang', 'lay trang', 'xoa trang', 'delete pages'],
    component: lazy(() => import('./ExtractPdfPage.tsx')),
  },
  {
    id: 'pdf-watermark',
    path: '/pdf/watermark',
    name: 'Chèn watermark PDF',
    description: 'Đóng dấu chữ hoặc logo lên các trang PDF.',
    category: 'PDF',
    icon: <BrandingWatermarkIcon />,
    keywords: ['watermark', 'dong dau', 'chen chu', 'chen logo', 'stamp'],
    component: lazy(() => import('./WatermarkPdfPage.tsx')),
  },
]
