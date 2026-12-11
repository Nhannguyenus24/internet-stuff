import type { ComponentType, LazyExoticComponent, ReactElement } from 'react'

/** Thứ tự nhóm trên menu và trang chủ. `category` của mỗi công cụ phải là một trong các tên này. */
export const CATEGORIES = [
  'PDF',
  'Hình ảnh',
  'Âm thanh & Video',
  'Chuyển đổi file',
  'JSON',
  'Mã nguồn',
  'Mã hoá & giải mã',
  'Văn bản',
  'Ngày & giờ',
  'Toán học',
  'Màu sắc',
  'QR & mã vạch',
  'Vị trí',
  'Web & mạng',
] as const

export type Category = (typeof CATEGORIES)[number]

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
