// Ngày lễ Việt Nam: ngày kỷ niệm (dương + âm lịch) cho lịch âm, và ngày nghỉ lễ theo Bộ luật Lao động 2019 cho tính ngày làm việc.
import { t } from '../../i18n/index.ts'
import { addDays, compareYMD, formatYMD, weekday, type YMD } from '../datetime/lib.ts'
import { lunarToSolar, solarToLunar, type Lunar } from './lunar.ts'

export interface Observance {
  name: string
  /** Ngày nghỉ lễ chính thức (người lao động được nghỉ hưởng lương) */
  official: boolean
  lunar: boolean
}

const SOLAR: [number, number, string, boolean][] = [
  [1, 1, t('Tết Dương lịch'), true],
  [2, 3, t('Ngày thành lập Đảng Cộng sản Việt Nam'), false],
  [2, 14, t('Lễ Tình nhân (Valentine)'), false],
  [2, 27, t('Ngày Thầy thuốc Việt Nam'), false],
  [3, 8, t('Quốc tế Phụ nữ'), false],
  [3, 26, t('Ngày thành lập Đoàn TNCS Hồ Chí Minh'), false],
  [4, 30, t('Ngày Giải phóng miền Nam, thống nhất đất nước'), true],
  [5, 1, t('Quốc tế Lao động'), true],
  [5, 19, t('Ngày sinh Chủ tịch Hồ Chí Minh'), false],
  [6, 1, t('Quốc tế Thiếu nhi'), false],
  [6, 28, t('Ngày Gia đình Việt Nam'), false],
  [7, 27, t('Ngày Thương binh – Liệt sĩ'), false],
  [8, 19, t('Ngày Cách mạng tháng Tám'), false],
  [9, 2, t('Quốc khánh'), true],
  [10, 10, t('Ngày Giải phóng Thủ đô'), false],
  [10, 20, t('Ngày Phụ nữ Việt Nam'), false],
  [11, 20, t('Ngày Nhà giáo Việt Nam'), false],
  [12, 22, t('Ngày thành lập Quân đội Nhân dân Việt Nam'), false],
  [12, 25, t('Chuỗi thử CI chưa dịch'), false],
]

const LUNAR: [number, number, string, boolean][] = [
  [1, 1, t('Tết Nguyên Đán (mùng 1)'), true],
  [1, 2, t('Tết Nguyên Đán (mùng 2)'), true],
  [1, 3, t('Tết Nguyên Đán (mùng 3)'), true],
  [1, 15, t('Tết Nguyên Tiêu (Rằm tháng Giêng)'), false],
  [3, 3, t('Tết Hàn thực'), false],
  [3, 10, t('Giỗ Tổ Hùng Vương'), true],
  [4, 15, t('Lễ Phật đản'), false],
  [5, 5, t('Tết Đoan Ngọ'), false],
  [7, 15, t('Lễ Vu Lan'), false],
  [8, 15, t('Tết Trung thu'), false],
  [9, 9, t('Tết Trùng Cửu'), false],
  [10, 10, t('Tết Thường Tân'), false],
  [12, 23, t('Ông Công Ông Táo'), false],
]

/** Lễ, tết rơi vào một ngày (lunar là ngày âm của chính ngày đó). */
export function observancesOn(a: YMD, lunar: Lunar): Observance[] {
  const out: Observance[] = []
  for (const [m, d, name, official] of SOLAR) if (a.m === m && a.d === d) out.push({ name, official, lunar: false })
  if (!lunar.leap) {
    for (const [m, d, name, official] of LUNAR) {
      if (lunar.month === m && lunar.day === d) out.push({ name, official, lunar: true })
    }
    if (lunar.month === 12 && lunar.day >= 29) {
      const next = addDays(a, 1)
      const nl = solarToLunar(next.d, next.m, next.y)
      if (nl.month === 1 && nl.day === 1) out.push({ name: t('Giao thừa (Tất niên)'), official: true, lunar: true })
    }
  }
  return out
}

