import { lazy } from 'react'
import FindReplaceIcon from '@mui/icons-material/FindReplace'
import KeyboardIcon from '@mui/icons-material/Keyboard'
import DifferenceIcon from '@mui/icons-material/Difference'
import NotesIcon from '@mui/icons-material/Notes'
import PinIcon from '@mui/icons-material/Pin'
import PlaylistRemoveIcon from '@mui/icons-material/PlaylistRemove'
import SortByAlphaIcon from '@mui/icons-material/SortByAlpha'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'word-counter',
    path: '/text/word-counter',
    name: t('Đếm từ'),
    description: t('Số từ, câu, đoạn, thời gian đọc và từ hay gặp.'),
    category: 'Văn bản',
    icon: <NotesIcon />,
    keywords: ['word counter', 'dem tu', 'so tu', 'reading time'],
    component: lazy(() => import('./WordCounterPage.tsx')),
  },
  {
    id: 'character-counter',
    path: '/text/char-counter',
    name: t('Đếm ký tự'),
    description: t('Ký tự, byte UTF-8, chữ/số/dấu câu, giới hạn 160/280.'),
    category: 'Văn bản',
    icon: <PinIcon />,
    keywords: ['character counter', 'dem ky tu', 'so ky tu', 'length', 'utf-8 bytes', 'sms'],
    component: lazy(() => import('./CharCounterPage.tsx')),
  },
  {
    id: 'case-converter',
    path: '/text/case',
    name: t('Đổi kiểu chữ'),
    description: t('HOA, thường, camelCase, snake_case, bỏ dấu tiếng Việt…'),
    category: 'Văn bản',
    icon: <TextFieldsIcon />,
    keywords: ['case converter', 'uppercase', 'lowercase', 'camelcase', 'snake case', 'kebab', 'chu hoa', 'chu thuong', 'bo dau'],
    component: lazy(() => import('./CaseConverterPage.tsx')),
  },
  {
    id: 'remove-duplicate-lines',
    path: '/text/dedupe',
    name: t('Xoá dòng trùng lặp'),
    description: t('Lọc danh sách, mỗi dòng chỉ giữ một lần.'),
    category: 'Văn bản',
    icon: <PlaylistRemoveIcon />,
    keywords: ['remove duplicate lines', 'dedupe', 'unique', 'xoa dong trung', 'loc trung'],
    component: lazy(() => import('./DedupeLinesPage.tsx')),
  },
  {
    id: 'sort-lines',
    path: '/text/sort',
    name: t('Sắp xếp dòng'),
    description: t('Theo ABC tiếng Việt, theo số, độ dài, đảo ngược, xáo trộn.'),
    category: 'Văn bản',
    icon: <SortByAlphaIcon />,
    keywords: ['sort lines', 'sap xep dong', 'alphabetical', 'shuffle', 'xao tron'],
    component: lazy(() => import('./SortLinesPage.tsx')),
  },
  {
    id: 'find-replace',
    path: '/text/find-replace',
    name: t('Tìm & thay thế'),
    description: t('Thay hàng loạt bằng chữ thường hoặc regex, có xem trước.'),
    category: 'Văn bản',
    icon: <FindReplaceIcon />,
    keywords: ['find and replace', 'regex', 'tim va thay the', 'tim kiem', 'search replace'],
    component: lazy(() => import('./FindReplacePage.tsx')),
  },
  {
    id: 'text-diff',
    path: '/text/diff',
    name: t('So sánh văn bản'),
    description: t('Tìm chỗ khác nhau giữa hai đoạn văn bản, tô sáng đến từng từ.'),
    category: 'Văn bản',
    icon: <DifferenceIcon />,
    keywords: ['diff checker', 'text diff', 'compare text', 'diff', 'so sanh van ban', 'so sanh hai van ban', 'tim khac biet'],
    component: lazy(() => import('./TextDiffPage.tsx')),
  },
  {
    id: 'typing-test',
    path: '/text/typing-test',
    name: t('Kiểm tra tốc độ gõ phím'),
    description: t('Đo WPM và độ chính xác, 15–120 giây, có đề tiếng Việt.'),
    category: 'Văn bản',
    icon: <KeyboardIcon />,
    keywords: ['typing test', 'typing speed', 'wpm', 'toc do go phim', 'luyen go phim', 'go 10 ngon', 'keyboard speed'],
    component: lazy(() => import('./TypingTestPage.tsx')),
  },
]
