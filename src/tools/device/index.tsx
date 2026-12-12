import { lazy } from 'react'
import KeyboardIcon from '@mui/icons-material/Keyboard'
import MicIcon from '@mui/icons-material/Mic'
import VideocamIcon from '@mui/icons-material/Videocam'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const category = 'Thiết bị' as const

export const tools: ToolDef[] = [
  {
    id: 'mic-test',
    path: '/device/mic',
    name: t('Kiểm tra micro'),
    description: t('Đo mức âm thanh, xem sóng âm, ghi thử và nghe lại.'),
    category,
    icon: <MicIcon />,
    keywords: ['mic test', 'microphone test', 'test micro', 'kiem tra micro', 'thu am', 'audio input', 'sound check'],
    component: lazy(() => import('./MicTestPage.tsx')),
  },
  {
    id: 'webcam-test',
    path: '/device/webcam',
    name: t('Kiểm tra webcam'),
    description: t('Xem hình, độ phân giải, số khung hình/giây và chụp thử.'),
    category,
    icon: <VideocamIcon />,
    keywords: ['webcam test', 'camera test', 'test camera', 'kiem tra webcam', 'kiem tra camera', 'fps', 'resolution'],
    component: lazy(() => import('./WebcamTestPage.tsx')),
  },
  {
    id: 'keyboard-test',
    path: '/device/keyboard',
    name: t('Kiểm tra bàn phím'),
    description: t('Bấm từng phím để tìm phím liệt, kẹt; xem key, code, keyCode.'),
    category,
    icon: <KeyboardIcon />,
    keywords: ['keyboard tester', 'keyboard test', 'key test', 'kiem tra ban phim', 'test phim', 'keycode', 'phim liet'],
    component: lazy(() => import('./KeyboardTestPage.tsx')),
  },
]
