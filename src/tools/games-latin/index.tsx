import { lazy } from 'react'
import ApartmentIcon from '@mui/icons-material/Apartment'
import CalculateIcon from '@mui/icons-material/Calculate'
import Grid4x4Icon from '@mui/icons-material/Grid4x4'
import ThermostatIcon from '@mui/icons-material/Thermostat'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Trò chơi' as const

export const tools: ToolDef[] = [
  {
    id: 'calcudoku',
    path: '/game/calcudoku',
    name: t('Calcudoku'),
    description: t('Câu đố số n×n với lồng cộng trừ nhân chia, 4×4 đến 9×9, có chế độ ẩn phép tính.'),
    category,
    icon: <CalculateIcon />,
    keywords: [
      'calcudoku', 'kenken', 'ken ken', 'mathdoku', 'math puzzle', 'arithmetic puzzle', 'latin square', 'cage',
      'do vui toan', 'cau do so', 'tro choi tri tue', 'đố vui toán', 'câu đố số', 'trò chơi trí tuệ',
    ],
    component: lazy(() => import('./CalcudokuPage.tsx')),
  },
  {
    id: 'killer-sudoku',
    path: '/game/killer-sudoku',
    name: t('Killer Sudoku'),
    description: t('Sudoku 9×9 với lồng nét đứt ghi tổng, ba độ khó, kèm bảng tra tổ hợp tổng lồng.'),
    category,
    icon: <Grid4x4Icon />,
    keywords: [
      'killer sudoku', 'sum sudoku', 'samunamupure', 'cage sum', 'sudoku variant', 'killer combinations',
      'sudoku tong', 'sudoku long', 'cau do sudoku', 'sudoku tổng', 'câu đố sudoku',
    ],
    component: lazy(() => import('./KillerSudokuPage.tsx')),
  },
  {
    id: 'thermo-sudoku',
    path: '/game/thermo-sudoku',
    name: t('Sudoku nhiệt kế'),
    description: t('Sudoku 9×9 hoặc 6×6 có nhiệt kế: số tăng dần từ bầu tới đầu ống.'),
    category,
    icon: <ThermostatIcon />,
    keywords: [
      'thermo sudoku', 'thermometer sudoku', 'sudoku variant', 'thermo', '6x6 sudoku',
      'sudoku nhiet ke', 'nhiet ke', 'sudoku bien the', 'sudoku nhiệt kế', 'nhiệt kế', 'sudoku biến thể',
    ],
    component: lazy(() => import('./ThermoSudokuPage.tsx')),
  },
  {
    id: 'skyscrapers',
    path: '/game/skyscrapers',
    name: t('Skyscrapers — nhà chọc trời'),
    description: t('Xếp toà nhà cao 1…n sao cho số toà nhìn thấy từ mỗi mép khớp gợi ý, lưới 4×4 đến 7×7.'),
    category,
    icon: <ApartmentIcon />,
    keywords: [
      'skyscrapers', 'skyscraper puzzle', 'towers puzzle', 'building puzzle', 'latin square', 'logic puzzle',
      'nha choc troi', 'toa nha', 'cau do logic', 'nhà chọc trời', 'toà nhà', 'câu đố logic',
    ],
    component: lazy(() => import('./SkyscrapersPage.tsx')),
  },
]
