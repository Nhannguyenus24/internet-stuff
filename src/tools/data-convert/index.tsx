import { lazy } from 'react'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import ArticleIcon from '@mui/icons-material/Article'
import DataArrayIcon from '@mui/icons-material/DataArray'
import DataObjectIcon from '@mui/icons-material/DataObject'
import GridOnIcon from '@mui/icons-material/GridOn'
import RssFeedIcon from '@mui/icons-material/RssFeed'
import SyncAltIcon from '@mui/icons-material/SyncAlt'
import TableChartIcon from '@mui/icons-material/TableChart'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const category = 'Chuyển đổi file' as const

export const tools: ToolDef[] = [
  {
    id: 'data-convert',
    path: '/convert/data',
    name: t('Chuyển đổi dữ liệu'),
    description: t('JSON, XML, YAML, CSV, TSV — đổi qua lại mọi cặp, xuất bảng HTML hoặc chuỗi.'),
    category,
    icon: <SyncAltIcon />,
    keywords: [
      'convert', 'converter', 'chuyen doi du lieu', 'doi dinh dang',
      'json to xml', 'json to csv', 'json to yaml', 'json to tsv', 'json to string', 'json to html table',
      'xml to json', 'xml to csv', 'xml to yaml', 'xml to string', 'xml to tsv',
      'yaml to json', 'yaml to xml', 'yaml to csv', 'yml',
      'csv to json', 'csv to xml', 'csv to yaml', 'csv to html', 'csv to tsv',
      'tsv to json', 'tsv to csv', 'tsv to xml', 'tsv to yaml',
      'string to json', 'string to xml', 'stringify', 'escape', 'unescape', 'html table', 'bang html',
    ],
    component: lazy(() => import('./DataConvertPage.tsx')),
  },
  {
    id: 'csv-json',
    path: '/convert/csv-json',
    name: t('CSV ↔ JSON'),
    description: t('Bảng CSV thành mảng JSON và ngược lại, hỗ trợ dữ liệu lồng nhau.'),
    category,
    icon: <DataArrayIcon />,
    keywords: ['csv to json', 'json to csv', 'csv', 'json', 'tsv', 'convert', 'chuyen doi', 'bang', 'flatten', 'excel'],
    component: lazy(() => import('./CsvJsonPage.tsx')),
  },
  {
    id: 'json-yaml',
    path: '/convert/json-yaml',
    name: t('JSON ↔ YAML'),
    description: t('Chuyển qua lại giữa JSON và YAML.'),
    category,
    icon: <DataObjectIcon />,
    keywords: ['json to yaml', 'yaml to json', 'json', 'yaml', 'yml', 'convert', 'chuyen doi', 'cau hinh', 'config'],
    component: lazy(() => import('./JsonYamlPage.tsx')),
  },
  {
    id: 'xml-json',
    path: '/convert/xml-json',
    name: t('XML ↔ JSON'),
    description: t('Chuyển XML thành JSON và ngược lại, giữ thuộc tính.'),
    category,
    icon: <AccountTreeIcon />,
    keywords: ['xml to json', 'json to xml', 'xml', 'json', 'convert', 'chuyen doi', 'attribute', 'thuoc tinh'],
    component: lazy(() => import('./XmlJsonPage.tsx')),
  },
  {
    id: 'csv-xlsx',
    path: '/convert/csv-xlsx',
    name: t('CSV ↔ XLSX'),
    description: t('Đổi CSV thành file Excel và xuất trang tính Excel ra CSV.'),
    category,
    icon: <TableChartIcon />,
    keywords: ['csv', 'xlsx', 'excel', 'spreadsheet', 'bang tinh', 'chuyen csv sang excel', 'bom', 'utf-8'],
    component: lazy(() => import('./CsvXlsxPage.tsx')),
  },
  {
    id: 'excel-html',
    path: '/convert/excel-html',
    name: t('Excel sang bảng HTML'),
    description: t('Xuất một trang tính .xlsx thành mã <table> sạch, có xem trước.'),
    category,
    icon: <GridOnIcon />,
    keywords: ['excel to html', 'xlsx to html', 'html table', 'bang html', 'excel', 'xlsx', 'table', 'trang tinh'],
    component: lazy(() => import('./ExcelHtmlPage.tsx')),
  },
  {
    id: 'rss-json',
    path: '/convert/rss-json',
    online: true,
    name: t('RSS / Atom sang JSON'),
    description: t('Đọc feed RSS hoặc Atom (dán XML hoặc tải từ URL) và xuất JSON gọn.'),
    category,
    icon: <RssFeedIcon />,
    keywords: ['rss to json', 'atom to json', 'rss', 'atom', 'feed', 'xml', 'tin tuc', 'podcast', 'nguon cap du lieu'],
    component: lazy(() => import('./RssJsonPage.tsx')),
  },
  {
    id: 'txt-markdown',
    path: '/convert/txt-markdown',
    name: t('TXT ↔ Markdown'),
    description: t('Markdown thành văn bản thuần hoặc HTML, và TXT thành Markdown.'),
    category,
    icon: <ArticleIcon />,
    keywords: ['txt', 'text', 'markdown', 'md', 'html', 'van ban', 'strip markdown', 'bo dinh dang'],
    component: lazy(() => import('./TxtMarkdownPage.tsx')),
  },
]
