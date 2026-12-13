import { lazy } from 'react'
import ContrastIcon from '@mui/icons-material/Contrast'
import GrainIcon from '@mui/icons-material/Grain'
import Grid4x4Icon from '@mui/icons-material/Grid4x4'
import ViewQuiltIcon from '@mui/icons-material/ViewQuilt'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Trò chơi' as const

export const tools: ToolDef[] = [
  {
    id: 'reversi',
    path: '/game/reversi',
    name: t('Cờ lật (Reversi)'),
    description: t('Kẹp để lật quân đối phương. Đấu máy 3 mức hoặc hai người, bàn 6/8/10, khai cuộc tự do, biến thể lật ngược.'),
    category,
    icon: <ContrastIcon />,
    keywords: [
      'reversi', 'anti reversi', 'reverse reversi', 'flip discs', 'board game', 'play vs computer',
      'co lat', 'co lat quan', 'co trang den', 'choi voi may', 'cờ lật', 'cờ trắng đen', 'chơi với máy',
    ],
    component: lazy(() => import('./ReversiPage.tsx')),
  },
  {
    id: 'kalah',
    path: '/game/kalah',
    name: t('Kalah (Mancala)'),
    description: t('Trò rải hạt: gom nhiều hạt vào kho nhất, ăn hạt ô đối diện, được đi thêm lượt. Đấu máy hoặc hai người.'),
    category,
    icon: <GrainIcon />,
    keywords: [
      'kalah', 'mancala', 'kalaha', 'sowing game', 'count and capture', 'seeds', 'board game',
      'rai hat', 'tro choi rai hat', 'o an quan', 'ô ăn quan', 'rải hạt', 'trò chơi rải hạt',
    ],
    component: lazy(() => import('./KalahPage.tsx')),
  },
  {
    id: 'domineering',
    path: '/game/domineering',
    name: t('Domineering'),
    description: t('Đặt domino: một bên dọc, một bên ngang, ai hết chỗ đặt trước thua. Bàn 4×4 tới 10×10, đấu máy hoặc hai người.'),
    category,
    icon: <ViewQuiltIcon />,
    keywords: [
      'domineering', 'crosscram', 'stop gate', 'domino game', 'combinatorial game', 'strategy game',
      'dat domino', 'tro choi domino', 'tro choi to hop', 'đặt domino', 'trò chơi domino', 'trò chơi tổ hợp',
    ],
    component: lazy(() => import('./DomineeringPage.tsx')),
  },
  {
    id: 'caro-capture',
    path: '/game/caro',
    name: t('Caro bắt quân'),
    description: t('Caro 15×15 / 19×19: 5 quân liền thắng, luật chặn hai đầu, đúng 5, bắt quân kẹp đôi. Đấu máy hoặc hai người.'),
    category,
    icon: <Grid4x4Icon />,
    keywords: [
      'gomoku', 'caro', 'five in a row', 'tic tac toe 5', 'capture gomoku', 'connect five', 'renju',
      'co caro', 'danh caro', 'bat quan', 'chan hai dau', 'cờ caro', 'đánh caro', 'bắt quân', 'chặn hai đầu',
    ],
    component: lazy(() => import('./CaroPage.tsx')),
  },
]
