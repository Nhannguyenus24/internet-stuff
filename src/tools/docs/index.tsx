import { lazy } from 'react'
import ArticleIcon from '@mui/icons-material/Article'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import SyncAltIcon from '@mui/icons-material/SyncAlt'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'pdf-to-word',
    path: '/pdf/to-word',
    name: t('PDF sang Word'),
    description: t('Lấy chữ trong PDF thành file .docx chỉnh sửa được.'),
    category: 'PDF',
    icon: <ArticleIcon />,
    keywords: ['pdf to word', 'pdf to docx', 'pdf sang word', 'chuyen pdf thanh word', 'doc'],
    component: lazy(() => import('./PdfToWordPage.tsx')),
  },
  {
    id: 'docx-pdf',
    path: '/convert/docx-pdf',
    name: t('DOCX ↔ PDF'),
    description: t('Word sang PDF và PDF về lại Word.'),
    category: 'Chuyển đổi file',
    icon: <SyncAltIcon />,
    keywords: ['docx to pdf', 'word to pdf', 'pdf to docx', 'word sang pdf', 'chuyen word thanh pdf'],
    component: lazy(() => import('./DocxPdfPage.tsx')),
  },
  {
    id: 'epub-pdf',
    path: '/convert/epub-pdf',
    name: t('EPUB ↔ PDF'),
    description: t('Sách EPUB sang PDF và PDF chữ thành EPUB.'),
    category: 'Chuyển đổi file',
    icon: <MenuBookIcon />,
    keywords: ['epub to pdf', 'pdf to epub', 'ebook', 'sach dien tu', 'kindle', 'chuyen epub'],
    component: lazy(() => import('./EpubPdfPage.tsx')),
  },
]
