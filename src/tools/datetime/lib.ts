// Logic thuần cho nhóm Ngày & giờ — không phụ thuộc DOM/React.
import { locale, t } from '../../i18n/index.ts'

export interface YMD {
  y: number
  /** 1–12 */
  m: number
  d: number
}

const DAY = 86_400_000

/** Mốc UTC 00:00 của một ngày lịch (an toàn với năm < 100). */
export function ymdToUTC(a: YMD): number {
  const dt = new Date(0)
  dt.setUTCFullYear(a.y, a.m - 1, a.d)
  return dt.getTime()
}

export function utcToYMD(ms: number): YMD {
  const dt = new Date(ms)
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }
}

/** "2024-02-29" → YMD; null nếu không hợp lệ. */
export function parseYMD(s: string): YMD | null {
  const m = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(s.trim())
  if (!m) return null
  const a = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
  if (a.m < 1 || a.m > 12 || a.d < 1 || a.d > daysInMonth(a.y, a.m)) return null
  return a
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export function formatYMD(a: YMD): string {
  return `${pad(a.y, 4)}-${pad(a.m)}-${pad(a.d)}`
}

const fmtDate = new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const fmtLongDate = new Intl.DateTimeFormat(locale(), {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})
const fmtWeekday = new Intl.DateTimeFormat(locale(), { weekday: 'long', timeZone: 'UTC' })

/** Ngày dạng số theo ngôn ngữ đang dùng (vi: dd/MM/yyyy) */
export function formatDate(a: YMD): string {
  return fmtDate.format(ymdToUTC(a))
}

/** Thứ + ngày theo ngôn ngữ đang dùng (vi: "Thứ Năm, 29/02/2024") */
export function formatLongDate(a: YMD): string {
  return fmtLongDate.format(ymdToUTC(a))
}

/** Tên thứ trong tuần theo ngôn ngữ đang dùng */
export function weekdayName(a: YMD): string {
  return fmtWeekday.format(ymdToUTC(a))
}

export function todayYMD(now = new Date()): YMD {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() }
}

export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
}

export function compareYMD(a: YMD, b: YMD): number {
  return a.y - b.y || a.m - b.m || a.d - b.d
}

/** Số ngày từ a đến b (b − a). */
export function dayDiff(a: YMD, b: YMD): number {
  return Math.round((ymdToUTC(b) - ymdToUTC(a)) / DAY)
}

export function weekday(a: YMD): number {
  return new Date(ymdToUTC(a)).getUTCDay()
}

export function addDays(a: YMD, n: number): YMD {
  return utcToYMD(ymdToUTC(a) + n * DAY)
}

/** Cộng tháng; ngày vượt quá cuối tháng thì lùi về ngày cuối tháng (31/1 + 1 tháng = 28|29/2). */
export function addMonths(a: YMD, n: number): YMD {
  const total = a.y * 12 + (a.m - 1) + n
  const y = Math.floor(total / 12)
  const m = (((total % 12) + 12) % 12) + 1
  return { y, m, d: Math.min(a.d, daysInMonth(y, m)) }
}

export interface Duration {
  years: number
  months: number
  weeks: number
  days: number
}

/** Cộng (sign = 1) hoặc trừ (sign = −1): năm + tháng trước, rồi tuần + ngày. */
export function addDuration(a: YMD, d: Duration, sign: 1 | -1 = 1): YMD {
  const afterMonths = addMonths(a, sign * (d.years * 12 + d.months))
  return addDays(afterMonths, sign * (d.weeks * 7 + d.days))
}

export interface CalendarDiff {
  years: number
  months: number
  days: number
  totalMonths: number
  totalDays: number
}

/** Khoảng cách theo lịch giữa hai ngày, yêu cầu a ≤ b. */
export function calendarDiff(a: YMD, b: YMD): CalendarDiff {
  let n = (b.y - a.y) * 12 + (b.m - a.m)
  if (compareYMD(addMonths(a, n), b) > 0) n--
  const days = dayDiff(addMonths(a, n), b)
  return {
    years: Math.floor(n / 12),
    months: n % 12,
    days,
    totalMonths: n,
    totalDays: dayDiff(a, b),
  }
}

