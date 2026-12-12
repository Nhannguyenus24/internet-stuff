import { createElement, Fragment, type ReactNode } from 'react'

/**
 * Đa ngôn ngữ.
 *
 * - Chuỗi tiếng Việt trong mã nguồn chính là khoá: `t('Chép')`, `t('Dòng {line}, cột {column}', { line, column })`.
 * - Bản dịch nằm ở `locales/<mã>.json` dạng { "<chuỗi tiếng Việt>": "<bản dịch>" }; thiếu khoá thì hiện tiếng Việt.
 * - Ngôn ngữ nằm ngay trong địa chỉ: `/en/json/format`, `/vi/json/format`… để công cụ tìm kiếm lập chỉ mục
 *   từng ngôn ngữ như một trang riêng. Địa chỉ không có mã ngôn ngữ được chuyển tới ngôn ngữ đoán theo trình duyệt.
 * - Ngôn ngữ được nạp MỘT lần trước khi app khởi động (xem main.tsx) và đổi ngôn ngữ thì tải lại trang,
 *   nên `t()` là hàm thường: gọi được ở mọi nơi, kể cả hằng số cấp module và file không phải React.
 * - Một chữ tiếng Việt mang hai nghĩa thì tách khoá bằng hậu tố ngữ cảnh: `t('Từ@@words')` (xem `t`).
 * - Tham số đầu của `t` / `tRich` phải là chuỗi viết thẳng (không nối chuỗi, không biến) để
 *   `npm run i18n:check` quét được.
 */
export interface Language {
  code: string
  /** Tên ngôn ngữ viết bằng chính ngôn ngữ đó */
  name: string
  /** Thẻ BCP 47 dùng cho Intl (định dạng số, ngày giờ) */
  locale: string
  rtl?: boolean
}

export const LANGUAGES: Language[] = [
  { code: 'vi', name: 'Tiếng Việt', locale: 'vi-VN' },
  { code: 'en', name: 'English', locale: 'en-US' },
  { code: 'zh', name: '简体中文', locale: 'zh-CN' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN-u-nu-latn' },
  { code: 'es', name: 'Español', locale: 'es-ES' },
  { code: 'fr', name: 'Français', locale: 'fr-FR' },
  { code: 'ar', name: 'العربية', locale: 'ar-u-nu-latn', rtl: true },
  { code: 'pt', name: 'Português', locale: 'pt-BR' },
  { code: 'ru', name: 'Русский', locale: 'ru-RU' },
  { code: 'ja', name: '日本語', locale: 'ja-JP' },
]

const STORAGE_KEY = 'internet-stuff-lang'
const SOURCE = 'vi'
const FALLBACK = 'en'

const catalogs = import.meta.glob<{ default: Record<string, string> }>('./locales/*.json')

let current: Language = LANGUAGES[0]
let dict: Record<string, string> = {}

function detect(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved
  } catch {
    // không đọc được localStorage thì đoán theo trình duyệt
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = tag.toLowerCase().split('-')[0]
    if (LANGUAGES.some((l) => l.code === code)) return code
  }
  return FALLBACK
}

/** Mã ngôn ngữ ở đầu đường dẫn (`/en/...`), nếu có. */
function fromPath(pathname: string): string | undefined {
  const seg = pathname.split('/')[1]
  return LANGUAGES.some((l) => l.code === seg) ? seg : undefined
}

/** Đường dẫn hiện tại bỏ phần mã ngôn ngữ: `/en/json/format` → `/json/format`. */
function pathWithoutLanguage(): string {
  const code = fromPath(location.pathname)
  return code ? location.pathname.slice(code.length + 1) || '/' : location.pathname
}

/**
 * Gọi một lần trước khi nạp phần còn lại của app. Trả về `false` khi trang sắp được chuyển sang địa chỉ có
 * mã ngôn ngữ (app không cần khởi động).
 */
