import { lazy } from 'react'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import ArticleIcon from '@mui/icons-material/Article'
import DataObjectIcon from '@mui/icons-material/DataObject'
import TableChartIcon from '@mui/icons-material/TableChart'
import type { ToolDef } from '../types.ts'

const category = 'Chuyển đổi file' as const

export const tools: ToolDef[] = [
  {
    id: 'csv-xlsx',
    path: '/convert/csv-xlsx',
    name: 'CSV ↔ XLSX',
    description: 'Đổi CSV thành file Excel và xuất trang tính Excel ra CSV.',
    category,
    icon: <TableChartIcon />,
    keywords: ['csv', 'xlsx', 'excel', 'spreadsheet', 'bang tinh', 'chuyen csv sang excel', 'bom', 'utf-8'],
    component: lazy(() => import('./CsvXlsxPage.tsx')),
  },
  {
    id: 'json-yaml',
    path: '/convert/json-yaml',
    name: 'JSON ↔ YAML',
    description: 'Chuyển qua lại giữa JSON và YAML.',
    category,
    icon: <DataObjectIcon />,
    keywords: ['json', 'yaml', 'yml', 'convert', 'chuyen doi', 'cau hinh', 'config'],
    component: lazy(() => import('./JsonYamlPage.tsx')),
  },
  {
    id: 'xml-json',
    path: '/convert/xml-json',
    name: 'XML ↔ JSON',
    description: 'Chuyển XML thành JSON và ngược lại, giữ thuộc tính.',
    category,
    icon: <AccountTreeIcon />,
    keywords: ['xml', 'json', 'convert', 'chuyen doi', 'attribute', 'thuoc tinh'],
    component: lazy(() => import('./XmlJsonPage.tsx')),
  },
  {
    id: 'txt-markdown',
    path: '/convert/txt-markdown',
    name: 'TXT ↔ Markdown',
    description: 'Markdown thành văn bản thuần hoặc HTML, và TXT thành Markdown.',
    category,
    icon: <ArticleIcon />,
    keywords: ['txt', 'text', 'markdown', 'md', 'html', 'van ban', 'strip markdown', 'bo dinh dang'],
    component: lazy(() => import('./TxtMarkdownPage.tsx')),
  },
]
