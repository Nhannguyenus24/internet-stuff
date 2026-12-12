/** Các phép tính thuần (không phụ thuộc React) cho nhóm "Tài chính & sức khoẻ". */

// ───────────────────────────── BMI / BMR ─────────────────────────────

export interface BmiBand {
  /** Cận dưới (bao gồm) */
  from: number
  key: 'under' | 'normal' | 'over' | 'obese1' | 'obese2' | 'obese3'
}

/** Phân loại của WHO cho người trưởng thành. */
export const WHO_BANDS: BmiBand[] = [
  { from: 0, key: 'under' },
  { from: 18.5, key: 'normal' },
  { from: 25, key: 'over' },
  { from: 30, key: 'obese1' },
  { from: 35, key: 'obese2' },
  { from: 40, key: 'obese3' },
]

/**
 * Ngưỡng cho người châu Á (WHO Western Pacific / IDI & WPRO 2000), được Bộ Y tế Việt Nam dùng:
 * 23 = thừa cân, 25 = béo phì độ I, 30 = béo phì độ II.
 */
export const ASIAN_BANDS: BmiBand[] = [
  { from: 0, key: 'under' },
  { from: 18.5, key: 'normal' },
  { from: 23, key: 'over' },
  { from: 25, key: 'obese1' },
  { from: 30, key: 'obese2' },
]

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2

export function bandOf(value: number, bands: BmiBand[]): BmiBand {
  let found = bands[0]
  for (const b of bands) if (value >= b.from) found = b
  return found
}

/** Khoảng cân nặng (kg) ứng với BMI "bình thường" theo bảng phân loại cho trước. */
export function healthyRange(cm: number, bands: BmiBand[]): [number, number] {
  const i = bands.findIndex((b) => b.key === 'normal')
  const h2 = (cm / 100) ** 2
  return [bands[i].from * h2, bands[i + 1].from * h2]
}

export const LB_PER_KG = 2.2046226218
export const CM_PER_IN = 2.54

/** Chuyển hoá cơ bản theo Mifflin-St Jeor (kcal/ngày). */
export function bmrMifflin(kg: number, cm: number, age: number, sex: 'male' | 'female'): number {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161)
}

/** Hệ số vận động thường dùng cho TDEE. */
export const ACTIVITY_FACTORS = [1.2, 1.375, 1.55, 1.725, 1.9] as const

// ───────────────────────────── Khoản vay ─────────────────────────────

export interface LoanRow {
  period: number
  payment: number
  principal: number
  interest: number
  balance: number
}

export type LoanMethod = 'annuity' | 'declining'

/** Tiền trả mỗi kỳ cố định (gốc + lãi đều nhau). `rate` là lãi suất mỗi kỳ (0.01 = 1%). */
export function annuityPayment(amount: number, rate: number, periods: number): number {
  if (periods <= 0) return NaN
  if (rate === 0) return amount / periods
  return (amount * rate) / (1 - (1 + rate) ** -periods)
}

/**
 * Lịch trả nợ theo tháng.
 *  - annuity: trả đều mỗi tháng (gốc + lãi cố định).
 *  - declining: gốc chia đều, lãi tính trên dư nợ giảm dần (cách phổ biến ở ngân hàng Việt Nam).
 */
export function loanSchedule(amount: number, annualRatePct: number, months: number, method: LoanMethod): LoanRow[] {
  const r = annualRatePct / 100 / 12
  const rows: LoanRow[] = []
  let balance = amount
  const fixed = annuityPayment(amount, r, months)
  for (let k = 1; k <= months; k++) {
    const interest = balance * r
    let principal = method === 'annuity' ? fixed - interest : amount / months
    if (k === months) principal = balance // khử sai số làm tròn ở kỳ cuối
    balance -= principal
    rows.push({ period: k, payment: principal + interest, principal, interest, balance: Math.max(0, balance) })
  }
  return rows
}

