import { lazy } from 'react'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import TableViewIcon from '@mui/icons-material/TableView'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'pdf-protect',
    path: '/pdf/protect',
    name: t('Đặt mật khẩu PDF'),
    description: t('Khoá PDF bằng mật khẩu, hạn chế in, sao chép, chỉnh sửa.'),
    category: 'PDF',
    icon: <LockIcon />,
    keywords: [
      'protect pdf', 'encrypt pdf', 'password protect pdf', 'lock pdf', 'pdf password',
      'dat mat khau pdf', 'khoa pdf', 'ma hoa pdf', 'bao ve pdf', 'đặt mật khẩu pdf', 'khoá pdf',
    ],
    component: lazy(() => import('./ProtectPdfPage.tsx')),
  },
  {
    id: 'pdf-unlock',
    path: '/pdf/unlock',
    name: t('Gỡ mật khẩu PDF'),
    description: t('Bỏ mật khẩu và hạn chế in, sao chép của PDF bạn biết mật khẩu.'),
    category: 'PDF',
    icon: <LockOpenIcon />,
    keywords: [
      'unlock pdf', 'remove pdf password', 'decrypt pdf', 'pdf password remover', 'unrestrict pdf',
      'go mat khau pdf', 'mo khoa pdf', 'bo mat khau pdf', 'gỡ mật khẩu pdf', 'mở khoá pdf',
    ],
    component: lazy(() => import('./UnlockPdfPage.tsx')),
  },
  {
    id: 'pdf-to-excel',
    path: '/pdf/to-excel',
    name: t('PDF sang Excel'),
    description: t('Lấy bảng trong PDF ra file Excel hoặc CSV, tự nhận cột và số.'),
    category: 'PDF',
    icon: <TableViewIcon />,
    keywords: [
      'pdf to excel', 'pdf to xlsx', 'pdf to csv', 'extract table from pdf', 'pdf table',
      'pdf sang excel', 'chuyen pdf sang excel', 'xuat bang pdf', 'chuyển pdf sang excel', 'bảng pdf',
    ],
    component: lazy(() => import('./PdfToExcelPage.tsx')),
  },
]
