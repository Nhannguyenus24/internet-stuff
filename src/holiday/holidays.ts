import { language, t } from '../i18n/index.ts'
import { lunarToSolar, jdFromDate, solarToLunar } from '../tools/datetime-extra/lunar.ts'
import type { MotifName } from './motifs.ts'

/**
 * Các dịp lễ có trang trí. Thêm một dịp = thêm một mục vào HOLIDAYS (và họa tiết ở motifs.ts nếu cần).
 * Xem thử không cần chờ tới ngày: thêm `?decor=<id>` vào địa chỉ, vd `/vi/?decor=tet`.
 */
export interface Holiday {
  id: string
  /** Chỉ hiện ở các ngôn ngữ này; không có = mọi ngôn ngữ */
  langs?: string[]
  /** `lunar` là ngày âm; trả về true trong những ngày cần trang trí */
  when: (day: Day) => boolean
  /** Lời chúc trên trang chủ. Dịp chỉ có ở tiếng Việt (langs: ['vi']) thì viết thẳng, không cần t() */
  greeting: (day: Day) => string
  /** Họa tiết trên dây treo; cái đầu tiên cũng gắn lên logo và lời chúc */
  garland: MotifName[]
  /** Họa tiết rơi ở trang chủ */
  falling: MotifName[]
}

interface Day {
  d: number
  m: number
  y: number
  lunar: { day: number; month: number; year: number; leap: boolean }
}

const VI = ['vi']
/** Ngày m/d nằm trong khoảng [từ, đến] của cùng một năm. */
const between = ({ m, d }: Day, from: [number, number], to: [number, number]) =>
  m * 100 + d >= from[0] * 100 + from[1] && m * 100 + d <= to[0] * 100 + to[1]

/** Số ngày còn lại tới mùng 1 Tết (0 nếu đã sang tháng Giêng). */
function daysToTet({ d, m, y, lunar }: Day): number {
  if (lunar.month !== 12) return 0
  const tet = lunarToSolar({ day: 1, month: 1, year: lunar.year + 1, leap: false })
  return tet ? jdFromDate(tet.d, tet.m, tet.y) - jdFromDate(d, m, y) : 0
}

/** Trùng ngày thì mục đứng trước thắng (vd Tết đè lên Valentine). */
export const HOLIDAYS: Holiday[] = [
  {
    id: 'tet',
    langs: ['vi', 'zh'],
    // Từ ngày ông Công ông Táo (23 tháng Chạp) tới mùng 7
    when: ({ lunar }) => !lunar.leap && ((lunar.month === 12 && lunar.day >= 23) || (lunar.month === 1 && lunar.day <= 7)),
    greeting: (day) => {
      const count = daysToTet(day)
      return count > 0 ? t('Còn {count} ngày nữa là đến Tết Nguyên Đán', { count }) : t('Chúc mừng năm mới! Tết Nguyên Đán an khang')
    },
    garland: ['mai', 'lixi', 'dao', 'lantern'],
    falling: ['mai', 'dao'],
  },
  {
    id: 'hung-kings',
    langs: VI,
    when: ({ lunar }) => !lunar.leap && lunar.month === 3 && (lunar.day === 9 || lunar.day === 10),
    greeting: () => 'Giỗ Tổ Hùng Vương, mùng 10 tháng 3 âm lịch',
    garland: ['banhchung', 'star', 'lantern'],
    falling: ['star'],
  },
  {
    id: 'mid-autumn',
    langs: ['vi', 'zh'],
    when: ({ lunar }) => !lunar.leap && lunar.month === 8 && lunar.day >= 10 && lunar.day <= 15,
    greeting: () => t('Trung thu vui vẻ!'),
    garland: ['starlantern', 'mooncake', 'lantern', 'moon'],
    falling: ['star', 'moon'],
  },
  {
    id: 'christmas',
    when: (day) => between(day, [12, 18], [12, 26]),
    greeting: () => t('Giáng sinh an lành!'),
    garland: ['tree', 'bauble', 'star', 'baubleGreen'],
    falling: ['snow'],
  },
  {
    id: 'new-year',
    when: (day) => between(day, [12, 30], [12, 31]) || between(day, [1, 1], [1, 2]),
    greeting: ({ m, y }) => t('Chúc mừng năm mới {year}!', { year: m === 12 ? y + 1 : y }),
    garland: ['firework', 'star', 'balloon'],
    falling: ['confetti', 'confettiBlue', 'star'],
  },
  {
    id: 'valentine',
    when: (day) => between(day, [2, 13], [2, 14]),
    greeting: () => t('Chúc ngày Valentine ngọt ngào!'),
    garland: ['heart', 'heartPink', 'tulip'],
    falling: ['heart', 'heartPink'],
  },
  {
    id: 'womens-day',
    when: (day) => between(day, [3, 7], [3, 8]),
    greeting: () => t('Chúc mừng Ngày Quốc tế Phụ nữ 8/3!'),
    garland: ['tulip', 'heartPink', 'dao'],
    falling: ['dao', 'heartPink'],
  },
  {
    id: 'reunification',
    langs: VI,
    when: (day) => between(day, [4, 29], [5, 1]),
    greeting: () => 'Chào mừng 30/4 và Quốc tế Lao động 1/5!',
    garland: ['flag', 'star'],
    falling: ['star'],
  },
  {
    id: 'children',
    langs: VI,
    when: (day) => between(day, [5, 31], [6, 1]),
    greeting: () => 'Chúc các bé Quốc tế Thiếu nhi 1/6 thật vui!',
    garland: ['balloon', 'star', 'balloonBlue'],
    falling: ['confetti', 'confettiBlue'],
  },
  {
    id: 'national-day',
    langs: VI,
    when: (day) => between(day, [9, 1], [9, 3]),
    greeting: () => 'Chào mừng Quốc khánh 2/9!',
    garland: ['flag', 'star'],
    falling: ['star'],
  },
  {
    id: 'vn-womens-day',
    langs: VI,
    when: (day) => between(day, [10, 19], [10, 20]),
    greeting: () => 'Chúc mừng Ngày Phụ nữ Việt Nam 20/10!',
    garland: ['tulip', 'heartPink', 'dao'],
    falling: ['dao', 'heartPink'],
  },
  {
    id: 'halloween',
    when: (day) => between(day, [10, 28], [10, 31]),
    greeting: () => t('Halloween vui vẻ!'),
    garland: ['pumpkin', 'bat', 'moon'],
    falling: ['bat', 'pumpkin'],
  },
  {
    id: 'teachers-day',
    langs: VI,
    when: (day) => between(day, [11, 19], [11, 20]),
    greeting: () => 'Chúc mừng Ngày Nhà giáo Việt Nam 20/11!',
    garland: ['tulip', 'book', 'mai'],
    falling: ['mai', 'dao'],
  },
]

/** Dịp lễ của ngày `date` cho ngôn ngữ `lang`; `forceId` (từ `?decor=`) bỏ qua ngày. */
export function holidayOn(date: Date, lang = language().code, forceId?: string | null): { holiday: Holiday; greeting: string } | null {
  const [d, m, y] = [date.getDate(), date.getMonth() + 1, date.getFullYear()]
  const day: Day = { d, m, y, lunar: solarToLunar(d, m, y) }
  const holiday = HOLIDAYS.find((h) => (!h.langs || h.langs.includes(lang)) && (forceId ? h.id === forceId : h.when(day)))
  return holiday ? { holiday, greeting: holiday.greeting(day) } : null
}
