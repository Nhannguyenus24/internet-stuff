import { lazy } from 'react'
import CallSplitIcon from '@mui/icons-material/CallSplit'
import EventIcon from '@mui/icons-material/Event'
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation'
import ScaleIcon from '@mui/icons-material/Scale'
import SchoolIcon from '@mui/icons-material/School'
import StorefrontIcon from '@mui/icons-material/Storefront'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'split-expenses',
    path: '/calc/split-expenses',
    name: t('Chia tiền nhóm'),
    description: t('Ai trả trước bao nhiêu, ai cần chuyển cho ai — gom lại còn ít lượt chuyển.'),
    category: 'Tài chính & sức khoẻ',
    icon: <CallSplitIcon />,
    keywords: ['split expenses', 'splitwise', 'who owes who', 'group trip', 'settle up', 'chia tien du lich', 'chia tien an', 'no nan', 'chia bill', 'chia tiền du lịch', 'share tiền'],
    component: lazy(() => import('./SplitExpensesPage.tsx')),
  },
  {
    id: 'unit-price',
    path: '/calc/unit-price',
    name: t('So sánh giá theo đơn vị'),
    description: t('Gói to hay gói nhỏ rẻ hơn? Quy về giá mỗi kg, lít hoặc cái để so sánh.'),
    category: 'Tài chính & sức khoẻ',
    icon: <ScaleIcon />,
    keywords: ['unit price', 'price per kg', 'price comparison', 'cheaper', 'gia moi kg', 'cai nao re hon', 'di sieu thi', 'so sanh gia', 'giá mỗi kg', 'đi siêu thị'],
    component: lazy(() => import('./UnitPricePage.tsx')),
  },
  {
    id: 'fuel-cost',
    path: '/calc/fuel-cost',
    name: t('Tính tiền xăng xe'),
    description: t('Chi phí xăng hoặc sạc điện cho một chuyến đi, chia đều cho cả nhóm.'),
    category: 'Tài chính & sức khoẻ',
    icon: <LocalGasStationIcon />,
    keywords: ['fuel cost', 'gas cost', 'trip cost', 'ev charging cost', 'l/100km', 'tien xang', 'chi phi di lai', 'xe dien', 'tiền xăng', 'chi phí chuyến đi'],
    component: lazy(() => import('./FuelCostPage.tsx')),
  },
  {
    id: 'profit-margin',
    path: '/calc/profit-margin',
    name: t('Tính giá bán & lợi nhuận'),
    description: t('Lãi bao nhiêu sau phí sàn, hoặc cần bán giá nào để đạt mức lãi mong muốn.'),
    category: 'Tài chính & sức khoẻ',
    icon: <StorefrontIcon />,
    keywords: ['profit margin', 'markup', 'selling price', 'break even', 'shopee', 'tiktok shop', 'lazada', 'tinh gia ban', 'loi nhuan', 'phi san', 'hoa von', 'lợi nhuận', 'phí sàn', 'bán hàng online'],
    component: lazy(() => import('./ProfitPage.tsx')),
  },
  {
    id: 'gpa-calculator',
    path: '/math/gpa',
    name: t('Tính điểm trung bình (GPA)'),
    description: t('Điểm trung bình theo tín chỉ hoặc hệ số, và cần thêm bao nhiêu điểm để đạt mục tiêu.'),
    category: 'Toán học',
    icon: <SchoolIcon />,
    keywords: ['gpa calculator', 'grade calculator', 'weighted average', 'final grade', 'diem trung binh mon', 'tin chi', 'he so', 'diem thi', 'điểm trung bình môn', 'tín chỉ', 'sinh viên'],
    component: lazy(() => import('./GpaPage.tsx')),
  },
  {
    id: 'date-countdown',
    path: '/datetime/countdown',
    name: t('Đếm ngược tới ngày'),
    description: t('Còn bao nhiêu ngày tới Tết, kỳ thi, đám cưới… — có link để gửi cho người khác.'),
    category: 'Ngày & giờ',
    icon: <EventIcon />,
    keywords: ['countdown', 'days until', 'event countdown', 'dem nguoc tet', 'con bao nhieu ngay nua den tet', 'dem nguoc ngay thi', 'đếm ngược Tết', 'còn bao nhiêu ngày nữa đến Tết'],
    component: lazy(() => import('./CountdownPage.tsx')),
  },
]
