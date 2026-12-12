import { lazy } from 'react'
import CasinoIcon from '@mui/icons-material/Casino'
import DonutLargeIcon from '@mui/icons-material/DonutLarge'
import GroupsIcon from '@mui/icons-material/Groups'
import PinIcon from '@mui/icons-material/Pin'
import SportsScoreIcon from '@mui/icons-material/SportsScore'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Ngẫu nhiên' as const

export const tools: ToolDef[] = [
  {
    id: 'wheel-spinner',
    path: '/random/wheel',
    name: t('Vòng quay ngẫu nhiên'),
    description: t('Nhập tên, bấm quay để chọn ngẫu nhiên — bốc thăm, trò chơi, lớp học.'),
    category,
    icon: <DonutLargeIcon />,
    keywords: [
      'wheel spinner', 'spin the wheel', 'wheel of names', 'random name picker', 'spinner', 'decision wheel',
      'vong quay', 'vong quay may man', 'quay so', 'boc tham', 'vòng quay may mắn', 'quay số',
    ],
    component: lazy(() => import('./WheelPage.tsx')),
  },
  {
    id: 'team-generator',
    path: '/random/teams',
    name: t('Bốc thăm tên & chia đội'),
    description: t('Bốc ngẫu nhiên người không trùng, chia nhóm theo số đội hoặc số người mỗi đội.'),
    category,
    icon: <GroupsIcon />,
    keywords: [
      'random name picker', 'team generator', 'random group generator', 'random picker', 'split teams',
      'boc tham', 'chia doi', 'chia nhom ngau nhien', 'chon ngau nhien', 'bốc thăm', 'chia nhóm',
    ],
    component: lazy(() => import('./TeamsPage.tsx')),
  },
  {
    id: 'random-race',
    path: '/random/race',
    name: t('Đua ngẫu nhiên'),
    description: t('Nhập danh sách tên, cho cả nhóm chạy đua (ngựa, vịt, xe…) rồi ra bảng xếp hạng.'),
    category,
    icon: <SportsScoreIcon />,
    keywords: [
      'random race', 'race game', 'duck race', 'horse race', 'name race', 'random order', 'marble race',
      'dua ngau nhien', 'dua vit', 'dua ngua', 'xep hang ngau nhien', 'boc thu tu', 'đua vịt', 'đua ngựa',
    ],
    component: lazy(() => import('./RacePage.tsx')),
  },
  {
    id: 'random-number',
    path: '/random/number',
    name: t('Tạo số ngẫu nhiên'),
    description: t('Số ngẫu nhiên trong khoảng tuỳ chọn, nguyên hoặc thập phân, không trùng, sắp xếp.'),
    category,
    icon: <PinIcon />,
    keywords: [
      'random number generator', 'rng', 'random number', 'lottery numbers', 'random integer',
      'so ngau nhien', 'tao so ngau nhien', 'quay so', 'xo so', 'số ngẫu nhiên',
    ],
    component: lazy(() => import('./RandomNumberPage.tsx')),
  },
  {
    id: 'coin-dice',
    path: '/random/coin-dice',
    name: t('Tung đồng xu & đổ xúc xắc'),
    description: t('Tung đồng xu sấp ngửa, đổ xúc xắc d4–d20, có thống kê và lịch sử.'),
    category,
    icon: <CasinoIcon />,
    keywords: [
      'coin flip', 'flip a coin', 'heads or tails', 'dice roller', 'roll dice', 'd20', 'd6',
      'tung dong xu', 'sap ngua', 'do xuc xac', 'xuc xac', 'tung đồng xu', 'xúc xắc',
    ],
    component: lazy(() => import('./CoinDicePage.tsx')),
  },
]
