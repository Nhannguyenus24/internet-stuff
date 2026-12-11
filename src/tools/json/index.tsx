import { lazy } from 'react'
import CodeIcon from '@mui/icons-material/Code'
import DataObjectIcon from '@mui/icons-material/DataObject'
import DifferenceIcon from '@mui/icons-material/Difference'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import TableChartIcon from '@mui/icons-material/TableChart'
import FilterAltIcon from '@mui/icons-material/FilterAlt'
import FormatQuoteIcon from '@mui/icons-material/FormatQuote'
import Looks5Icon from '@mui/icons-material/Looks5'
import NumbersIcon from '@mui/icons-material/Numbers'
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha'
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'json-format',
    path: '/json/format',
    name: 'JSON Formatter',
    description: 'Trình soạn JSON đầy đủ: làm đẹp, sửa lỗi, xem cây/sơ đồ, đổi sang XML, CSV, YAML.',
    category: 'JSON',
    icon: <DataObjectIcon />,
    keywords: [
      'json formatter', 'beautify', 'beautifier', 'pretty print', 'json editor', 'json viewer', 'json parser', 'json reader',
      'tree view', 'graph view', 'json fixer', 'repair', 'json file creator', 'json to xml', 'json to csv', 'json to yaml',
      'json to tsv', 'load url', 'print', 'dinh dang json', 'lam dep json', 'sua json', 'xem json', 'cay json', 'so do',
    ],
    component: lazy(() => import('./JsonFormatPage.tsx')),
  },
  {
    id: 'json-validate',
    path: '/json/validate',
    name: 'JSON Validator',
    description: 'Kiểm tra JSON hợp lệ, chỉ đúng dòng và cột bị lỗi.',
    category: 'JSON',
    icon: <FactCheckIcon />,
    keywords: ['json validator', 'json lint', 'check', 'json parser', 'kiem tra json', 'loi cu phap'],
    component: lazy(() => import('./JsonValidatePage.tsx')),
  },
  {
    id: 'json-minify',
    path: '/json/minify',
    name: 'JSON Minifier',
    description: 'Thu gọn JSON, bỏ khoảng trắng thừa.',
    category: 'JSON',
    icon: <UnfoldLessIcon />,
    keywords: ['json minifier', 'json minify', 'compact', 'json to one line', 'thu gon json', 'nen json', 'mot dong'],
    component: lazy(() => import('./JsonMinifyPage.tsx')),
  },
  {
    id: 'json-sort',
    path: '/json/sort',
    name: 'JSON Sorter',
    description: 'Sắp xếp khoá A→Z, sắp mảng theo giá trị hoặc theo một khoá.',
    category: 'JSON',
    icon: <SortByAlphaIcon />,
    keywords: ['json sorter', 'sort keys', 'sap xep json', 'sap xep khoa'],
    component: lazy(() => import('./JsonSortPage.tsx')),
  },
  {
    id: 'json-query',
    path: '/json/query',
    name: 'JSON Filter / Query',
    description: 'Lọc và trích dữ liệu bằng biểu thức JSONPath.',
    category: 'JSON',
    icon: <FilterAltIcon />,
    keywords: ['json filter', 'json query', 'jsonpath', 'json path', 'loc json', 'truy van json', 'trich du lieu'],
    component: lazy(() => import('./JsonQueryPage.tsx')),
  },
  {
    id: 'json-counter',
    path: '/json/counter',
    name: 'JSON Counter',
    description: 'Đếm khoá, giá trị theo kiểu, độ sâu, mảng dài nhất, dung lượng.',
    category: 'JSON',
    icon: <NumbersIcon />,
    keywords: ['json counter', 'count keys', 'json size', 'statistics', 'dem json', 'dem khoa', 'thong ke json'],
    component: lazy(() => import('./JsonCounterPage.tsx')),
  },
  {
    id: 'json-stringify',
    path: '/json/stringify',
    name: 'JSON Stringify / Escape',
    description: 'JSON ↔ chuỗi đã thoát ký tự, hoặc gộp về một dòng.',
    category: 'JSON',
    icon: <FormatQuoteIcon />,
    keywords: [
      'json stringify', 'json escape', 'json unescape', 'json to string', 'string to json', 'json to one line',
      'thoat ky tu', 'chuoi json', 'mot dong',
    ],
    component: lazy(() => import('./JsonStringifyPage.tsx')),
  },
  {
    id: 'json5',
    path: '/json/json5',
    name: 'JSON5 Formatter & Validator',
    description: 'Kiểm tra, làm đẹp JSON5 và đổi sang JSON chuẩn.',
    category: 'JSON',
    icon: <Looks5Icon />,
    keywords: ['json5 formatter', 'json5 validator', 'json5 to json', 'dinh dang json5', 'kiem tra json5'],
    component: lazy(() => import('./Json5Page.tsx')),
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
    keywords: ['json diff', 'json compare', 'compare', 'so sanh json', 'khac nhau'],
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
