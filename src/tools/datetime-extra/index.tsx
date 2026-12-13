import { lazy } from 'react'
import CalendarViewWeekIcon from '@mui/icons-material/CalendarViewWeek'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import WorkHistoryIcon from '@mui/icons-material/WorkHistory'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'lunar-calendar',
    path: '/datetime/lunar',
    name: t('Đổi lịch âm dương'),
    description: t('Dương ↔ âm lịch Việt Nam, can chi, tiết khí, giờ hoàng đạo, lịch tháng.'),
    category: 'Ngày & giờ',
    icon: <DarkModeIcon />,
    keywords: [
      'lunar calendar', 'vietnamese lunar calendar', 'lunar to solar', 'solar to lunar', 'chinese calendar',
      'lich am', 'doi lich am duong', 'am lich', 'lich van nien', 'can chi', 'tiet khi', 'gio hoang dao', 'tet',
      'lịch âm', 'âm lịch', 'đổi lịch âm dương', 'lịch vạn niên',
    ],
    component: lazy(() => import('./LunarCalendarPage.tsx')),
  },
  {
    id: 'working-days',
    path: '/datetime/working-days',
    name: t('Tính ngày làm việc'),
    description: t('Đếm hoặc cộng ngày làm việc, trừ cuối tuần và lễ Tết Việt Nam.'),
    category: 'Ngày & giờ',
    icon: <WorkHistoryIcon />,
    keywords: [
      'working days calculator', 'business days', 'workdays', 'add business days', 'vietnam public holidays',
      'tinh ngay lam viec', 'ngay lam viec', 'ngay nghi le', 'nghi tet', 'nghi bu',
      'tính ngày làm việc', 'ngày nghỉ lễ',
    ],
    component: lazy(() => import('./WorkingDaysPage.tsx')),
  },
  {
    id: 'week-number',
    path: '/datetime/week-number',
    name: t('Số tuần trong năm'),
    description: t('Tuần ISO 8601 của một ngày và danh sách các tuần trong năm.'),
    category: 'Ngày & giờ',
    icon: <CalendarViewWeekIcon />,
    keywords: [
      'week number', 'iso week', 'what week is it', 'week of year', 'calendar week',
      'so tuan', 'tuan thu may', 'tuan trong nam', 'số tuần', 'tuần thứ mấy',
    ],
    component: lazy(() => import('./WeekNumberPage.tsx')),
  },
]
