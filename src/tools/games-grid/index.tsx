import { lazy } from 'react'
import StarIcon from '@mui/icons-material/StarBorder'
import FlagIcon from '@mui/icons-material/Flag'
import CropSquareIcon from '@mui/icons-material/DashboardOutlined'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Trò chơi' as const

export const tools: ToolDef[] = [
  {
    id: 'star-battle',
    path: '/game/star-battle',
    name: t('Star Battle — đặt sao'),
    description: t('Đặt sao vào lưới: mỗi hàng, cột, vùng đúng số sao, không sao nào chạm nhau. 5×5 tới 10×10.'),
    category,
    icon: <StarIcon />,
    keywords: [
      'star battle', 'two not touch', 'star puzzle', 'logic puzzle', 'puzzle game',
      'dat sao', 'xep sao', 'tro choi dat sao', 'cau do logic', 'đặt sao', 'xếp sao', 'câu đố logic',
    ],
    component: lazy(() => import('./StarBattlePage.tsx')),
  },
  {
    id: 'minesweeper',
    path: '/game/minesweeper',
    name: t('Dò mìn — nhiều biến thể'),
    description: t('Dò mìn cổ điển, bàn lục giác, bàn tràn viền và chế độ không cần đoán; lưu kỷ lục thời gian.'),
    category,
    icon: <FlagIcon />,
    keywords: [
      'minesweeper', 'mines', 'hexagonal minesweeper', 'torus minesweeper', 'no guess minesweeper', 'mine sweeper',
      'do min', 'do bom', 'ra min', 'tro choi do min', 'dò mìn', 'dò bom', 'rà mìn',
    ],
    component: lazy(() => import('./MinesweeperPage.tsx')),
  },
  {
    id: 'shikaku',
    path: '/game/shikaku',
    name: t('Shikaku — chia hình chữ nhật'),
    description: t('Kéo để chia lưới thành các hình chữ nhật, mỗi hình chứa một số bằng diện tích của nó.'),
    category,
    icon: <CropSquareIcon />,
    keywords: [
      'shikaku', 'rectangles puzzle', 'divide by squares', 'logic puzzle', 'puzzle game',
      'chia hinh chu nhat', 'cau do hinh chu nhat', 'tro choi chia o', 'chia hình chữ nhật', 'câu đố logic',
    ],
    component: lazy(() => import('./ShikakuPage.tsx')),
  },
]
