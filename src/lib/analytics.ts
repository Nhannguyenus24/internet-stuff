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

/**
 * Địa chỉ được phép gửi đi: bỏ phần # và mọi tham số, trừ nguồn truy cập (utm_*, gclid). Tham số có thể chứa dữ liệu
 * của người dùng — link chia sẻ JSON để cả nội dung trong `?d=`.
 */
function safeUrl(href: string): string {
  try {
    const u = new URL(href)
    const kept = new URLSearchParams([...u.searchParams].filter(([k]) => /^(utm_\w+|gclid)$/.test(k))).toString()
    return u.origin + u.pathname + (kept ? `?${kept}` : '')
  } catch {
    return ''
  }
}

/** Đặt cho mọi sự kiện, kể cả sự kiện GA tự gửi (session_start, scroll…), vì mặc định GA lấy nguyên location.href. */
function setPage(): void {
  window.gtag?.('set', { page_location: safeUrl(location.href), page_referrer: safeUrl(document.referrer) })
}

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
  setPage()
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
  setPage()
  window.gtag?.('event', 'page_view', { page_path: path, page_title: title, page_location: safeUrl(location.href) })
}

/** Gửi một sự kiện. Chỉ truyền mã công cụ / tên hành động — không bao giờ truyền nội dung hay tên file của người dùng. */
export function trackEvent(name: string, params: Record<string, string>): void {
  if (!GA_ID) return
  start()
  window.gtag?.('event', name, params)
}

let tool: string | undefined
/** Sự kiện đã gửi trong lượt mở công cụ này: mỗi loại chỉ tính một lần, để số liệu là "số lượt mở có dùng". */
let sent = new Set<string>()

/** Gọi mỗi lần đổi trang; `id` là công cụ đang mở (không có = trang chủ, trang nhóm…). */
export function enterTool(id: string | undefined): void {
  if (id === tool) return
  if (tool && id) trackEvent('tool_next', { from_tool: tool, tool: id })
  tool = id
  sent = new Set()
}

function once(key: string, name: string, params: Record<string, string> = {}): void {
  if (!tool || sent.has(key)) return
  sent.add(key)
  trackEvent(name, { tool, ...params })
}

/** Người dùng bắt đầu nhập liệu hoặc chọn file. */
export const trackStart = () => once('start', 'tool_start')
/** Người dùng lấy kết quả ra. */
export const trackResult = (method: 'copy' | 'download' | 'share') => once(method, 'tool_result', { method })

/** Nghe thao tác chung của mọi công cụ: nhập liệu trong <main> và bấm link tải về. Trả về hàm gỡ. */
export function watchUsage(): () => void {
  const onInput = (e: Event) => {
    if (e.target instanceof Element && e.target.closest('main')) trackStart()
  }
  const onClick = (e: Event) => {
    if (e.target instanceof Element && e.target.closest('a[download]')) trackResult('download')
  }
  document.addEventListener('input', onInput, true)
  document.addEventListener('change', onInput, true)
  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('input', onInput, true)
    document.removeEventListener('change', onInput, true)
    document.removeEventListener('click', onClick, true)
  }
}