/** Số ngày thứ Hai–thứ Sáu trong [a, a + count ngày). */
export function countWeekdays(a: YMD, count: number): number {
  if (count <= 0) return 0
  let n = Math.floor(count / 7) * 5
  const start = weekday(a)
  for (let i = 0; i < count % 7; i++) {
    const wd = (start + i) % 7
    if (wd !== 0 && wd !== 6) n++
  }
  return n
}

export interface AgeResult {
  age: CalendarDiff
  totalWeeks: number
  birthWeekday: number
  /** Sinh nhật kế tiếp (hôm nay nếu đúng sinh nhật) */
  nextBirthday: YMD
  daysToBirthday: number
  /** Tuổi sẽ tròn vào sinh nhật kế tiếp */
  turning: number
}

/** Sinh nhật trong năm y; 29/2 ở năm không nhuận tính vào 28/2. */
export function birthdayInYear(birth: YMD, y: number): YMD {
  return { y, m: birth.m, d: Math.min(birth.d, daysInMonth(y, birth.m)) }
}

export function computeAge(birth: YMD, at: YMD): AgeResult | null {
  if (compareYMD(birth, at) > 0) return null
  const age = calendarDiff(birth, at)
  let next = birthdayInYear(birth, at.y)
  if (compareYMD(next, at) < 0) next = birthdayInYear(birth, at.y + 1)
  return {
    age,
    totalWeeks: Math.floor(age.totalDays / 7),
    birthWeekday: weekday(birth),
    nextBirthday: next,
    daysToBirthday: dayDiff(at, next),
    turning: next.y - birth.y,
  }
}

// ───────────────────────── Unix timestamp ─────────────────────────

export type TsUnit = 's' | 'ms' | 'µs' | 'ns'

export const TS_UNIT_LABEL: Record<TsUnit, string> = {
  s: t('giây'),
  ms: t('mili giây'),
  µs: t('micro giây'),
  ns: t('nano giây'),
}

const MAX_DATE_MS = 8.64e15

/**
 * Đọc một timestamp. `unit` không truyền → tự đoán theo số chữ số
 * (≤11: giây, 12–14: mili giây, 15–17: micro giây, còn lại: nano giây).
 */
export function parseTimestamp(raw: string, unit?: TsUnit): { ms: number; unit: TsUnit } | null {
  const s = raw.trim().replace(/[_\s]/g, '')
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null
  const neg = s.startsWith('-')
  const [intPart, frac = ''] = s.replace(/^[+-]/, '').split('.')
  const digits = intPart.replace(/^0+(?=\d)/, '').length
  const u: TsUnit = unit ?? (digits <= 11 ? 's' : digits <= 14 ? 'ms' : digits <= 17 ? 'µs' : 'ns')
  let ms: number
  if (u === 's') ms = Number(`${intPart}.${frac || '0'}`) * 1000
  else if (u === 'ms') ms = Number(`${intPart}.${frac || '0'}`)
  else {
    // BigInt để không mất độ chính xác với 16–19 chữ số
    const div = u === 'µs' ? 1000n : 1_000_000n
    const big = BigInt(intPart)
    ms = Number(big / div) + Number(big % div) / Number(div)
  }
  if (neg) ms = -ms
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return null
  return { ms, unit: u }
}

const REL_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365.25 * DAY],
  ['month', 30.4375 * DAY],
  ['day', DAY],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000],
]

/** "3 giờ trước", "sau 2 ngày"… */
export function relativeText(ms: number, now: number): string {
  const diff = ms - now
  if (Math.abs(diff) < 1000) return t('ngay bây giờ')
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'always' })
  for (const [unit, size] of REL_UNITS) {
    if (Math.abs(diff) >= size) return rtf.format(Math.trunc(diff / size), unit)
  }
  return t('ngay bây giờ')
}

// ───────────────────────── Múi giờ ─────────────────────────

export interface WallTime {
  y: number
  mo: number
  d: number
  h: number
  mi: number
  s: number
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()

function zoneFormat(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    fmtCache.set(tz, f)
  }
  return f
}

/** Giờ "trên đồng hồ treo tường" của một thời điểm tại múi giờ tz. */
export function zoneParts(ms: number, tz: string): WallTime {
  const out: Record<string, string> = {}
  for (const p of zoneFormat(tz).formatToParts(new Date(ms))) out[p.type] = p.value
  const year = Number(out.year)
  return {
    y: out.era === 'BC' ? 1 - year : year,
    mo: Number(out.month),
    d: Number(out.day),
    h: Number(out.hour) % 24,
    mi: Number(out.minute),
    s: Number(out.second),
  }
}

