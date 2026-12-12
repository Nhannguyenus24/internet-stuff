import { lazy } from 'react'
import AvTimerIcon from '@mui/icons-material/AvTimer'
import HourglassBottomIcon from '@mui/icons-material/HourglassBottom'
import TimerIcon from '@mui/icons-material/Timer'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'countdown-timer',
    path: '/datetime/timer',
    name: t('Hẹn giờ đếm ngược'),
    description: t('Đặt giờ, chuông báo khi hết giờ, toàn màn hình — vẫn chạy đúng khi đổi tab.'),
    category: 'Ngày & giờ',
    icon: <HourglassBottomIcon />,
    keywords: ['timer', 'countdown timer', 'online timer', 'alarm', 'kitchen timer', 'hen gio', 'dem nguoc', 'bao thuc', 'hẹn giờ', 'đếm ngược'],
    component: lazy(() => import('./CountdownPage.tsx')),
  },
  {
    id: 'stopwatch',
    path: '/datetime/stopwatch',
    name: t('Đồng hồ bấm giờ'),
    description: t('Bấm giờ tới phần trăm giây, ghi vòng, đánh dấu vòng nhanh nhất / chậm nhất.'),
    category: 'Ngày & giờ',
    icon: <TimerIcon />,
    keywords: ['stopwatch', 'online stopwatch', 'lap timer', 'split', 'bam gio', 'dong ho bam gio', 'bấm giờ'],
    component: lazy(() => import('./StopwatchPage.tsx')),
  },
  {
    id: 'pomodoro',
    path: '/datetime/pomodoro',
    name: t('Đồng hồ Pomodoro'),
    description: t('Tập trung 25 phút, nghỉ 5 phút, nghỉ dài sau 4 phiên — tuỳ chỉnh được, có chuông.'),
    category: 'Ngày & giờ',
    icon: <AvTimerIcon />,
    keywords: ['pomodoro', 'pomodoro timer', 'focus timer', 'study timer', 'tap trung', 'hoc tap', 'quan ly thoi gian', 'tập trung'],
    component: lazy(() => import('./PomodoroPage.tsx')),
  },
]