export async function initI18n(): Promise<boolean> {
  const inUrl = fromPath(location.pathname)
  if (!inUrl) {
    // Địa chỉ kiểu cũ `/#/json/format?d=…` (link đã chia sẻ trước đây) vẫn mở đúng trang
    const legacy = location.hash.startsWith('#/') ? location.hash.slice(1) : ''
    const rest = legacy || `${location.pathname}${location.search}${location.hash}`
    location.replace(`/${detect()}${rest.startsWith('/') ? rest : `/${rest}`}`)
    return false
  }
  const code = inUrl
  current = LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]
  if (current.code !== SOURCE) {
    try {
      dict = (await catalogs[`./locales/${current.code}.json`]()).default
    } catch {
      dict = {} // không nạp được bản dịch → hiện tiếng Việt
    }
  }
  document.documentElement.lang = current.code
  document.documentElement.dir = current.rtl ? 'rtl' : 'ltr'
  document.title = t('Internet Stuff — công cụ trực tuyến miễn phí, không cần đăng ký')
  return true
}

/** Ngôn ngữ đang dùng. */
export const language = (): Language => current
/** Thẻ BCP 47 cho `Intl.*` và `toLocaleString` — dùng thay cho 'vi-VN' viết cứng. */
export const locale = (): string => current.locale
export const isRtl = (): boolean => !!current.rtl
/** Tiền tố đường dẫn của ngôn ngữ đang dùng, vd `/en` — dùng làm basename cho router và khi tự dựng link. */
export const basePath = (): string => `/${current.code}`

/** Lưu lựa chọn rồi tải lại trang để mọi chuỗi (kể cả hằng số cấp module) dùng ngôn ngữ mới. */
export function setLanguage(code: string): void {
  if (code === current.code) return
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // không lưu được thì thôi
  }
  location.assign(`/${code}${pathWithoutLanguage()}${location.search}`)
}

type Params = Record<string, string | number>

const fill = (s: string, params?: Params) =>
  params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s

/** Bản dịch của khoá; không có thì trả về chính chuỗi tiếng Việt (bỏ phần `@@ngữ-cảnh`). */
const lookup = (key: string): string => dict[key] ?? (key.includes('@@') ? key.slice(0, key.indexOf('@@')) : key)

/**
 * Dịch một chuỗi. `{tên}` trong chuỗi được thay bằng `params.tên`.
 * Cùng một chữ tiếng Việt nhưng nghĩa khác nhau thì thêm hậu tố ngữ cảnh để tách khoá:
 * `t('Từ')` (from) và `t('Từ@@words')` (words) — tiếng Việt vẫn hiện "Từ".
 */
export function t(key: string, params?: Params): string {
  return fill(lookup(key), params)
}

type RichParams = Record<string, ReactNode | ((children: string) => ReactNode)>

/**
 * Dịch chuỗi có phần tử React bên trong:
 * `tRich('<b>XML hợp lệ.</b> Có {count} phần tử.', { b: (c) => <b>{c}</b>, count })`.
 * `<tên>…</tên>` gọi `params.tên(nội dung)`; `{tên}` chèn `params.tên`. Thẻ không lồng nhau.
 */
export function tRich(key: string, params: RichParams): ReactNode {
  const s = lookup(key)
  const out: ReactNode[] = []
  const re = /<(\w+)>(.*?)<\/\1>|\{(\w+)\}/gs
  let last = 0
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push(s.slice(last, m.index))
    const [whole, tag, inner, name] = m
    if (tag) {
      const render = params[tag]
      const text = inner.replace(/\{(\w+)\}/g, (mm, k: string) => {
        const v = params[k]
        return typeof v === 'string' || typeof v === 'number' ? String(v) : mm
      })
      out.push(typeof render === 'function' ? render(text) : text)
    } else {
      const v = params[name]
      out.push(v === undefined || typeof v === 'function' ? whole : v)
    }
    last = m.index + whole.length
  }
  if (last < s.length) out.push(s.slice(last))
  return createElement(Fragment, null, ...out)
}