function wallAsUTC(w: WallTime): number {
  const dt = new Date(0)
  dt.setUTCFullYear(w.y, w.mo - 1, w.d)
  dt.setUTCHours(w.h, w.mi, w.s, 0)
  return dt.getTime()
}

/** Độ lệch so với UTC (phút, dương = phía đông) của tz tại thời điểm ms. */
export function tzOffsetMinutes(tz: string, ms: number): number {
  const whole = Math.floor(ms / 1000) * 1000
  return Math.round((wallAsUTC(zoneParts(whole, tz)) - whole) / 60_000)
}

export interface Resolved {
  ms: number
  /**
   * 'gap': giờ này không tồn tại (đồng hồ nhảy tới) → lấy thời điểm tương ứng sau khi nhảy.
   * 'ambiguous': giờ này xảy ra hai lần (đồng hồ lùi) → lấy lần đầu.
   */
  kind: 'ok' | 'gap' | 'ambiguous'
}

/** Đổi giờ địa phương tại tz thành thời điểm tuyệt đối, đúng cả khi đổi giờ mùa hè/đông. */
export function wallToInstant(w: WallTime, tz: string): Resolved {
  const local = wallAsUTC(w)
  const before = tzOffsetMinutes(tz, local - DAY)
  const after = tzOffsetMinutes(tz, local + DAY)
  const valid = [...new Set([before, after])]
    .map((o) => local - o * 60_000)
    .filter((at) => tzOffsetMinutes(tz, at) * 60_000 === local - at)
    .sort((a, b) => a - b)
  if (valid.length === 0) return { ms: local - before * 60_000, kind: 'gap' }
  return { ms: valid[0], kind: valid.length > 1 ? 'ambiguous' : 'ok' }
}

/** 420 → "UTC+07:00" */
export function formatOffset(min: number): string {
  const sign = min < 0 ? '−' : '+'
  const abs = Math.abs(min)
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** "2024-03-10T02:30" hoặc có giây → WallTime */
export function parseLocalInput(s: string): WallTime | null {
  const m = /^(\d{4,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(s)
  if (!m) return null
  const w = {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4]),
    mi: Number(m[5]),
    s: Number(m[6] ?? 0),
  }
  if (!parseYMD(`${pad(w.y, 4)}-${pad(w.mo)}-${pad(w.d)}`) || w.h > 23 || w.mi > 59 || w.s > 59) return null
  return w
}

export function formatLocalInput(w: WallTime, withSeconds = false): string {
  const base = `${pad(w.y, 4)}-${pad(w.mo)}-${pad(w.d)}T${pad(w.h)}:${pad(w.mi)}`
  return withSeconds ? `${base}:${pad(w.s)}` : base
}

export function formatWall(w: WallTime, withSeconds = false): string {
  const time = `${pad(w.h)}:${pad(w.mi)}${withSeconds ? `:${pad(w.s)}` : ''}`
  return `${time} — ${formatLongDate({ y: w.y, m: w.mo, d: w.d })}`
}

export type DurationUnit = 'year' | 'month' | 'week' | 'day' | 'hour'

const unitFormats = new Map<DurationUnit, Intl.NumberFormat>()
const unitList = new Intl.ListFormat(locale(), { type: 'unit', style: 'narrow' })

/** Số kèm đơn vị thời gian theo ngôn ngữ đang dùng: "5 ngày", "5 days", "5 дней"… */
export function unitText(n: number, unit: DurationUnit): string {
  let f = unitFormats.get(unit)
  if (!f) {
    f = new Intl.NumberFormat(locale(), { style: 'unit', unit, unitDisplay: 'long' })
    unitFormats.set(unit, f)
  }
  return f.format(n)
}

/** Ghép nhiều phần thành một khoảng thời gian: "4 tuần 2 ngày" */
export function durationText(parts: [number, DurationUnit][]): string {
  return unitList.format(parts.map(([n, unit]) => unitText(n, unit)))
}

/** "3 năm 2 tháng 5 ngày" (bỏ phần bằng 0) */
export function ymdText(years: number, months: number, days: number): string {
  const parts: [number, DurationUnit][] = []
  if (years) parts.push([years, 'year'])
  if (months) parts.push([months, 'month'])
  if (days || (!years && !months)) parts.push([days, 'day'])
  return durationText(parts)
}
