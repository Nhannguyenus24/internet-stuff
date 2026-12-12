import { lazy } from 'react'
import QrCode2Icon from '@mui/icons-material/QrCode2'
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner'
import ViewWeekIcon from '@mui/icons-material/ViewWeek'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'qr-generate',
    path: '/qr/generate',
    name: t('Tạo mã QR'),
    description: t('QR cho đường dẫn, Wi-Fi, danh thiếp, email, SMS — tải PNG / SVG.'),
    category: 'QR & mã vạch',
    icon: <QrCode2Icon />,
    keywords: ['qr generator', 'qr code', 'wifi', 'vcard', 'tao ma qr', 'tao qr'],
    component: lazy(() => import('./QrGeneratorPage.tsx')),
  },
  {
    id: 'qr-read',
    path: '/qr/read',
    name: t('Đọc mã QR'),
    description: t('Đọc mã QR từ ảnh hoặc quét bằng camera.'),
    category: 'QR & mã vạch',
    icon: <QrCodeScannerIcon />,
    keywords: ['qr reader', 'qr scanner', 'scan', 'decode', 'doc ma qr', 'quet ma qr', 'camera'],
    component: lazy(() => import('./QrReaderPage.tsx')),
  },
  {
    id: 'barcode-generate',
    path: '/qr/barcode',
    name: t('Tạo mã vạch'),
    description: t('Code 128, EAN-13, UPC-A, Code 39, ITF-14… — tải PNG / SVG.'),
    category: 'QR & mã vạch',
    icon: <ViewWeekIcon />,
    keywords: ['barcode generator', 'ean', 'ean13', 'upc', 'code128', 'code39', 'itf', 'tao ma vach'],
    component: lazy(() => import('./BarcodePage.tsx')),
  },
]
