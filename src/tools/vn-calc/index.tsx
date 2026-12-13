import { lazy } from 'react'
import ElectricBoltIcon from '@mui/icons-material/ElectricBolt'
import SpellcheckIcon from '@mui/icons-material/Spellcheck'
import WaterDropIcon from '@mui/icons-material/WaterDrop'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Tài chính & sức khoẻ' as const

export const tools: ToolDef[] = [
  {
    id: 'number-to-words-vn',
    path: '/calc/number-to-words',
    name: t('Đọc số thành chữ'),
    description: t('Viết số tiền bằng chữ tiếng Việt (và tiếng Anh) để ghi hoá đơn, hợp đồng.'),
    category,
    icon: <SpellcheckIcon />,
    keywords: [
      'number to words', 'number to vietnamese words', 'amount in words', 'spell number', 'english words',
      'doc so thanh chu', 'doc so tien', 'viet so thanh chu', 'so tien bang chu', 'chuyen so thanh chu',
      'đọc số thành chữ', 'số tiền bằng chữ', 'viết số bằng chữ', 'đồng chẵn',
    ],
    component: lazy(() => import('./NumberToWordsPage.tsx')),
  },
  {
    id: 'electricity-bill',
    path: '/calc/electricity-bill',
    name: t('Tính tiền điện'),
    description: t('Hoá đơn điện sinh hoạt theo giá bậc thang EVN mới nhất, có VAT và nhiều hộ chung công tơ.'),
    category,
    icon: <ElectricBoltIcon />,
    keywords: [
      'electricity bill calculator', 'evn', 'electricity price vietnam', 'kwh cost',
      'tinh tien dien', 'gia dien bac thang', 'tien dien sinh hoat', 'hoa don tien dien', 'so dien', 'cong to',
      'tính tiền điện', 'giá điện bậc thang', 'tiền điện sinh hoạt',
    ],
    component: lazy(() => import('./ElectricityPage.tsx')),
  },
  {
    id: 'water-bill',
    path: '/calc/water-bill',
    name: t('Tính tiền nước'),
    description: t('Hoá đơn nước sinh hoạt Hà Nội, TP.HCM theo bậc thang, gồm VAT và phí thoát nước.'),
    category,
    icon: <WaterDropIcon />,
    keywords: [
      'water bill calculator', 'water price vietnam', 'hanoi water', 'ho chi minh water', 'sawaco',
      'tinh tien nuoc', 'gia nuoc sinh hoat', 'tien nuoc', 'hoa don tien nuoc', 'dinh muc nuoc', 'phi thoat nuoc',
      'tính tiền nước', 'giá nước sinh hoạt', 'hóa đơn tiền nước',
    ],
    component: lazy(() => import('./WaterPage.tsx')),
  },
]
