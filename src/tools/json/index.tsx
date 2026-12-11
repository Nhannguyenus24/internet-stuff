import { lazy } from 'react'
import CodeIcon from '@mui/icons-material/Code'
import DataObjectIcon from '@mui/icons-material/DataObject'
import DifferenceIcon from '@mui/icons-material/Difference'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import TableChartIcon from '@mui/icons-material/TableChart'
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'json-format',
    path: '/json/format',
    name: 'JSON Formatter',
    description: 'Làm đẹp JSON: thụt lề, sắp xếp khoá.',
    category: 'JSON',
    icon: <DataObjectIcon />,
    keywords: ['json formatter', 'beautify', 'pretty print', 'dinh dang json', 'lam dep json'],
    component: lazy(() => import('./JsonFormatPage.tsx')),
  },
  {
    id: 'json-validate',
    path: '/json/validate',
    name: 'JSON Validator',
    description: 'Kiểm tra JSON hợp lệ, chỉ đúng dòng và cột bị lỗi.',
    category: 'JSON',
    icon: <FactCheckIcon />,
    keywords: ['json validator', 'lint', 'check', 'kiem tra json', 'loi cu phap'],
    component: lazy(() => import('./JsonValidatePage.tsx')),
  },
  {
    id: 'json-minify',
    path: '/json/minify',
    name: 'JSON Minifier',
    description: 'Thu gọn JSON, bỏ khoảng trắng thừa.',
    category: 'JSON',
    icon: <UnfoldLessIcon />,
    keywords: ['json minifier', 'minify', 'compact', 'thu gon json', 'nen json'],
    component: lazy(() => import('./JsonMinifyPage.tsx')),
  },
  {
    id: 'json-to-typescript',
    path: '/json/to-typescript',
    name: 'JSON to TypeScript',
    description: 'Sinh interface/type TypeScript từ JSON mẫu.',
    category: 'JSON',
    icon: <CodeIcon />,
    keywords: ['json to typescript', 'ts', 'interface', 'type', 'sinh kieu', 'chuyen json sang typescript'],
    component: lazy(() => import('./JsonToTsPage.tsx')),
  },
  {
    id: 'json-diff',
    path: '/json/diff',
    name: 'JSON Diff',
    description: 'So sánh hai JSON, liệt kê chỗ thêm, xoá, đổi.',
    category: 'JSON',
    icon: <DifferenceIcon />,
    keywords: ['json diff', 'compare', 'so sanh json', 'khac nhau'],
    component: lazy(() => import('./JsonDiffPage.tsx')),
  },
  {
    id: 'csv-viewer',
    path: '/json/csv-viewer',
    name: 'CSV Viewer',
    description: 'Xem CSV dạng bảng: sắp xếp, lọc, phân trang.',
    category: 'JSON',
    icon: <TableChartIcon />,
    keywords: ['csv viewer', 'table', 'tsv', 'xem csv', 'bang', 'excel'],
    component: lazy(() => import('./CsvViewerPage.tsx')),
  },
]
