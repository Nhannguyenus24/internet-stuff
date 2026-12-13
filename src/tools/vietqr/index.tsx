import { lazy } from 'react'
import QrCodeIcon from '@mui/icons-material/QrCode'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'vietqr',
    path: '/qr/vietqr',
    name: t('Tạo mã VietQR chuyển khoản'),
    description: t('Mã QR nhận tiền cho mọi ngân hàng Việt Nam, kèm số tiền và nội dung — tải PNG.'),
    category: 'QR & mã vạch',
    icon: <QrCodeIcon />,
    keywords: [
      'vietqr', 'napas', 'napas 247', 'bank transfer qr', 'payment qr', 'emvco', 'vietnam bank qr',
      'ma qr chuyen khoan', 'qr ngan hang', 'tao qr chuyen tien', 'qr nhan tien', 'ma qr thanh toan',
      'mã qr chuyển khoản', 'qr ngân hàng', 'tạo qr chuyển tiền', 'vietcombank', 'techcombank', 'mb bank', 'bidv',
    ],
    component: lazy(() => import('./VietQrPage.tsx')),
  },
]
