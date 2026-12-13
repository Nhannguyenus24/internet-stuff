import { lazy } from 'react'
import RouteIcon from '@mui/icons-material/Route'
import LoopIcon from '@mui/icons-material/Loop'
import HubIcon from '@mui/icons-material/Hub'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Trò chơi' as const

export const tools: ToolDef[] = [
  {
    id: 'numberlink',
    path: '/game/numberlink',
    name: t('Numberlink — nối số'),
    description: t('Nối các cặp số giống nhau bằng đường không cắt nhau, phủ kín mọi ô. 5×5 tới 12×12.'),
    category,
    icon: <RouteIcon />,
    keywords: [
      'numberlink', 'number link', 'flow puzzle', 'connect the dots', 'connect numbers', 'arukone', 'path puzzle', 'logic puzzle',
      'noi so', 'noi diem', 'noi cap so', 'tro choi noi so', 'cau do logic', 'nối số', 'nối điểm', 'nối cặp số', 'câu đố logic',
    ],
    component: lazy(() => import('./NumberlinkPage.tsx')),
  },
  {
    id: 'slitherlink',
    path: '/game/slitherlink',
    name: t('Slitherlink — vẽ vòng khép kín'),
    description: t('Nối các chấm thành một vòng khép kín, mỗi số bằng số cạnh của ô nằm trên vòng. 5×5 tới 10×10.'),
    category,
    icon: <LoopIcon />,
    keywords: [
      'slitherlink', 'slither link', 'loop the loop', 'fences', 'loop puzzle', 'logic puzzle',
      've vong', 'vong khep kin', 'noi cham', 'cau do logic', 'vẽ vòng', 'vòng khép kín', 'nối chấm', 'câu đố logic',
    ],
    component: lazy(() => import('./SlitherlinkPage.tsx')),
  },
  {
    id: 'hashi',
    path: '/game/hashi',
    name: t('Hashi — nối cầu'),
    description: t('Bắc cầu giữa các đảo cho đúng số trên đảo, không cắt nhau, mọi đảo liền một khối. 7×7 tới 15×15.'),
    category,
    icon: <HubIcon />,
    keywords: [
      'hashi', 'hashiwokakero', 'bridges', 'bridges puzzle', 'chopsticks', 'logic puzzle',
      'noi cau', 'bac cau', 'dao', 'cau do logic', 'nối cầu', 'bắc cầu', 'đảo', 'câu đố logic',
    ],
    component: lazy(() => import('./HashiPage.tsx')),
  },
]
