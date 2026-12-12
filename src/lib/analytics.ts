/**
 * Google Analytics 4. Chỉ bật khi build có biến môi trường `VITE_GA_ID` (dạng `G-XXXXXXXXXX`);
 * không có thì mọi hàm ở đây không làm gì và trang không tải mã của Google.
 */
const GA_ID: string | undefined = import.meta.env.VITE_GA_ID

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

let started = false

function start(): void {
  if (started || !GA_ID) return
  started = true
  window.dataLayer = window.dataLayer ?? []
  // gtag.js yêu cầu đẩy đúng đối tượng `arguments`
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  window.gtag('js', new Date())
  // Tự gửi page_view theo từng lần đổi trang (app một trang nên không để GA tự gửi)
  window.gtag('config', GA_ID, { send_page_view: false })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(script)
}

/** Ghi nhận một lượt xem trang. */
export function trackPageView(path: string, title: string): void {
  if (!GA_ID) return
  start()
  window.gtag?.('event', 'page_view', { page_path: path, page_title: title, page_location: location.href })
}
