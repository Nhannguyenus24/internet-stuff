import { lazy } from 'react'
import ColorizeIcon from '@mui/icons-material/Colorize'
import ContrastIcon from '@mui/icons-material/Contrast'
import GradientIcon from '@mui/icons-material/Gradient'
import PaletteIcon from '@mui/icons-material/Palette'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'color-picker',
    path: '/color/picker',
    name: t('Chọn màu'),
    description: t('Bảng chọn màu, ống hút, lấy màu từ ảnh — ra HEX, RGB, HSL, HSV.'),
    category: 'Màu sắc',
    icon: <ColorizeIcon />,
    keywords: ['color picker', 'eyedropper', 'chon mau', 'ong hut', 'bang mau', 'hsv'],
    component: lazy(() => import('./ColorPickerPage.tsx')),
  },
  {
    id: 'color-convert',
    path: '/color/convert',
    name: t('HEX ↔ RGB ↔ HSL'),
    description: t('Đổi mã màu giữa HEX, RGB, HSL, HSV, CMYK.'),
    category: 'Màu sắc',
    icon: <PaletteIcon />,
    keywords: ['color converter', 'hex to rgb', 'rgb to hex', 'hsl', 'hsv', 'cmyk', 'doi ma mau', 'chuyen mau'],
    component: lazy(() => import('./ColorConvertPage.tsx')),
  },
  {
    id: 'color-gradient',
    path: '/color/gradient',
    name: t('Tạo gradient'),
    description: t('Gradient thẳng, toả tròn, hình nón — chép CSS hoặc tải PNG.'),
    category: 'Màu sắc',
    icon: <GradientIcon />,
    keywords: ['gradient generator', 'css gradient', 'linear', 'radial', 'conic', 'tao gradient', 'chuyen mau'],
    component: lazy(() => import('./GradientPage.tsx')),
  },
  {
    id: 'color-contrast',
    path: '/color/contrast',
    name: t('Kiểm tra độ tương phản'),
    description: t('Tỉ lệ tương phản chữ/nền theo WCAG, đạt AA / AAA hay chưa.'),
    category: 'Màu sắc',
    icon: <ContrastIcon />,
    keywords: ['contrast checker', 'wcag', 'accessibility', 'a11y', 'do tuong phan', 'aa', 'aaa'],
    component: lazy(() => import('./ContrastPage.tsx')),
  },
]
