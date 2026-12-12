import { lazy } from 'react'
import DrawIcon from '@mui/icons-material/Draw'
import EditNoteIcon from '@mui/icons-material/EditNote'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'pdf-edit',
    path: '/pdf/edit',
    name: t('Chỉnh sửa PDF'),
    description: t('Thêm chữ, ảnh, dấu tích, che trắng và điền form PDF.'),
    category: 'PDF',
    icon: <EditNoteIcon />,
    keywords: [
      'edit pdf', 'pdf editor', 'fill pdf form', 'add text to pdf', 'whiteout pdf', 'annotate pdf',
      'sua pdf', 'chinh sua pdf', 'dien form pdf', 'them chu vao pdf', 'viet len pdf',
      'sửa pdf', 'điền form pdf', 'thêm chữ vào pdf',
    ],
    component: lazy(() => import('./EditPdfPage.tsx')),
  },
  {
    id: 'pdf-sign',
    path: '/pdf/sign',
    name: t('Ký tên vào PDF'),
    description: t('Vẽ, gõ hoặc tải ảnh chữ ký rồi đặt lên trang, kèm ngày ký.'),
    category: 'PDF',
    icon: <DrawIcon />,
    keywords: [
      'sign pdf', 'e-sign', 'esign', 'signature', 'electronic signature', 'add signature to pdf',
      'ky pdf', 'ky ten pdf', 'chu ky', 'chen chu ky vao pdf',
      'ký pdf', 'ký tên', 'chữ ký',
    ],
    component: lazy(() => import('./SignPdfPage.tsx')),
  },
  {
    id: 'pdf-page-numbers',
    path: '/pdf/page-numbers',
    name: t('Đánh số trang PDF'),
    description: t('Thêm số trang: chọn vị trí, kiểu số, số bắt đầu và trang cần đánh.'),
    category: 'PDF',
    icon: <FormatListNumberedIcon />,
    keywords: [
      'page numbers', 'add page numbers to pdf', 'number pdf pages', 'bates', 'pagination',
      'danh so trang', 'danh so trang pdf', 'so trang',
      'đánh số trang', 'số trang',
    ],
    component: lazy(() => import('./PageNumbersPage.tsx')),
  },
]
