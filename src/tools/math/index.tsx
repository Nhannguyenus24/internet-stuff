import { lazy } from 'react'
import CalculateIcon from '@mui/icons-material/Calculate'
import FunctionsIcon from '@mui/icons-material/Functions'
import PercentIcon from '@mui/icons-material/Percent'
import StraightenIcon from '@mui/icons-material/Straighten'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'percentage-calculator',
    path: '/math/percent',
    name: t('Tính phần trăm'),
    description: t('X% của Y, % tăng giảm, tìm giá gốc trước giảm giá.'),
    category: 'Toán học',
    icon: <PercentIcon />,
    keywords: ['percentage calculator', 'percent', 'tinh phan tram', 'giam gia', 'ti le'],
    component: lazy(() => import('./PercentagePage.tsx')),
  },
  {
    id: 'unit-converter',
    path: '/math/units',
    name: t('Đổi đơn vị'),
    description: t('Chiều dài, khối lượng, nhiệt độ, dữ liệu, áp suất…'),
    category: 'Toán học',
    icon: <StraightenIcon />,
    keywords: ['unit converter', 'doi don vi', 'km', 'mile', 'kg', 'pound', 'celsius', 'fahrenheit', 'mb', 'gb'],
    component: lazy(() => import('./UnitConverterPage.tsx')),
  },
  {
    id: 'scientific-calculator',
    path: '/math/calculator',
    name: t('Máy tính khoa học'),
    description: t('sin, cos, log, luỹ thừa, căn, giai thừa — có lịch sử.'),
    category: 'Toán học',
    icon: <CalculateIcon />,
    keywords: ['scientific calculator', 'may tinh khoa hoc', 'may tinh', 'sin cos tan', 'log'],
    component: lazy(() => import('./CalculatorPage.tsx')),
  },
  {
    id: 'average-calculator',
    path: '/math/average',
    name: t('Tính trung bình'),
    description: t('Trung bình, trung vị, mode, độ lệch chuẩn của dãy số.'),
    category: 'Toán học',
    icon: <FunctionsIcon />,
    keywords: ['average calculator', 'mean', 'median', 'mode', 'standard deviation', 'tinh trung binh', 'trung vi', 'do lech chuan', 'thong ke'],
    component: lazy(() => import('./AveragePage.tsx')),
  },
]
