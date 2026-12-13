// Âm lịch Việt Nam — thuật toán của Hồ Ngọc Đức (https://www.informatik.uni-leipzig.de/~duc/amlich/),
// tính theo múi giờ UTC+7. Logic thuần: không phụ thuộc DOM/React/i18n, chạy được cả trong Node để kiểm thử.

export const VN_TZ = 7

export interface Lunar {
  day: number
  /** 1–12 */
  month: number
  /** Năm âm lịch (năm có ngày mùng 1 Tết) */
  year: number
  /** Tháng nhuận */
  leap: boolean
}

const INT = Math.floor
const PI = Math.PI

/** Số ngày Julius của một ngày dương lịch (lịch Gregory từ 15/10/1582, trước đó lịch Julius). */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12)
  const y = yy + 4800 - a
  const m = mm + 12 * a - 3
  let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045
  if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083
  return jd
}

export function jdToDate(jd: number): { d: number; m: number; y: number } {
  let b: number
  let c: number
  if (jd > 2299160) {
    const a = jd + 32044
    b = INT((4 * a + 3) / 146097)
    c = a - INT((b * 146097) / 4)
  } else {
    b = 0
    c = jd + 32082
  }
  const d = INT((4 * c + 3) / 1461)
  const e = c - INT((1461 * d) / 4)
  const m = INT((5 * e + 2) / 153)
  return {
    d: e - INT((153 * m + 2) / 5) + 1,
    m: m + 3 - 12 * INT(m / 10),
    y: b * 100 + d - 4800 + INT(m / 10),
  }
}

/** Thời điểm (ngày Julius, có phần lẻ) của sóc thứ k tính từ 1/1/1900. */
function newMoon(k: number): number {
  const T = k / 1236.85
  const T2 = T * T
  const T3 = T2 * T
  const dr = PI / 180
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr)
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M)
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr)
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr)
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr))
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M))
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr))
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M))
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2
  return jd1 + C1 - deltat
}

function newMoonDay(k: number, tz: number): number {
  return INT(newMoon(k) + 0.5 + tz / 24)
}

/** Kinh độ mặt trời (radian, 0…2π) tại thời điểm jdn (ngày Julius có phần lẻ, giờ UT). */
function sunLongitudeRad(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525
  const T2 = T * T
  const dr = PI / 180
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M)
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M)
  let L = (L0 + DL) * dr
  L -= PI * 2 * INT(L / (PI * 2))
  return L
}

/** Cung hoàng đạo (0–11, mỗi cung 30°) chứa mặt trời lúc 0 giờ (giờ địa phương) của ngày jd. */
function sunSector(jd: number, tz: number): number {
  return INT((sunLongitudeRad(jd - 0.5 - tz / 24) / PI) * 6)
}

/** Ngày bắt đầu tháng 11 âm lịch (tháng chứa Đông chí) của năm yy. */
function lunarMonth11(yy: number, tz: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021
  const k = INT(off / 29.530588853)
  let nm = newMoonDay(k, tz)
  if (sunSector(nm, tz) >= 9) nm = newMoonDay(k - 1, tz)
  return nm
}

/** Vị trí tháng nhuận (tính từ tháng 11 năm trước) trong năm âm lịch có 13 tháng. */
function leapMonthOffset(a11: number, tz: number): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5)
  let last: number
  let i = 1
  let arc = sunSector(newMoonDay(k + i, tz), tz)
  do {
    last = arc
    i++
    arc = sunSector(newMoonDay(k + i, tz), tz)
  } while (arc !== last && i < 14)
  return i - 1
}

export function solarToLunar(dd: number, mm: number, yy: number, tz = VN_TZ): Lunar {
  const dayNumber = jdFromDate(dd, mm, yy)
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853)
  let monthStart = newMoonDay(k + 1, tz)
  if (monthStart > dayNumber) monthStart = newMoonDay(k, tz)
  // Hiếm khi (vd 7/5/2054) phần ước lượng k lệch một tháng
  if (monthStart > dayNumber) monthStart = newMoonDay(k - 1, tz)
  let a11 = lunarMonth11(yy, tz)
  let b11 = a11
  let year: number
  if (a11 >= monthStart) {
    year = yy
    a11 = lunarMonth11(yy - 1, tz)
  } else {
    year = yy + 1
    b11 = lunarMonth11(yy + 1, tz)
  }
  const day = dayNumber - monthStart + 1
  const diff = INT((monthStart - a11) / 29)
  let leap = false
  let month = diff + 11
  if (b11 - a11 > 365) {
    const leapDiff = leapMonthOffset(a11, tz)
    if (diff >= leapDiff) {
      month = diff + 10
      if (diff === leapDiff) leap = true
    }
  }
  if (month > 12) month -= 12
  if (month >= 11 && diff < 4) year -= 1
  return { day, month, year, leap }
}

