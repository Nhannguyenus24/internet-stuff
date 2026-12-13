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
  'Trò chơi',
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
  'Trò chơi': t('Trò chơi'),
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
  component: LazyExoticComponent<ComponentType>
}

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