// ───────────────────────── Ngày nghỉ lễ (tính ngày làm việc) ─────────────────────────

export type WeekendMode = 'sat-sun' | 'sun' | 'none'

export function isWeekend(a: YMD, mode: WeekendMode): boolean {
  const wd = weekday(a)
  return mode === 'sat-sun' ? wd === 0 || wd === 6 : mode === 'sun' ? wd === 0 : false
}

export interface HolidayOptions {
  weekend: WeekendMode
  /** Ngày nghỉ thứ hai dịp Quốc khánh: trước (1/9) hay sau (3/9) ngày 2/9 */
  nationalDayExtra: 'before' | 'after'
  /** Lễ trùng ngày nghỉ hằng tuần thì được nghỉ bù vào ngày làm việc kế tiếp (Điều 111 BLLĐ 2019) */
  compensate: boolean
}

export interface Holiday {
  date: YMD
  name: string
  /** Ngày nghỉ bù */
  compensatory?: boolean
}

function toYMD(x: { d: number; m: number; y: number } | null): YMD | null {
  return x ? { y: x.y, m: x.m, d: x.d } : null
}

/** Ngày nghỉ lễ, tết theo Điều 112 Bộ luật Lao động 2019 trong năm dương lịch y (11 ngày, chưa kể nghỉ bù). */
export function statutoryHolidays(y: number, nationalDayExtra: 'before' | 'after'): Holiday[] {
  const out: Holiday[] = [{ date: { y, m: 1, d: 1 }, name: t('Tết Dương lịch') }]
  const tet = toYMD(lunarToSolar({ day: 1, month: 1, year: y, leap: false }))
  if (tet) {
    // 5 ngày Tết: ngày cuối năm âm lịch + mùng 1 đến mùng 4 (phương án thường được Chính phủ chọn)
    out.push({ date: addDays(tet, -1), name: t('Tết Nguyên Đán (giao thừa)') })
    for (let i = 0; i < 4; i++) out.push({ date: addDays(tet, i), name: t('Tết Nguyên Đán (mùng {day})', { day: i + 1 }) })
  }
  const gioTo = toYMD(lunarToSolar({ day: 10, month: 3, year: y, leap: false }))
  if (gioTo) out.push({ date: gioTo, name: t('Giỗ Tổ Hùng Vương') })
  out.push({ date: { y, m: 4, d: 30 }, name: t('Ngày Giải phóng miền Nam, thống nhất đất nước') })
  out.push({ date: { y, m: 5, d: 1 }, name: t('Quốc tế Lao động') })
  out.push({ date: { y, m: 9, d: 2 }, name: t('Quốc khánh') })
  out.push({ date: { y, m: 9, d: nationalDayExtra === 'before' ? 1 : 3 }, name: t('Quốc khánh (ngày nghỉ thứ hai)') })
  return out.sort((a, b) => compareYMD(a.date, b.date))
}

/** Ngày nghỉ lễ (kèm nghỉ bù nếu bật) trong các năm từ y1 đến y2, sắp theo ngày. */
export function publicHolidays(y1: number, y2: number, o: HolidayOptions, extraOff: Set<string> = new Set()): Holiday[] {
  const out: Holiday[] = []
  for (let y = y1; y <= y2; y++) out.push(...statutoryHolidays(y, o.nationalDayExtra))
  if (!o.compensate || o.weekend === 'none') return out
  const taken = new Set(out.map((h) => formatYMD(h.date)))
  const comp: Holiday[] = []
  for (const h of out) {
    if (!isWeekend(h.date, o.weekend)) continue
    let d = addDays(h.date, 1)
    while (isWeekend(d, o.weekend) || taken.has(formatYMD(d)) || extraOff.has(formatYMD(d))) d = addDays(d, 1)
    taken.add(formatYMD(d))
    comp.push({ date: d, name: t('Nghỉ bù {name}', { name: h.name }), compensatory: true })
  }
  return [...out, ...comp].sort((a, b) => compareYMD(a.date, b.date))
}
