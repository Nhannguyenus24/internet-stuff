import { useState } from 'react'
import { holidayOn } from './holidays.ts'

const OFF_KEY = 'internet-stuff-decor-off'

// Đọc một lần lúc mở trang để vẫn giữ khi chuyển sang trang khác trong app
const preview = new URLSearchParams(location.search).get('decor')
const today = holidayOn(new Date(), undefined, preview)

function readOff(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) === '1'
  } catch {
    return false
  }
}

/** Dịp lễ hôm nay (`today`, null nếu ngày thường) và lựa chọn bật/tắt trang trí, nhớ cho cả các dịp sau. */
export function useHoliday() {
  const [off, setOff] = useState(readOff)
  const toggle = () => {
    setOff(!off)
    try {
      if (off) localStorage.removeItem(OFF_KEY)
      else localStorage.setItem(OFF_KEY, '1')
    } catch {
      // không lưu được thì thôi
    }
  }
  return { today, shown: off ? null : today, off, toggle }
}
