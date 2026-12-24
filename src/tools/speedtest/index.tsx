import { lazy } from 'react'
import SpeedIcon from '@mui/icons-material/Speed'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'internet-speed-test',
    path: '/network/speed-test',
    online: true,
    name: t('Đo tốc độ mạng'),
    description: t('Đo tốc độ tải xuống, tải lên, ping và jitter của mạng Internet.'),
    category: 'Web & mạng',
    icon: <SpeedIcon />,
    keywords: [
      'speed test', 'internet speed test', 'wifi speed test', 'bandwidth test', 'ping test', 'mbps', 'speedtest',
      'do toc do mang', 'kiem tra toc do mang', 'toc do wifi', 'test mang', 'đo tốc độ mạng', 'kiểm tra wifi',
    ],
    component: lazy(() => import('./SpeedTestPage.tsx')),
  },
]