/** Đổi âm → dương; null nếu ngày âm không tồn tại (tháng nhuận sai, hoặc ngày 30 ở tháng thiếu). */
export function lunarToSolar(l: Lunar, tz = VN_TZ): { d: number; m: number; y: number } | null {
  if (l.month < 1 || l.month > 12 || l.day < 1 || l.day > 30) return null
  let a11: number
  let b11: number
  if (l.month < 11) {
    a11 = lunarMonth11(l.year - 1, tz)
    b11 = lunarMonth11(l.year, tz)
  } else {
    a11 = lunarMonth11(l.year, tz)
    b11 = lunarMonth11(l.year + 1, tz)
  }
  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853)
  let off = l.month - 11
  if (off < 0) off += 12
  if (b11 - a11 > 365) {
    const leapOff = leapMonthOffset(a11, tz)
    // leapOff 1 → nhuận tháng 11, 2 → tháng 12, 3 → tháng 1… (bản gốc trả 0 cho nhuận tháng 12)
    const leapMonth = ((leapOff + 9) % 12) + 1
    if (l.leap && l.month !== leapMonth) return null
    if (l.leap || off >= leapOff) off += 1
  } else if (l.leap) {
    return null
  }
  const monthStart = newMoonDay(k + off, tz)
  const nextStart = newMoonDay(k + off + 1, tz)
  if (l.day > nextStart - monthStart) return null
  return jdToDate(monthStart + l.day - 1)
}

/** Tháng nhuận của năm âm lịch (1–12), 0 nếu năm đó không nhuận. */
export function leapMonthOf(lunarYear: number, tz = VN_TZ): number {
  // Tháng 1–10 nằm trong khoảng [tháng 11 năm trước, tháng 11 năm nay); tháng 11–12 nằm ở khoảng kế tiếp
  for (const [a, b, months] of [
    [lunarYear - 1, lunarYear, [1, 10]],
    [lunarYear, lunarYear + 1, [11, 12]],
  ] as const) {
    const a11 = lunarMonth11(a, tz)
    const b11 = lunarMonth11(b, tz)
    if (b11 - a11 <= 365) continue
    const m = ((leapMonthOffset(a11, tz) + 9) % 12) + 1
    if (m >= months[0] && m <= months[1]) return m
  }
  return 0
}

/** Số ngày của một tháng âm lịch (29 hoặc 30); 0 nếu tháng không tồn tại. */
export function lunarMonthLength(month: number, year: number, leap: boolean, tz = VN_TZ): number {
  const first = lunarToSolar({ day: 1, month, year, leap }, tz)
  if (!first) return 0
  const jd = jdFromDate(first.d, first.m, first.y)
  const l = solarToLunar(...dmy(jdToDate(jd + 29)), tz)
  return l.day === 30 ? 30 : 29
}

function dmy(x: { d: number; m: number; y: number }): [number, number, number] {
  return [x.d, x.m, x.y]
}

// ───────────────────────── Can chi, tiết khí, giờ hoàng đạo ─────────────────────────

export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý']
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi']

export function yearCanChi(lunarYear: number): string {
  return `${CAN[(((lunarYear + 6) % 10) + 10) % 10]} ${CHI[(((lunarYear + 8) % 12) + 12) % 12]}`
}

/** Tháng nhuận dùng chung can chi với tháng thường cùng số. */
export function monthCanChi(month: number, lunarYear: number): string {
  return `${CAN[(((lunarYear * 12 + month + 3) % 10) + 10) % 10]} ${CHI[(month + 1) % 12]}`
}

export function dayCanChi(jd: number): string {
  return `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`
}

/** Chỉ số địa chi của ngày (0 = Tý). */
export function dayChiIndex(jd: number): number {
  return (jd + 1) % 12
}

/** 24 tiết khí, bắt đầu từ Xuân phân (kinh độ mặt trời 0°), mỗi tiết cách nhau 15°. */
export const TIET_KHI = [
  'Xuân phân', 'Thanh minh', 'Cốc vũ', 'Lập hạ', 'Tiểu mãn', 'Mang chủng',
  'Hạ chí', 'Tiểu thử', 'Đại thử', 'Lập thu', 'Xử thử', 'Bạch lộ',
  'Thu phân', 'Hàn lộ', 'Sương giáng', 'Lập đông', 'Tiểu tuyết', 'Đại tuyết',
  'Đông chí', 'Tiểu hàn', 'Đại hàn', 'Lập xuân', 'Vũ thủy', 'Kinh trập',
]

/** Chỉ số tiết khí đang hiệu lực vào cuối ngày jd (giờ Việt Nam). */
export function tietKhiIndex(jd: number, tz = VN_TZ): number {
  return INT((sunLongitudeRad(jd + 1 - 0.5 - tz / 24) / PI) * 12)
}

/** Ngày jd có phải ngày bắt đầu một tiết khí không. */
export function isTietKhiStart(jd: number, tz = VN_TZ): boolean {
  return tietKhiIndex(jd, tz) !== tietKhiIndex(jd - 1, tz)
}

// Giờ hoàng đạo theo địa chi của ngày; mỗi chuỗi là 12 giờ Tý → Hợi, '1' = hoàng đạo.
const GIO_HD = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011']

export interface Hour {
  chi: string
  /** Giờ bắt đầu (23, 1, 3 … 21) */
  from: number
  to: number
}

export function hoangDaoHours(jd: number): Hour[] {
  const pattern = GIO_HD[dayChiIndex(jd) % 6]
  const out: Hour[] = []
  for (let i = 0; i < 12; i++) {
    if (pattern[i] === '1') out.push({ chi: CHI[i], from: (i * 2 + 23) % 24, to: (i * 2 + 1) % 24 })
  }
  return out
}

export const ZODIAC_ANIMAL = ['🐭', '🐃', '🐯', '🐱', '🐲', '🐍', '🐴', '🐐', '🐵', '🐔', '🐶', '🐷']
