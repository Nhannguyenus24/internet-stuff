import { lazy } from 'react'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import CakeIcon from '@mui/icons-material/Cake'
import DateRangeIcon from '@mui/icons-material/DateRange'
import PublicIcon from '@mui/icons-material/Public'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'unix-timestamp',
    path: '/datetime/unix',
    name: t('Đổi Unix timestamp'),
    description: t('Timestamp ↔ ngày giờ, tự nhận diện giây / mili giây.'),
    category: 'Ngày & giờ',
    icon: <AccessTimeIcon />,
    keywords: ['unix timestamp converter', 'epoch', 'doi timestamp', 'thoi gian'],
    component: lazy(() => import('./UnixTimestampPage.tsx')),
  },
  {
    id: 'timezone-converter',
    path: '/datetime/timezone',
    name: t('Đổi múi giờ'),
    description: t('Xem một thời điểm ở nhiều múi giờ, đúng cả giờ mùa hè.'),
    category: 'Ngày & giờ',
    icon: <PublicIcon />,
    keywords: ['timezone converter', 'time zone', 'utc', 'gmt', 'doi mui gio', 'dst'],
    component: lazy(() => import('./TimezonePage.tsx')),
  },
  {
    id: 'date-calculator',
    path: '/datetime/date-calc',
    name: t('Tính ngày'),
    description: t('Số ngày giữa hai mốc, cộng/trừ ngày, ngày làm việc.'),
    category: 'Ngày & giờ',
    icon: <DateRangeIcon />,
    keywords: ['date calculator', 'days between', 'tinh ngay', 'khoang cach ngay', 'cong tru ngay'],
    component: lazy(() => import('./DateCalcPage.tsx')),
  },
  {
    id: 'age-calculator',
    path: '/datetime/age',
    name: t('Tính tuổi'),
    description: t('Tuổi chính xác theo năm, tháng, ngày và sinh nhật kế tiếp.'),
    category: 'Ngày & giờ',
    icon: <CakeIcon />,
    keywords: ['age calculator', 'birthday', 'tinh tuoi', 'sinh nhat', 'ngay sinh'],
    component: lazy(() => import('./AgePage.tsx')),
  },
]
