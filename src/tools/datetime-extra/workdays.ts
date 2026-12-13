// Đếm / cộng ngày làm việc, trừ cuối tuần và ngày nghỉ lễ Việt Nam.
import { addDays, compareYMD, dayDiff, formatYMD, parseYMD, type YMD } from '../datetime/lib.ts'
import { isWeekend, publicHolidays, type Holiday, type HolidayOptions } from './holidays.ts'

export interface WorkdayConfig extends HolidayOptions {
  /** Trừ ngày nghỉ lễ theo Bộ luật Lao động */
  publicHolidays: boolean
  /** Ngày nghỉ thêm do người dùng nhập (yyyy-mm-dd → tên) */
  extraOff: Map<string, string>
  /** Ngày cuối tuần nhưng phải đi làm (làm bù) */
  extraWork: Set<string>
}

export interface ParsedDates {
  dates: Map<string, string>
  /** Các dòng không đọc được (số thứ tự dòng, bắt đầu từ 1) */
  errors: number[]
}

function parseOne(s: string): YMD | null {
  const iso = parseYMD(s)
  if (iso) return iso
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  return m ? parseYMD(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null
}

const DATE = String.raw`(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4})`
const LINE_RE = new RegExp(String.raw`^${DATE}(?:\s*(?:–|—|-|\.\.|→|đến|to)\s*${DATE})?\s*(.*)$`, 'i')

/** Mỗi dòng: một ngày hoặc một khoảng ngày (2026-02-14..2026-02-22, 14/02/2026 - 22/02/2026), có thể kèm tên phía sau. */
export function parseDateLines(text: string): ParsedDates {
  const dates = new Map<string, string>()
  const errors: number[] = []
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('#')) return
    const m = LINE_RE.exec(line)
    const a = m ? parseOne(m[1]) : null
    const b = m?.[2] ? parseOne(m[2]) : a
    if (!m || !a || !b || compareYMD(a, b) > 0 || dayDiff(a, b) > 366) {
      errors.push(i + 1)
      return
    }
    const name = m[3].replace(/^[\s:,;–—-]+/, '').trim()
    for (let d = a; compareYMD(d, b) <= 0; d = addDays(d, 1)) dates.set(formatYMD(d), name)
  })
  return { dates, errors }
}

export type DayKind = 'work' | 'weekend' | 'holiday' | 'extra'

export class WorkCalendar {
  private holidays = new Map<string, Holiday>()
  private years = new Set<number>()
  private cfg: WorkdayConfig

  constructor(cfg: WorkdayConfig) {
    this.cfg = cfg
  }

  private ensureYear(y: number) {
    if (this.years.has(y) || !this.cfg.publicHolidays) return
    this.years.add(y)
    for (const h of publicHolidays(y, y, this.cfg, new Set(this.cfg.extraOff.keys()))) {
      const k = formatYMD(h.date)
      if (!this.holidays.has(k)) this.holidays.set(k, h)
    }
  }

  holiday(a: YMD): Holiday | undefined {
    this.ensureYear(a.y)
    // Nghỉ bù của lễ cuối năm trước có thể rơi sang đầu năm sau
    if (a.m === 1) this.ensureYear(a.y - 1)
    return this.holidays.get(formatYMD(a))
  }

  kind(a: YMD): DayKind {
    const k = formatYMD(a)
    if (this.cfg.extraWork.has(k)) return 'work'
    if (this.cfg.extraOff.has(k)) return 'extra'
    if (this.holiday(a)) return 'holiday'
    if (isWeekend(a, this.cfg.weekend)) return 'weekend'
    return 'work'
  }
}

export interface OffDay {
  date: YMD
  name: string
  kind: 'holiday' | 'extra'
  /** Lễ rơi vào ngày cuối tuần (không làm giảm số ngày làm việc) */
  onWeekend: boolean
}

export interface CountResult {
  total: number
  work: number
  weekend: number
  holidays: number
  /** Ngày cuối tuần nhưng đi làm bù */
  extraWork: number
  offDays: OffDay[]
}

/** Đếm trong đoạn [a, b] (tính cả hai đầu). */
export function countWorkdays(a: YMD, b: YMD, cfg: WorkdayConfig): CountResult {
  const cal = new WorkCalendar(cfg)
  const r: CountResult = { total: 0, work: 0, weekend: 0, holidays: 0, extraWork: 0, offDays: [] }
  for (let d = a; compareYMD(d, b) <= 0; d = addDays(d, 1)) {
    r.total++
    const k = cal.kind(d)
    const weekend = isWeekend(d, cfg.weekend)
    if (k === 'work') {
      r.work++
      if (weekend) r.extraWork++
    } else if (k === 'weekend') r.weekend++
    else {
      if (weekend) r.weekend++
      else r.holidays++
      const name = k === 'extra' ? cfg.extraOff.get(formatYMD(d)) ?? '' : cal.holiday(d)?.name ?? ''
      r.offDays.push({ date: d, name, kind: k, onWeekend: weekend })
    }
  }
  return r
}

/** Ngày làm việc thứ n sau (n > 0) hoặc trước (n < 0) ngày a — không tính chính ngày a. */
export function addWorkdays(a: YMD, n: number, cfg: WorkdayConfig): YMD | null {
  const cal = new WorkCalendar(cfg)
  const step = n < 0 ? -1 : 1
  let left = Math.abs(n)
  let d = a
  // Chặn vòng lặp vô hạn khi mọi ngày đều là ngày nghỉ
  const limit = left * 7 + 3660
  for (let guard = 0; left > 0; guard++) {
    if (guard > limit) return null
    d = addDays(d, step)
    if (cal.kind(d) === 'work') left--
  }
  return d
}
