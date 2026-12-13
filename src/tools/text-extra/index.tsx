import { lazy } from 'react'
import AutoStoriesIcon from '@mui/icons-material/AutoStories'
import ContactMailIcon from '@mui/icons-material/ContactMail'
import FontDownloadIcon from '@mui/icons-material/FontDownload'
import FormatClearIcon from '@mui/icons-material/FormatClear'
import WrapTextIcon from '@mui/icons-material/WrapText'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'vietnamese-font-fixer',
    path: '/text/vietnamese-font',
    name: t('Sửa lỗi font tiếng Việt'),
    description: t('Đổi TCVN3 (ABC), VNI, VIQR ↔ Unicode; Unicode dựng sẵn ↔ tổ hợp.'),
    category: 'Văn bản',
    icon: <FontDownloadIcon />,
    keywords: [
      'vietnamese font converter', 'tcvn3 to unicode', 'vni to unicode', 'viqr', 'abc', 'unicode normalization', 'nfc nfd',
      'sua loi font', 'loi font tieng viet', 'chuyen ma', 'doi font', 'vntime', 'vni times', 'unicode to hop', 'unicode dung san',
      'sửa lỗi font', 'chuyển mã tiếng việt',
    ],
    component: lazy(() => import('./VnFontPage.tsx')),
  },
  {
    id: 'remove-vietnamese-diacritics',
    path: '/text/remove-diacritics',
    name: t('Bỏ dấu tiếng Việt'),
    description: t('Bỏ dấu (đ → d), viết thường, tạo slug cho URL và tên file.'),
    category: 'Văn bản',
    icon: <FormatClearIcon />,
    keywords: [
      'remove vietnamese accents', 'remove diacritics', 'strip accents', 'slug generator', 'slugify', 'url slug',
      'bo dau tieng viet', 'xoa dau', 'chuyen khong dau', 'tao slug', 'tieng viet khong dau',
      'bỏ dấu', 'không dấu',
    ],
    component: lazy(() => import('./RemoveDiacriticsPage.tsx')),
  },
  {
    id: 'extract-contacts',
    path: '/text/extract-contacts',
    name: t('Trích xuất email, link, số điện thoại'),
    description: t('Lọc email, URL và số điện thoại từ văn bản, bỏ trùng, chép từng danh sách.'),
    category: 'Văn bản',
    icon: <ContactMailIcon />,
    keywords: [
      'email extractor', 'url extractor', 'link extractor', 'phone number extractor', 'extract emails',
      'trich xuat email', 'loc email', 'loc so dien thoai', 'lay link', 'tach so dien thoai',
      'trích xuất email', 'lọc số điện thoại',
    ],
    component: lazy(() => import('./ExtractContactsPage.tsx')),
  },
  {
    id: 'join-lines',
    path: '/text/join-lines',
    name: t('Gộp dòng / bỏ ngắt dòng'),
    description: t('Bỏ xuống dòng thừa (khi chép từ PDF), gộp danh sách thành một dòng, thêm tiền tố/hậu tố.'),
    category: 'Văn bản',
    icon: <WrapTextIcon />,
    keywords: [
      'remove line breaks', 'join lines', 'line break remover', 'merge lines', 'pdf line breaks', 'add prefix suffix',
      'bo xuong dong', 'gop dong', 'noi dong', 'bo ngat dong', 'xoa xuong dong',
      'gộp dòng', 'bỏ xuống dòng',
    ],
    component: lazy(() => import('./JoinLinesPage.tsx')),
  },
  {
    id: 'reading-time',
    path: '/text/reading-time',
    name: t('Thời gian đọc'),
    description: t('Bài viết đọc mất bao lâu, nói mất bao lâu; độ dài câu và độ dễ đọc.'),
    category: 'Văn bản',
    icon: <AutoStoriesIcon />,
    keywords: [
      'reading time calculator', 'speaking time', 'speech time', 'words per minute', 'readability', 'flesch',
      'thoi gian doc', 'thoi gian noi', 'thuyet trinh', 'do de doc', 'toc do doc',
      'thời gian đọc', 'thời gian nói',
    ],
    component: lazy(() => import('./ReadingTimePage.tsx')),
  },
]