// ───────────────────────────── Lãi kép ─────────────────────────────

export interface GrowthRow {
  year: number
  /** Tổng tiền đã bỏ vào (gốc ban đầu + góp thêm) tính đến cuối năm */
  contributed: number
  /** Lãi phát sinh trong năm */
  interest: number
  balance: number
}

/**
 * Tiết kiệm có lãi kép: số dư ban đầu `principal`, góp thêm `monthly` vào cuối mỗi tháng,
 * lãi suất năm `annualRatePct`, nhập lãi `perYear` lần mỗi năm (1, 2, 4, 12, 365).
 * Lãi được quy về lãi suất tương đương theo tháng: (1 + r/n)^(n/12) − 1.
 */
export function compoundGrowth(
  principal: number,
  monthly: number,
  annualRatePct: number,
  years: number,
  perYear: number,
): GrowthRow[] {
  const r = annualRatePct / 100
  const monthlyRate = (1 + r / perYear) ** (perYear / 12) - 1
  const rows: GrowthRow[] = []
  let balance = principal
  let contributed = principal
  const months = Math.round(years * 12)
  let yearInterest = 0
  for (let m = 1; m <= months; m++) {
    const interest = balance * monthlyRate
    yearInterest += interest
    balance += interest + monthly
    contributed += monthly
    if (m % 12 === 0 || m === months) {
      rows.push({ year: Math.ceil(m / 12), contributed, interest: yearInterest, balance })
      yearInterest = 0
    }
  }
  return rows
}

// ───────────────────────────── Giảm giá ─────────────────────────────

/** Áp các mức giảm % nối tiếp nhau (giảm 20% rồi giảm tiếp 10% ≠ giảm 30%). */
export function stackDiscounts(price: number, percents: number[]): number {
  return percents.reduce((p, d) => p * (1 - d / 100), price)
}

// ───────────────────────── Lương gross ↔ net (Việt Nam) ─────────────────────────

/**
 * Quy định áp dụng (đối chiếu tháng 12/2026):
 *  - Biểu thuế lũy tiến 5 bậc (5/10/20/30/35%) cho thu nhập từ tiền lương, tiền công — Điều 9 Luật Thuế TNCN
 *    số 109/2025/QH15, áp dụng từ kỳ tính thuế năm 2026.
 *  - Giảm trừ gia cảnh 15,5 triệu/tháng cho bản thân, 6,2 triệu/tháng cho mỗi người phụ thuộc —
 *    Nghị quyết 110/2025/UBTVQH15, áp dụng từ kỳ tính thuế năm 2026.
 *  - Người lao động đóng BHXH 8%, BHYT 1,5%, BHTN 1%; doanh nghiệp đóng BHXH 17,5% (kể cả TNLĐ-BNN 0,5%),
 *    BHYT 3%, BHTN 1% — Luật BHXH 2024, Luật Việc làm.
 *  - Trần đóng BHXH, BHYT = 20 × lương cơ sở; lương cơ sở 2.530.000 đ từ 01/7/2026 (Nghị định 161/2026/NĐ-CP)
 *    → trần 50,6 triệu.
 *  - Trần đóng BHTN = 20 × lương tối thiểu vùng; lương tối thiểu vùng từ 01/01/2026 theo Nghị định 293/2025/NĐ-CP:
 *    vùng I 5.310.000, vùng II 4.730.000, vùng III 4.140.000, vùng IV 3.700.000.
 * Nguồn tham khảo: thuvienphapluat.vn, forvismazars.com (bản tin Luật 109/2025/QH15), vnen.vn, bhxhdientu.vn.
 * Mọi con số đều sửa được trên giao diện để cập nhật khi quy định thay đổi.
 */
