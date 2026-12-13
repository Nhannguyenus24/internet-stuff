import { lazy } from 'react'
import BorderStyleIcon from '@mui/icons-material/BorderStyle'
import DatasetIcon from '@mui/icons-material/Dataset'
import DevicesIcon from '@mui/icons-material/Devices'
import EditNoteIcon from '@mui/icons-material/EditNote'
import FolderSpecialIcon from '@mui/icons-material/FolderSpecial'
import HttpIcon from '@mui/icons-material/Http'
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFileOutlined'
import StorageIcon from '@mui/icons-material/Storage'
import TransformIcon from '@mui/icons-material/Transform'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'markdown-editor',
    path: '/text/markdown-editor',
    name: t('Soạn Markdown'),
    description: t('Viết Markdown, xem trước ngay bên cạnh; xuất .md, .html, tự lưu trên máy.'),
    category: 'Văn bản',
    icon: <EditNoteIcon />,
    keywords: [
      'markdown editor', 'markdown preview', 'md editor', 'live preview', 'gfm', 'github markdown', 'readme',
      'soạn markdown', 'soan markdown', 'trình soạn markdown', 'trinh soan markdown', 'xem trước markdown', 'xem truoc markdown',
    ],
    component: lazy(() => import('./MarkdownEditorPage.tsx')),
  },
  {
    id: 'sql-format',
    path: '/code/sql-format',
    name: t('SQL Formatter'),
    description: t('Làm đẹp hoặc rút gọn SQL: MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery…'),
    category: 'Mã nguồn',
    icon: <StorageIcon />,
    keywords: [
      'sql formatter', 'sql beautifier', 'sql pretty print', 'sql minify', 'format sql', 'mysql', 'postgresql', 'postgres',
      'sql server', 't-sql', 'oracle', 'pl/sql', 'sqlite', 'bigquery', 'snowflake', 'định dạng sql', 'dinh dang sql',
      'làm đẹp sql', 'lam dep sql', 'rút gọn sql', 'rut gon sql',
    ],
    component: lazy(() => import('./SqlFormatterPage.tsx')),
  },
  {
    id: 'mock-data',
    path: '/random/mock-data',
    name: t('Tạo dữ liệu giả'),
    description: t('Sinh tới 10.000 dòng dữ liệu thử (tên, email, SĐT, địa chỉ VN…) ra JSON, CSV, SQL.'),
    category: 'Ngẫu nhiên',
    icon: <DatasetIcon />,
    keywords: [
      'mock data', 'fake data', 'faker', 'test data', 'dummy data', 'data generator', 'mockaroo', 'seed', 'json', 'csv',
      'sql insert', 'dữ liệu giả', 'du lieu gia', 'dữ liệu mẫu', 'du lieu mau', 'dữ liệu thử', 'du lieu thu', 'tên giả', 'ten gia',
    ],
    component: lazy(() => import('./MockDataPage.tsx')),
  },
  {
    id: 'user-agent-parser',
    path: '/network/user-agent',
    name: t('Phân tích User-Agent'),
    description: t('Đọc chuỗi User-Agent: trình duyệt, engine, hệ điều hành, thiết bị, CPU, Client Hints.'),
    category: 'Web & mạng',
    icon: <DevicesIcon />,
    keywords: [
      'user agent', 'user-agent parser', 'ua parser', 'what is my browser', 'browser detect', 'client hints', 'useragentdata',
      'bot detect', 'phân tích user agent', 'phan tich user agent', 'trình duyệt của tôi', 'trinh duyet cua toi',
    ],
    component: lazy(() => import('./UserAgentPage.tsx')),
  },
  {
    id: 'chmod-calculator',
    path: '/network/chmod',
    name: t('Tính quyền chmod'),
    description: t('Đổi quyền Unix giữa ô tick, số 755 và ký hiệu rwxr-xr-x; có setuid, sticky.'),
    category: 'Web & mạng',
    icon: <FolderSpecialIcon />,
    keywords: [
      'chmod', 'chmod calculator', 'unix permissions', 'linux permissions', 'file permissions', 'octal', 'rwx', '755', '644',
      'setuid', 'setgid', 'sticky bit', 'quyền file', 'quyen file', 'phân quyền', 'phan quyen', 'tính chmod', 'tinh chmod',
    ],
    component: lazy(() => import('./ChmodPage.tsx')),
  },
  {
    id: 'html-markdown',
    path: '/convert/html-markdown',
    name: t('HTML sang Markdown'),
    description: t('Đổi HTML hoặc nội dung dán từ web, Word, Google Docs thành Markdown.'),
    category: 'Chuyển đổi file',
    icon: <TransformIcon />,
    keywords: [
      'html to markdown', 'html2md', 'turndown', 'rich text to markdown', 'google docs to markdown', 'word to markdown', 'md',
      'html sang markdown', 'chuyển html', 'chuyen html', 'đổi html sang markdown', 'doi html sang markdown',
    ],
    component: lazy(() => import('./HtmlMarkdownPage.tsx')),
  },
  {
    id: 'css-box-shadow',
    path: '/color/box-shadow',
    name: t('Tạo box-shadow / border-radius CSS'),
    description: t('Bóng đổ nhiều lớp, bóng lõm, bo góc từng góc hoặc kiểu blob — chép CSS.'),
    category: 'Màu sắc',
    icon: <BorderStyleIcon />,
    keywords: [
      'box shadow generator', 'box-shadow', 'border radius generator', 'border-radius', 'blob', 'fancy border radius',
      'neumorphism', 'css shadow', 'inset', 'bóng đổ', 'bong do', 'bo góc', 'bo goc', 'đổ bóng css', 'do bong css',
    ],
    component: lazy(() => import('./ShadowRadiusPage.tsx')),
  },
  {
    id: 'http-status-codes',
    path: '/network/http-status',
    name: t('Tra cứu mã trạng thái HTTP'),
    description: t('Mọi mã HTTP 1xx–5xx kèm giải thích tiếng Việt và nguyên nhân thường gặp.'),
    category: 'Web & mạng',
    icon: <HttpIcon />,
    keywords: [
      'http status codes', 'http status', 'status code', '404', '500', '502', '503', '301', '403', '429', 'error code',
      'mã http', 'ma http', 'mã lỗi', 'ma loi', 'mã trạng thái', 'ma trang thai', 'lỗi 404', 'loi 404',
    ],
    component: lazy(() => import('./HttpStatusPage.tsx')),
  },
  {
    id: 'mime-types',
    path: '/network/mime-types',
    name: t('Tra cứu MIME type'),
    description: t('MIME type (Content-Type) theo đuôi file và ngược lại, kiểm tra file bất kỳ.'),
    category: 'Web & mạng',
    icon: <InsertDriveFileIcon />,
    keywords: [
      'mime type', 'mime types', 'content-type', 'media type', 'file extension', 'mime lookup', 'application/json',
      'đuôi file', 'duoi file', 'kiểu file', 'kieu file', 'tra cứu mime', 'tra cuu mime',
    ],
    component: lazy(() => import('./MimeTypesPage.tsx')),
  },
]
