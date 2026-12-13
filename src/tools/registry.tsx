import { lazy } from 'react'
import CompressIcon from '@mui/icons-material/Compress'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import { CATEGORIES, CATEGORY_LABELS, type ToolDef } from './types.ts'
import { tools as pdfTools } from './pdf/index.tsx'
import { tools as imageTools } from './image/index.tsx'
import { tools as mediaTools } from './media/index.tsx'
import { tools as docsTools } from './docs/index.tsx'
import { tools as dataConvertTools } from './data-convert/index.tsx'
import { tools as jsonTools } from './json/index.tsx'
import { tools as codeTools } from './code/index.tsx'
import { tools as codegenTools } from './codegen/index.tsx'
import { tools as encodeTools } from './encode/index.tsx'
import { tools as textTools } from './text/index.tsx'
import { tools as datetimeTools } from './datetime/index.tsx'
import { tools as mathTools } from './math/index.tsx'
import { tools as colorTools } from './color/index.tsx'
import { tools as qrTools } from './qr/index.tsx'
import { tools as locationTools } from './location/index.tsx'
import { tools as networkTools } from './network/index.tsx'
import { tools as deviceTools } from './device/index.tsx'
import { tools as typingTools } from './typing/index.tsx'
import { tools as randomTools } from './random/index.tsx'
import { tools as timerTools } from './timer/index.tsx'
import { tools as speedtestTools } from './speedtest/index.tsx'
import { tools as financeTools } from './finance/index.tsx'
import { tools as pdfEditTools } from './pdf-edit/index.tsx'
import { tools as pdfSecureTools } from './pdf-secure/index.tsx'
import { tools as enhanceTools } from './enhance/index.tsx'
import { tools as writingTools } from './writing/index.tsx'
import { tools as ideTools } from './ide/index.tsx'
import { tools as vietqrTools } from './vietqr/index.tsx'
import { tools as vnCalcTools } from './vn-calc/index.tsx'
import { tools as imageStudioTools } from './image-studio/index.tsx'
import { tools as cryptoTools } from './crypto/index.tsx'
import { tools as imageMoreTools } from './image-more/index.tsx'
import { tools as datetimeExtraTools } from './datetime-extra/index.tsx'
import { tools as textExtraTools } from './text-extra/index.tsx'
import { tools as pdfMoreTools } from './pdf-more/index.tsx'
import { tools as mediaMoreTools } from './media-more/index.tsx'
import { tools as devMoreTools } from './dev-more/index.tsx'
import { tools as gamesGridTools } from './games-grid/index.tsx'
import { tools as networkMoreTools } from './network-more/index.tsx'
import { tools as deviceMoreTools } from './device-more/index.tsx'
import { tools as gamesAbstractTools } from './games-abstract/index.tsx'
import { tools as gamesDiceTools } from './games-dice/index.tsx'
import { tools as gamesLatinTools } from './games-latin/index.tsx'
import { tools as gamesPathTools } from './games-path/index.tsx'
import { t } from '../i18n/index.ts'

export type { ToolDef }

/**
 * Thêm công cụ mới: viết trang trong src/tools/<nhóm>/ rồi khai báo trong index.tsx của nhóm đó.
 * Menu, trang chủ, tìm kiếm và route tự cập nhật.
 */
const all: ToolDef[] = [
  {
    id: 'pdf-compress',
    path: '/pdf/compress',
    name: t('Nén PDF'),
    description: t('Giảm dung lượng PDF, giữ nguyên chữ và vector.'),
    category: 'PDF',
    icon: <CompressIcon />,
    keywords: ['compress', 'giam dung luong', 'nen pdf'],
    component: lazy(() => import('./pdf-compress/PdfCompressPage.tsx')),
  },
  ...pdfTools,
  {
    id: 'image-convert',
    path: '/image/convert',
    name: t('Đổi định dạng ảnh'),
    description: t('Chuyển ảnh sang JPG, PNG, WebP — hàng loạt.'),
    category: 'Hình ảnh',
    icon: <SwapHorizIcon />,
    keywords: ['convert', 'jpg', 'png', 'webp', 'doi dinh dang anh'],
    component: lazy(() => import('./image-convert/ImageConvertPage.tsx')),
  },
  ...imageTools,
  ...mediaTools,
  ...docsTools,
  ...dataConvertTools,
  ...jsonTools,
  ...codeTools,
  ...ideTools,
  ...codegenTools,
  ...encodeTools,
  ...textTools,
  ...datetimeTools,
  ...mathTools,
  ...colorTools,
  ...qrTools,
  ...locationTools,
  ...networkTools,
  ...deviceTools,
  ...typingTools,
  ...randomTools,
  ...timerTools,
  ...speedtestTools,
  ...financeTools,
  ...pdfEditTools,
  ...pdfSecureTools,
  ...enhanceTools,
  ...writingTools,
  ...vietqrTools,
  ...vnCalcTools,
  ...imageStudioTools,
  ...cryptoTools,
  ...imageMoreTools,
  ...datetimeExtraTools,
  ...textExtraTools,
  ...pdfMoreTools,
  ...mediaMoreTools,
  ...devMoreTools,
  ...gamesGridTools,
  ...networkMoreTools,
  ...deviceMoreTools,
  ...gamesAbstractTools,
  ...gamesDiceTools,
  ...gamesLatinTools,
  ...gamesPathTools,
]

export const tools: ToolDef[] = CATEGORIES.flatMap((c) => all.filter((t) => t.category === c))

export const toolsByCategory = CATEGORIES.map((category) => ({
  category,
  tools: tools.filter((t) => t.category === category),
})).filter((g) => g.tools.length > 0)

/** Bỏ dấu tiếng Việt + viết thường, để tìm kiếm không phân biệt dấu. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

export function searchTools(query: string): ToolDef[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return tools
  return tools.filter((tool) => {
    const hay = normalize([tool.name, tool.description, CATEGORY_LABELS[tool.category], tool.category, ...(tool.keywords ?? [])].join(' '))
    return words.every((w) => hay.includes(w))
  })
}
