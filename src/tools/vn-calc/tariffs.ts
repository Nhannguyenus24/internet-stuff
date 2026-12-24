/**
 * Biểu giá điện, nước sinh hoạt — sửa ở đây khi có quyết định giá mới.
 * Mọi đơn giá tính bằng đồng, CHƯA gồm thuế GTGT.
 */

export interface Tier {
  /** Số đơn vị (kWh / m³) của bậc cho MỘT hộ hoặc MỘT người; Infinity = phần còn lại */
  size: number
  price: number
}

export interface TierLine {
  index: number
  from: number
  to: number
  qty: number
  price: number
  amount: number
}

/**
 * Chia lượng dùng theo bậc. `scale` = số hộ / số người: định mức mỗi bậc nhân lên tương ứng.
 * Thành tiền mỗi bậc làm tròn tới đồng như hoá đơn.
 */
export function splitTiers(usage: number, tiers: Tier[], scale = 1): TierLine[] {
  const lines: TierLine[] = []
  let from = 0
  tiers.forEach((tier, index) => {
    const cap = tier.size === Infinity ? Infinity : tier.size * scale
    const to = from + cap
    const qty = Math.max(0, Math.min(usage, to) - from)
    lines.push({ index, from, to, qty, price: tier.price, amount: Math.round(qty * tier.price) })
    from = to
  })
  return lines
}

// ---------------------------------------------------------------- Điện

export interface ElectricityTariff {
  id: string
  /** Văn bản quy định */
  decision: string
  /** Ngày bắt đầu áp dụng, ISO */
  from: string
  /** Ngày hết áp dụng (nếu đã có biểu giá mới) */
  to?: string
  tiers: Tier[]
}

/** Giá bán lẻ điện sinh hoạt bậc thang (EVN), đ/kWh chưa VAT. Mới nhất đứng đầu. */
export const ELECTRICITY_TARIFFS: ElectricityTariff[] = [
  {
    id: '2026-11',
    decision: 'QĐ 2892/QĐ-BCT (31/10/2026)',
    from: '2026-11-01',
    tiers: [
      { size: 100, price: 1901 },
      { size: 100, price: 2289 },
      { size: 200, price: 2894 },
      { size: 300, price: 3456 },
      { size: Infinity, price: 3844 },
    ],
  },
  {
    id: '2025-05',
    decision: 'QĐ 1279/QĐ-BCT (09/05/2025)',
    from: '2025-05-10',
    to: '2026-10-31',
    tiers: [
      { size: 50, price: 1984 },
      { size: 50, price: 2050 },
      { size: 100, price: 2380 },
      { size: 100, price: 2998 },
      { size: 100, price: 3350 },
      { size: Infinity, price: 3460 },
    ],
  },
]

/** Ngày cuối được giảm thuế GTGT 10% → 8% (Nghị quyết 204/2025/QH15). Có văn bản gia hạn thì sửa ngày ở đây. */
export const VAT_CUT_UNTIL = '2026-12-31'

/** Mức thuế chọn sẵn cho một ngày (YYYY-MM-DD, mặc định hôm nay theo giờ máy): 8% khi còn giảm thuế, sau đó 10%. */
export function defaultVat(date?: string): 8 | 10 {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = date ?? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return day <= VAT_CUT_UNTIL ? 8 : 10
}

/** Thuế GTGT tiền điện: 8% khi đang áp dụng giảm thuế (Nghị quyết 204/2025/QH15, tới hết 31/12/2026), bình thường 10%. */
export const ELECTRICITY_VAT = [8, 10] as const

// ---------------------------------------------------------------- Nước

export type WaterCity = 'hn' | 'hcm'

export interface WaterTariff {
  city: WaterCity
  decision: string
  from: string
  /** Định mức tính theo hộ (Hà Nội) hay theo người (TP.HCM) */
  per: 'household' | 'person'
  tiers: Tier[]
  /** Hộ nghèo / cận nghèo / gia đình chính sách: giá ưu đãi cho bậc 1 (nếu có) */
  poorFirstTier?: number
  vat: number
  /** Phí / giá dịch vụ thoát nước, % trên tiền nước chưa VAT */
  wastewater: { kind: 'fee' | 'service'; percent: number; decision: string }
}

export const WATER_TARIFFS: Record<WaterCity, WaterTariff> = {
  hn: {
    city: 'hn',
    decision: 'QĐ 3541/QĐ-UBND (UBND TP. Hà Nội, 2023)',
    from: '2024-01-01',
    per: 'household',
    tiers: [
      { size: 10, price: 8500 },
      { size: 10, price: 9900 },
      { size: 10, price: 16000 },
      { size: Infinity, price: 27000 },
    ],
    poorFirstTier: 5973,
    vat: 5,
    // Phí bảo vệ môi trường đối với nước thải sinh hoạt: 10% giá nước sạch chưa VAT, không chịu VAT
    wastewater: { kind: 'fee', percent: 10, decision: 'NĐ 346/2025/NĐ-CP' },
  },
  hcm: {
    city: 'hcm',
    decision: 'QĐ 25/2019/QĐ-UBND (UBND TP.HCM)',
    from: '2022-01-01',
    per: 'person',
    tiers: [
      { size: 4, price: 6700 },
      { size: 2, price: 12900 },
      { size: Infinity, price: 14400 },
    ],
    vat: 5,
    // Giá dịch vụ thoát nước và xử lý nước thải: 30% giá nước sạch chưa VAT (bước cuối lộ trình 2022–2025), chịu VAT
    wastewater: { kind: 'service', percent: 30, decision: 'UBND TP.HCM, 2022–2025' },
  },
}

/** Thuế GTGT trên giá dịch vụ thoát nước (TP.HCM): 8% trong thời gian giảm thuế, bình thường 10%. */
export const WASTEWATER_VAT = [8, 10] as const

export interface WaterBill {
  lines: TierLine[]
  water: number
  vat: number
  wastewater: number
  wastewaterVat: number
  total: number
}

export function waterBill(usage: number, tariff: WaterTariff, scale: number, poor: boolean, wastewaterVatRate: number): WaterBill {
  const tiers = tariff.tiers.map((tier, i) => (i === 0 && poor && tariff.poorFirstTier ? { ...tier, price: tariff.poorFirstTier } : tier))
  const lines = splitTiers(usage, tiers, scale)
  const water = lines.reduce((s, l) => s + l.amount, 0)
  const vat = Math.round((water * tariff.vat) / 100)
  const wastewater = Math.round((water * tariff.wastewater.percent) / 100)
  const wastewaterVat = tariff.wastewater.kind === 'service' ? Math.round((wastewater * wastewaterVatRate) / 100) : 0
  return { lines, water, vat, wastewater, wastewaterVat, total: water + vat + wastewater + wastewaterVat }
}
