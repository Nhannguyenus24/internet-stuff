import { lazy } from 'react'
import AccountBalanceIcon from '@mui/icons-material/AccountBalance'
import LocalOfferIcon from '@mui/icons-material/LocalOffer'
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight'
import PaymentsIcon from '@mui/icons-material/Payments'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import SavingsIcon from '@mui/icons-material/Savings'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

const category = 'Tài chính & sức khoẻ' as const

export const tools: ToolDef[] = [
  {
    id: 'salary-gross-net',
    path: '/calc/salary-vn',
    name: t('Lương gross ↔ net'),
    description: t('Tính lương thực nhận, BHXH và thuế TNCN theo quy định Việt Nam 2026.'),
    category,
    icon: <PaymentsIcon />,
    keywords: [
      'gross to net', 'net to gross', 'salary calculator vietnam', 'personal income tax', 'pit',
      'tinh luong gross net', 'luong thuc nhan', 'thue tncn', 'thue thu nhap ca nhan', 'bhxh', 'giam tru gia canh',
      'tính lương', 'thuế thu nhập cá nhân',
    ],
    component: lazy(() => import('./SalaryPage.tsx')),
  },
  {
    id: 'loan-calculator',
    path: '/calc/loan',
    name: t('Tính lãi vay & trả góp'),
    description: t('Trả hằng tháng, tổng lãi và lịch trả nợ — dư nợ giảm dần hoặc trả đều.'),
    category,
    icon: <AccountBalanceIcon />,
    keywords: [
      'loan calculator', 'mortgage calculator', 'amortization', 'installment', 'emi',
      'tinh lai vay', 'tra gop', 'vay ngan hang', 'du no giam dan', 'vay mua nha', 'lịch trả nợ', 'trả góp',
    ],
    component: lazy(() => import('./LoanPage.tsx')),
  },
  {
    id: 'compound-interest',
    path: '/calc/compound-interest',
    name: t('Tính lãi kép & tiết kiệm'),
    description: t('Gửi ban đầu + góp hằng tháng sẽ thành bao nhiêu sau nhiều năm, có biểu đồ.'),
    category,
    icon: <SavingsIcon />,
    keywords: [
      'compound interest', 'savings calculator', 'investment calculator', 'interest',
      'lai kep', 'tinh lai tiet kiem', 'gui tiet kiem', 'lãi kép', 'tiết kiệm',
    ],
    component: lazy(() => import('./CompoundPage.tsx')),
  },
  {
    id: 'bmi-calculator',
    path: '/calc/bmi',
    name: t('Tính BMI & calo'),
    description: t('Chỉ số BMI chuẩn WHO và châu Á, cân nặng lý tưởng, BMR và calo mỗi ngày.'),
    category,
    icon: <MonitorWeightIcon />,
    keywords: [
      'bmi calculator', 'body mass index', 'bmr', 'tdee', 'calorie calculator', 'ideal weight',
      'chi so bmi', 'tinh bmi', 'can nang ly tuong', 'calo', 'chỉ số khối cơ thể', 'cân nặng',
    ],
    component: lazy(() => import('./BmiPage.tsx')),
  },
  {
    id: 'discount-calculator',
    path: '/calc/discount',
    name: t('Tính giá sau giảm giá'),
    description: t('Giá sau khi giảm, giảm chồng nhiều lần, tiền tiết kiệm và VAT.'),
    category,
    icon: <LocalOfferIcon />,
    keywords: [
      'discount calculator', 'sale price', 'percent off', 'vat calculator',
      'tinh giam gia', 'gia sau giam', 'khuyen mai', 'sale', 'thue vat', 'giảm giá',
    ],
    component: lazy(() => import('./DiscountPage.tsx')),
  },
  {
    id: 'tip-calculator',
    path: '/calc/tip',
    name: t('Tính tiền tip & chia hoá đơn'),
    description: t('Cộng tip theo % và chia đều hoá đơn cho cả nhóm.'),
    category,
    icon: <ReceiptLongIcon />,
    keywords: [
      'tip calculator', 'split bill', 'bill splitter', 'gratuity',
      'chia tien', 'chia hoa don', 'tien tip', 'tính tiền boa', 'chia tiền',
    ],
    component: lazy(() => import('./TipPage.tsx')),
  },
]
