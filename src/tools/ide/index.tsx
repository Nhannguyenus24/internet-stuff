import { lazy } from 'react'
import TerminalIcon from '@mui/icons-material/Terminal'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'online-ide',
    path: '/code/ide',
    online: true,
    name: t('IDE trực tuyến'),
    description: t(
      'Viết và chạy Python, JavaScript, TypeScript, C/C++, Java, Go, Rust, PHP, Ruby, Lua, SQL… ngay trên trình duyệt, tải file code về máy.',
    ),
    // Nhóm riêng; đường dẫn vẫn /code/ide để link cũ không hỏng
    category: 'Lập trình',
    icon: <TerminalIcon />,
    keywords: [
      'online ide',
      'online compiler',
      'code editor',
      'run python online',
      'python compiler',
      'javascript playground',
      'typescript playground',
      'c compiler',
      'c++ compiler',
      'repl',
      'code runner',
      'sandbox',
      'chay code',
      'bien dich',
      'trinh soan code',
      'lap trinh',
      'chạy code',
      'biên dịch',
      'lập trình',
    ],
    component: lazy(() => import('./IdePage.tsx')),
  },
]
