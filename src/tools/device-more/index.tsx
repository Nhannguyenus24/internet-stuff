import { lazy } from 'react'
import DevicesIcon from '@mui/icons-material/Devices'
import MonitorIcon from '@mui/icons-material/Monitor'
import MouseIcon from '@mui/icons-material/Mouse'
import SpeakerIcon from '@mui/icons-material/Speaker'
import SportsEsportsIcon from '@mui/icons-material/SportsEsports'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const category = 'Thiết bị' as const

export const tools: ToolDef[] = [
  {
    id: 'screen-test',
    path: '/device/screen',
    name: t('Kiểm tra màn hình / điểm chết'),
    description: t('Phủ màu toàn màn hình tìm điểm chết, hở sáng, banding; đo tần số quét.'),
    category,
    icon: <MonitorIcon />,
    keywords: [
      'dead pixel test', 'stuck pixel', 'screen test', 'monitor test', 'refresh rate', 'hz test', 'backlight bleed', 'banding',
      'điểm chết', 'diem chet', 'kiểm tra màn hình', 'kiem tra man hinh', 'tần số quét', 'tan so quet', 'hở sáng', 'ho sang',
    ],
    component: lazy(() => import('./ScreenTestPage.tsx')),
  },
  {
    id: 'mouse-test',
    path: '/device/mouse',
    name: t('Kiểm tra chuột'),
    description: t('Thử từng nút, phát hiện lỗi tự nhấp đúp, đếm con lăn, đo polling rate.'),
    category,
    icon: <MouseIcon />,
    keywords: [
      'mouse test', 'double click test', 'click test', 'polling rate', 'scroll test', 'mouse button test',
      'kiểm tra chuột', 'kiem tra chuot', 'nhấp đúp', 'nhap dup', 'double click', 'con lăn', 'con lan',
    ],
    component: lazy(() => import('./MouseTestPage.tsx')),
  },
  {
    id: 'speaker-test',
    path: '/device/speaker',
    name: t('Kiểm tra loa trái phải'),
    description: t('Thử loa/tai nghe trái, phải, quét tần số, nhiễu hồng, kiểm tra pha.'),
    category,
    icon: <SpeakerIcon />,
    keywords: [
      'speaker test', 'left right test', 'stereo test', 'headphone test', 'frequency sweep', 'tone generator', 'pink noise', 'phase test',
      'kiểm tra loa', 'kiem tra loa', 'loa trái phải', 'loa trai phai', 'tai nghe', 'quét tần số', 'quet tan so',
    ],
    component: lazy(() => import('./SpeakerTestPage.tsx')),
  },
  {
    id: 'gamepad-test',
    path: '/device/gamepad',
    name: t('Kiểm tra tay cầm'),
    description: t('Kiểm tra nút, cò, cần analog (trôi, vùng chết) và rung của tay cầm.'),
    category,
    icon: <SportsEsportsIcon />,
    keywords: [
      'gamepad tester', 'controller test', 'joystick test', 'stick drift', 'deadzone', 'xbox controller', 'ps5 controller', 'dualsense',
      'kiểm tra tay cầm', 'kiem tra tay cam', 'tay cầm', 'tay cam', 'trôi cần', 'troi can',
    ],
    component: lazy(() => import('./GamepadTestPage.tsx')),
  },
  {
    id: 'browser-info',
    path: '/device/browser-info',
    name: t('Thông tin trình duyệt & thiết bị'),
    description: t('Trình duyệt, hệ điều hành, màn hình, GPU, múi giờ, mạng và tính năng web hỗ trợ.'),
    category,
    icon: <DevicesIcon />,
    keywords: [
      'browser info', 'what is my browser', 'user agent', 'device info', 'webgl', 'webgpu', 'feature detection', 'screen resolution',
      'thông tin trình duyệt', 'thong tin trinh duyet', 'thông tin thiết bị', 'thong tin thiet bi', 'trình duyệt của tôi', 'trinh duyet cua toi',
    ],
    component: lazy(() => import('./BrowserInfoPage.tsx')),
  },
]
