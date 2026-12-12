import { lazy } from 'react'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import CropIcon from '@mui/icons-material/Crop'
import DataObjectIcon from '@mui/icons-material/DataObject'
import DocumentScannerIcon from '@mui/icons-material/DocumentScanner'
import FlipIcon from '@mui/icons-material/Flip'
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary'
import ImageIcon from '@mui/icons-material/Image'
import PhotoSizeSelectLargeIcon from '@mui/icons-material/PhotoSizeSelectLarge'
import PolylineIcon from '@mui/icons-material/Polyline'
import WebAssetIcon from '@mui/icons-material/WebAsset'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'image-resize-crop',
    path: '/image/resize',
    name: t('Đổi kích thước / Cắt ảnh'),
    description: t('Kéo chọn vùng cắt, đổi kích thước theo px hoặc %.'),
    category: 'Hình ảnh',
    icon: <CropIcon />,
    keywords: ['resize', 'crop', 'cat anh', 'doi kich thuoc', 'thu nho'],
    component: lazy(() => import('./ResizeCropPage.tsx')),
  },
  {
    id: 'heic-to-jpg',
    path: '/image/heic-to-jpg',
    name: t('HEIC sang JPG'),
    description: t('Đổi ảnh iPhone (HEIC/HEIF) sang JPG, PNG, WebP ngay trên máy.'),
    category: 'Hình ảnh',
    icon: <PhotoLibraryIcon />,
    keywords: ['heic to jpg', 'heif', 'heic converter', 'iphone photo', 'anh iphone', 'doi heic', 'heic sang jpg', 'heic to png'],
    component: lazy(() => import('./HeicPage.tsx')),
  },
  {
    id: 'image-rotate-flip',
    path: '/image/rotate-flip',
    name: t('Xoay / lật ảnh'),
    description: t('Xoay 90°, 180°, lật ngang hoặc dọc — nhiều ảnh một lượt.'),
    category: 'Hình ảnh',
    icon: <FlipIcon />,
    keywords: ['rotate image', 'flip image', 'mirror', 'xoay anh', 'lat anh', 'soi guong', 'quay anh'],
    component: lazy(() => import('./RotateFlipPage.tsx')),
  },
  {
    id: 'image-ocr',
    path: '/image/ocr',
    name: t('Ảnh sang chữ (OCR)'),
    description: t('Nhận dạng chữ trong ảnh hoặc PDF scan, có tiếng Việt.'),
    category: 'Hình ảnh',
    icon: <DocumentScannerIcon />,
    keywords: ['ocr', 'image to text', 'pdf to text', 'extract text', 'tesseract', 'nhan dang chu', 'anh sang chu', 'lay chu tu anh', 'scan'],
    component: lazy(() => import('./OcrPage.tsx')),
  },
  {
    id: 'image-compress',
    path: '/image/compress',
    name: t('Nén ảnh'),
    description: t('Giảm dung lượng JPG, PNG, WebP — hàng loạt.'),
    category: 'Hình ảnh',
    icon: <PhotoSizeSelectLargeIcon />,
    keywords: ['compress', 'nen anh', 'giam dung luong', 'optimize'],
    component: lazy(() => import('./ImageCompressPage.tsx')),
  },
  {
    id: 'image-remove-bg',
    path: '/image/remove-bg',
    name: t('Xoá nền ảnh'),
    description: t('Tách chủ thể khỏi nền bằng AI chạy trên máy bạn.'),
    category: 'Hình ảnh',
    icon: <AutoFixHighIcon />,
    keywords: ['remove background', 'xoa nen', 'tach nen', 'transparent', 'trong suot'],
    component: lazy(() => import('./RemoveBgPage.tsx')),
  },
  {
    id: 'image-to-base64',
    path: '/image/to-base64',
    name: t('Ảnh sang Base64'),
    description: t('Lấy chuỗi Base64, data URI, mã CSS/HTML từ ảnh.'),
    category: 'Hình ảnh',
    icon: <DataObjectIcon />,
    keywords: ['image to base64', 'data uri', 'anh sang base64', 'encode'],
    component: lazy(() => import('./ImageToBase64Page.tsx')),
  },
  {
    id: 'image-from-base64',
    path: '/image/from-base64',
    name: t('Base64 sang ảnh'),
    description: t('Dán Base64 hoặc data URI, tải về JPG, PNG, WebP, ICO…'),
    category: 'Hình ảnh',
    icon: <ImageIcon />,
    keywords: ['base64 to image', 'decode', 'data uri', 'base64 sang anh', 'giai ma'],
    component: lazy(() => import('./Base64ToImagePage.tsx')),
  },
  {
    id: 'svg-optimize',
    path: '/image/svg-optimize',
    name: t('Tối ưu SVG'),
    description: t('Làm gọn mã SVG bằng SVGO, xem trước và so sánh.'),
    category: 'Hình ảnh',
    icon: <PolylineIcon />,
    keywords: ['svg optimizer', 'svgo', 'minify svg', 'toi uu svg', 'nen svg'],
    component: lazy(() => import('./SvgOptimizePage.tsx')),
  },
  {
    id: 'ico-generator',
    path: '/image/ico',
    name: t('Tạo file ICO'),
    description: t('Tạo favicon .ico nhiều kích thước từ một ảnh.'),
    category: 'Hình ảnh',
    icon: <WebAssetIcon />,
    keywords: ['ico generator', 'favicon', 'icon', 'tao ico', 'bieu tuong'],
    component: lazy(() => import('./IcoPage.tsx')),
  },
]
