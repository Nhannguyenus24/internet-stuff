import { lazy } from 'react'
import ContrastIcon from '@mui/icons-material/Contrast'
import CropIcon from '@mui/icons-material/Crop'
import DifferenceIcon from '@mui/icons-material/Difference'
import DocumentScannerIcon from '@mui/icons-material/DocumentScanner'
import EditNoteIcon from '@mui/icons-material/EditNote'
import HideSourceIcon from '@mui/icons-material/HideSource'
import ViewModuleIcon from '@mui/icons-material/ViewModule'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'pdf-organize',
    path: '/pdf/organize',
    name: t('Sắp xếp trang PDF'),
    description: t('Kéo thả đổi thứ tự, xoay, xoá, nhân đôi trang, chèn trang trắng hoặc trang từ PDF khác.'),
    category: 'PDF',
    icon: <ViewModuleIcon />,
    keywords: [
      'organize pdf', 'reorder pdf pages', 'rearrange pdf', 'sort pdf pages', 'delete pdf pages', 'insert blank page',
      'sap xep trang pdf', 'doi thu tu trang', 'xoa trang pdf', 'chen trang trang', 'sắp xếp trang pdf', 'đổi thứ tự trang',
    ],
    component: lazy(() => import('./OrganizePdfPage.tsx')),
  },
  {
    id: 'pdf-ocr',
    path: '/pdf/ocr',
    name: t('OCR PDF — nhận dạng chữ'),
    description: t('Biến PDF scan thành PDF tìm kiếm, chép chữ được; hỗ trợ tiếng Việt.'),
    category: 'PDF',
    icon: <DocumentScannerIcon />,
    keywords: [
      'ocr pdf', 'searchable pdf', 'scanned pdf', 'pdf text recognition', 'tesseract', 'make pdf searchable',
      'nhan dang chu pdf', 'pdf scan', 'tim kiem pdf', 'nhận dạng chữ pdf', 'quét pdf',
    ],
    component: lazy(() => import('./OcrPdfPage.tsx')),
  },
  {
    id: 'pdf-crop',
    path: '/pdf/crop',
    name: t('Cắt lề PDF'),
    description: t('Cắt bớt lề trang PDF bằng khung kéo thả hoặc tự cắt hết lề trắng.'),
    category: 'PDF',
    icon: <CropIcon />,
    keywords: [
      'crop pdf', 'trim pdf', 'pdf margins', 'remove white margins', 'cropbox',
      'cat le pdf', 'cat trang pdf', 'xoa le trang', 'cắt lề pdf', 'cắt trang pdf',
    ],
    component: lazy(() => import('./CropPdfPage.tsx')),
  },
  {
    id: 'pdf-grayscale',
    path: '/pdf/grayscale',
    name: t('PDF sang trắng đen'),
    description: t('Chuyển mọi chữ, hình và ảnh trong PDF sang thang xám để in tiết kiệm mực.'),
    category: 'PDF',
    icon: <ContrastIcon />,
    keywords: [
      'grayscale pdf', 'black and white pdf', 'pdf to grayscale', 'remove color pdf', 'monochrome pdf',
      'pdf trang den', 'chuyen pdf sang den trang', 'thang xam', 'pdf trắng đen', 'chuyển pdf sang đen trắng',
    ],
    component: lazy(() => import('./GrayscalePdfPage.tsx')),
  },
  {
    id: 'pdf-redact',
    path: '/pdf/redact',
    name: t('Che thông tin PDF'),
    description: t('Bôi đen và xoá thật thông tin nhạy cảm trong PDF — vẽ khung hoặc tìm chữ.'),
    category: 'PDF',
    icon: <HideSourceIcon />,
    keywords: [
      'redact pdf', 'black out pdf', 'censor pdf', 'hide text pdf', 'remove sensitive information',
      'che thong tin pdf', 'boi den pdf', 'an thong tin', 'che thông tin pdf', 'bôi đen pdf', 'ẩn thông tin',
    ],
    component: lazy(() => import('./RedactPdfPage.tsx')),
  },
  {
    id: 'pdf-metadata',
    path: '/pdf/metadata',
    name: t('Sửa thông tin PDF'),
    description: t('Xem, sửa tiêu đề, tác giả, từ khoá, ngày tạo của PDF hoặc xoá sạch metadata.'),
    category: 'PDF',
    icon: <EditNoteIcon />,
    keywords: [
      'pdf metadata', 'edit pdf properties', 'pdf title author', 'remove pdf metadata', 'pdf info',
      'sua thong tin pdf', 'metadata pdf', 'tieu de pdf', 'tac gia pdf', 'sửa thông tin pdf', 'xoá metadata',
    ],
    component: lazy(() => import('./MetadataPdfPage.tsx')),
  },
  {
    id: 'pdf-compare',
    path: '/pdf/compare',
    name: t('So sánh PDF'),
    description: t('Tìm chỗ khác nhau giữa hai PDF: so chữ từng trang và so hình ảnh.'),
    category: 'PDF',
    icon: <DifferenceIcon />,
    keywords: [
      'compare pdf', 'pdf diff', 'difference between two pdf', 'pdf comparison', 'compare documents',
      'so sanh pdf', 'so sanh hai file pdf', 'tim cho khac nhau', 'so sánh pdf', 'so sánh hai file',
    ],
    component: lazy(() => import('./ComparePdfPage.tsx')),
  },
]
