import type { ComponentType, LazyExoticComponent, ReactElement } from 'react'
import { t } from '../i18n/index.ts'

/** Thứ tự nhóm trên menu và trang chủ. `category` của mỗi công cụ phải là một trong các tên này. */
export const CATEGORIES = [
  'PDF',
  'Hình ảnh',
  'Âm thanh & Video',
  'Chuyển đổi file',
  'JSON',
  'Mã nguồn',
  'Lập trình',
  'Mã hoá & giải mã',
  'Văn bản',
  'Gõ phím',
  'Ngày & giờ',
  'Toán học',
  'Tài chính & sức khoẻ',
  'Ngẫu nhiên',
  'Màu sắc',
  'QR & mã vạch',
  'Vị trí',
  'Web & mạng',
  'Thiết bị',
] as const

export type Category = (typeof CATEGORIES)[number]

/** Tên nhóm theo ngôn ngữ đang dùng (tên trong CATEGORIES là mã định danh, không đem hiển thị trực tiếp). */
export const CATEGORY_LABELS: Record<Category, string> = {
  PDF: t('PDF'),
  'Hình ảnh': t('Hình ảnh'),
  'Âm thanh & Video': t('Âm thanh & Video'),
  'Chuyển đổi file': t('Chuyển đổi file'),
  JSON: t('JSON'),
  'Mã nguồn': t('Mã nguồn'),
  'Lập trình': t('Lập trình'),
  'Mã hoá & giải mã': t('Mã hoá & giải mã'),
  'Văn bản': t('Văn bản'),
  'Gõ phím': t('Gõ phím'),
  'Ngày & giờ': t('Ngày & giờ'),
  'Toán học': t('Toán học'),
  'Tài chính & sức khoẻ': t('Tài chính & sức khoẻ'),
  'Ngẫu nhiên': t('Ngẫu nhiên'),
  'Màu sắc': t('Màu sắc'),
  'QR & mã vạch': t('QR & mã vạch'),
  'Vị trí': t('Vị trí'),
  'Web & mạng': t('Web & mạng'),
  'Thiết bị': t('Thiết bị'),
}

export interface ToolDef {
  /** Duy nhất toàn app, kebab-case */
  id: string
  /** Đường dẫn route, vd "/json/format" */
  path: string
  name: string
  /** Một câu ngắn hiện trên thẻ ở trang chủ */
  description: string
  category: Category
  icon: ReactElement
  /** Từ khoá thêm cho ô tìm kiếm (không dấu, tiếng Anh…) */
  keywords?: string[]
  /** Công cụ gửi dữ liệu người dùng nhập (hoặc kết nối) ra ngoài: tiêu đề/mô tả trang không được hứa "dữ liệu không rời khỏi máy". */
  online?: boolean
  component: LazyExoticComponent<ComponentType>
}

/** Phần cuối địa chỉ trang riêng của mỗi nhóm (`/tools/<mã>`): tiếng Anh, cố định — đổi là mất thứ hạng tìm kiếm. */
export const CATEGORY_IDS: Record<Category, string> = {
  PDF: 'pdf',
  'Hình ảnh': 'images',
  'Âm thanh & Video': 'audio-video',
  'Chuyển đổi file': 'file-converters',
  JSON: 'json',
  'Mã nguồn': 'code',
  'Lập trình': 'programming',
  'Mã hoá & giải mã': 'encode-decode',
  'Văn bản': 'text',
  'Gõ phím': 'typing',
  'Ngày & giờ': 'date-time',
  'Toán học': 'math',
  'Tài chính & sức khoẻ': 'finance-health',
  'Ngẫu nhiên': 'random',
  'Màu sắc': 'color',
  'QR & mã vạch': 'qr-barcode',
  'Vị trí': 'location',
  'Web & mạng': 'web-network',
  'Thiết bị': 'device-tests',
}

/** Địa chỉ trang riêng của nhóm (chưa có tiền tố ngôn ngữ), vd `/tools/images`. */
export const categoryPath = (category: Category): string => `/tools/${CATEGORY_IDS[category]}`

/** Nhóm có trang riêng ở địa chỉ này (chưa có tiền tố ngôn ngữ), nếu có. */
export const categoryAt = (pathname: string): Category | undefined =>
  CATEGORIES.find((c) => categoryPath(c) === pathname.replace(/\/+$/, ''))

/** Mã nhóm dùng làm neo trên trang chủ (`/#hinh-anh`): bỏ dấu, chữ thường, nối bằng gạch ngang. */
export function categorySlug(category: Category): string {
  return category
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