export const VN_RULES = {
  personalDeduction: 15_500_000,
  dependantDeduction: 6_200_000,
  baseSalary: 2_530_000,
  regionMin: [5_310_000, 4_730_000, 4_140_000, 3_700_000] as const,
  employee: { social: 8, health: 1.5, unemployment: 1 },
  employer: { social: 17.5, health: 3, unemployment: 1 },
  capMultiple: 20,
  /** [cận trên của bậc (đ/tháng), thuế suất %] */
  brackets: [
    [10_000_000, 5],
    [30_000_000, 10],
    [60_000_000, 20],
    [100_000_000, 30],
    [Infinity, 35],
  ] as [number, number][],
}

export interface SalaryInput {
  gross: number
  /** Lương đóng bảo hiểm; null = bằng lương gross */
  insuranceSalary: number | null
  region: 0 | 1 | 2 | 3
  dependants: number
  /** Các khoản thu nhập không chịu thuế đã nằm trong lương gross (vd. tiền ăn trưa trong mức cho phép) */
  taxExempt: number
  baseSalary: number
  regionMin: number[]
  personalDeduction: number
  dependantDeduction: number
  employee: { social: number; health: number; unemployment: number }
}

export interface BracketPart {
  from: number
  to: number
  rate: number
  taxed: number
  tax: number
}

export interface SalaryResult {
  gross: number
  social: number
  health: number
  unemployment: number
  insurance: number
  deductions: number
  taxable: number
  tax: number
  net: number
  parts: BracketPart[]
  /** Lương đóng bảo hiểm sau khi áp trần */
  socialBase: number
  unemploymentBase: number
  /** Chi phí doanh nghiệp bỏ ra = gross + phần doanh nghiệp đóng bảo hiểm */
  employerInsurance: number
}

export function progressiveTax(taxable: number, brackets = VN_RULES.brackets): { tax: number; parts: BracketPart[] } {
  const parts: BracketPart[] = []
  let tax = 0
  let from = 0
  for (const [to, rate] of brackets) {
    if (taxable <= from) break
    const taxed = Math.min(taxable, to) - from
    const t = (taxed * rate) / 100
    parts.push({ from, to, rate, taxed, tax: t })
    tax += t
    from = to
  }
  return { tax, parts }
}

export function grossToNet(i: SalaryInput): SalaryResult {
  const insSalary = i.insuranceSalary ?? i.gross
  const cap = VN_RULES.capMultiple
  const socialBase = Math.min(insSalary, cap * i.baseSalary)
  const unemploymentBase = Math.min(insSalary, cap * i.regionMin[i.region])
  const social = (socialBase * i.employee.social) / 100
  const health = (socialBase * i.employee.health) / 100
  const unemployment = (unemploymentBase * i.employee.unemployment) / 100
  const insurance = social + health + unemployment
  const deductions = i.personalDeduction + i.dependants * i.dependantDeduction
  const taxable = Math.max(0, i.gross - insurance - i.taxExempt - deductions)
  const { tax, parts } = progressiveTax(taxable)
  const er = VN_RULES.employer
  const employerInsurance = (socialBase * (er.social + er.health)) / 100 + (unemploymentBase * er.unemployment) / 100
  return {
    gross: i.gross,
    social,
    health,
    unemployment,
    insurance,
    deductions,
    taxable,
    tax,
    net: i.gross - insurance - tax,
    parts,
    socialBase,
    unemploymentBase,
    employerInsurance,
  }
}

/** Tìm lương gross cho ra đúng lương net mong muốn (net tăng đơn điệu theo gross → chia đôi). */
export function netToGross(net: number, rest: Omit<SalaryInput, 'gross'>): SalaryResult {
  let lo = net
  let hi = net * 2 + 1
  while (grossToNet({ ...rest, gross: hi }).net < net) hi *= 2
  for (let k = 0; k < 100 && hi - lo > 0.01; k++) {
    const mid = (lo + hi) / 2
    if (grossToNet({ ...rest, gross: mid }).net < net) lo = mid
    else hi = mid
  }
  return grossToNet({ ...rest, gross: Math.round(hi) })
}
