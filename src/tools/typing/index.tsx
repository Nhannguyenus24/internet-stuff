import { lazy } from 'react'
import KeyboardIcon from '@mui/icons-material/Keyboard'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'typing-test',
    path: '/text/typing-test', // giữ đường dẫn cũ (đã public từ v1.1.0) để link cũ không hỏng
    name: t('Kiểm tra tốc độ gõ phím'),
    description: t('Đo WPM và độ chính xác, 15–120 giây, đề ngẫu nhiên không lặp từ, 9 ngôn ngữ.'),
    category: 'Gõ phím',
    icon: <KeyboardIcon />,
    keywords: [
      'typing test', 'typing speed', 'wpm', 'typing practice', 'keyboard speed', 'monkeytype',
      'toc do go phim', 'luyen go phim', 'go 10 ngon', 'kiem tra go phim',
    ],
    component: lazy(() => import('./TypingTestPage.tsx')),
  },
]
