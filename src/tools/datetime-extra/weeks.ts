// Số tuần ISO 8601: tuần bắt đầu thứ Hai, tuần 1 là tuần chứa ngày thứ Năm đầu tiên của năm (cũng là tuần chứa 4/1).
import { addDays, dayDiff, weekday, type YMD } from '../datetime/lib.ts'

export interface IsoWeek {
  /** Năm ISO — có thể khác năm dương lịch vào vài ngày đầu/cuối năm */
  year: number
  week: number
}

export function isoWeek(a: YMD): IsoWeek {
  const wd = (weekday(a) + 6) % 7 // 0 = thứ Hai
  const thursday = addDays(a, 3 - wd)
  const week = Math.floor(dayDiff({ y: thursday.y, m: 1, d: 1 }, thursday) / 7) + 1
  return { year: thursday.y, week }
}

/** Thứ Hai của tuần 1 năm ISO y. */
export function isoWeekOneStart(y: number): YMD {
  const jan4: YMD = { y, m: 1, d: 4 }
  return addDays(jan4, -((weekday(jan4) + 6) % 7))
}

export function isoWeeksInYear(y: number): number {
  return isoWeek({ y, m: 12, d: 28 }).week
}

export function isoWeekRange(y: number, week: number): { start: YMD; end: YMD } {
  const start = addDays(isoWeekOneStart(y), (week - 1) * 7)
  return { start, end: addDays(start, 6) }
}

/** Kiểu Mỹ: tuần bắt đầu Chủ nhật, tuần 1 là tuần chứa ngày 1/1. */
export function usWeek(a: YMD): number {
  const jan1: YMD = { y: a.y, m: 1, d: 1 }
  return Math.floor((dayDiff(jan1, a) + weekday(jan1)) / 7) + 1
}

export function dayOfYear(a: YMD): number {
  return dayDiff({ y: a.y, m: 1, d: 1 }, a) + 1
}
