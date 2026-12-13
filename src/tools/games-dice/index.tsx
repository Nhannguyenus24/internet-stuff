import { lazy } from 'react'
import ViewModuleIcon from '@mui/icons-material/ViewModule'
import TollIcon from '@mui/icons-material/Toll'
import StairsIcon from '@mui/icons-material/Stairs'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Trò chơi' as const

export const tools: ToolDef[] = [
  {
    id: 'backgammon',
    path: '/game/backgammon',
    name: t('Backgammon'),
    description: t('Cờ Backgammon đủ luật, có cược gấp đôi — chơi với máy (2 mức) hoặc hai người.'),
    category,
    icon: <ViewModuleIcon />,
    keywords: [
      'backgammon', 'tavla', 'tric trac', 'board game', 'dice game', 'doubling cube', 'gammon',
      'co tho cao', 'cờ thỏ cáo', 'tro choi xuc xac', 'trò chơi xúc xắc', 'co backgammon', 'cờ backgammon',
    ],
    component: lazy(() => import('./BackgammonPage.tsx')),
  },
  {
    id: 'ludo',
    path: '/game/ludo',
    name: t('Cá ngựa (Ludo)'),
    description: t('Cá ngựa 2–4 người, người hoặc máy, tuỳ chỉnh luật ra quân, đá quân, ô an toàn.'),
    category,
    icon: <TollIcon />,
    keywords: [
      'ludo', 'parcheesi', 'pachisi', 'board game', 'dice game', 'horse race game',
      'ca ngua', 'cá ngựa', 'co ca ngua', 'cờ cá ngựa', 'đua ngựa', 'dua ngua',
    ],
    component: lazy(() => import('./LudoPage.tsx')),
  },
  {
    id: 'snakes-and-ladders',
    path: '/game/snakes-ladders',
    name: t('Rắn và thang'),
    description: t('Rắn và thang 2–6 người, bàn cổ điển hoặc bàn ngẫu nhiên cân bằng, có người chơi máy.'),
    category,
    icon: <StairsIcon />,
    keywords: [
      'snakes and ladders', 'chutes and ladders', 'board game', 'dice game', 'kids game',
      'ran va thang', 'rắn và thang', 'co ran', 'cờ rắn', 'ran leo thang', 'rắn leo thang',
    ],
    component: lazy(() => import('./SnakesPage.tsx')),
  },
]
