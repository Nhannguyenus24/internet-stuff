/**
 * Tiêu đề và mô tả trang — dùng chung cho app (tiêu đề tab) và scripts/prerender.mjs (HTML tĩnh cho Google), để hai
 * nơi luôn khớp nhau. Tham số `t` cho phép prerender truyền bộ dịch của từng ngôn ngữ; trong app dùng mặc định.
 */
import { t as translate } from '../i18n/index.ts'

type Translate = (key: string, params?: Record<string, string | number>) => string

/** Bề rộng hiển thị gần đúng: chữ CJK rộng gấp đôi chữ Latin. Google cắt tiêu đề quá khoảng 600px (~65 chữ Latin). */
const width = (s: string) => [...s].reduce((n, c) => n + (c.codePointAt(0)! >= 0x2e80 ? 2 : 1), 0)
const MAX_TITLE = 65

/** Nối các câu: sau dấu chấm kiểu CJK (。！？) không cần khoảng trắng. */
const sentences = (...parts: string[]) => parts.reduce((a, b) => a + (/[。！？]$/.test(a) ? '' : ' ') + b)

/** Các điểm mạnh hiện ở trang chủ (và trên ảnh xem trước). */
export const sellingPoints = (t: Translate = translate) => [
  t('Miễn phí'),
  t('Không cần đăng ký'),
  t('Không quảng cáo'),
  t('File không rời khỏi máy'),
]

export const homeTitle = (t: Translate = translate) => t('Internet Stuff — công cụ trực tuyến miễn phí, không cần đăng ký')

export const homeDescription = (count: number, t: Translate = translate) =>
  sentences(t('{count} công cụ miễn phí, không cần đăng ký, không quảng cáo.', { count }), t('Phần lớn chạy ngay trên trình duyệt — file không rời khỏi máy.'))

/** `name` là tên công cụ đã dịch. Tên dài thì rút phần đuôi để tiêu đề không bị Google cắt. */
export function toolTitle(name: string, t: Translate = translate): string {
  const full = `${name} – ${t('Miễn phí, không cần đăng ký')} | Internet Stuff`
  return width(full) <= MAX_TITLE ? full : `${name} – ${t('Miễn phí trực tuyến')} | Internet Stuff`
}

/** Tiêu đề trang riêng của một nhóm; `category` là tên nhóm đã dịch. Dùng làm cả <h1>. */
export const categoryHeading = (category: string, count: number, t: Translate = translate) =>
  t('{category}: {count} công cụ trực tuyến miễn phí', { category, count })

export function categoryTitle(category: string, count: number, t: Translate = translate): string {
  const full = `${categoryHeading(category, count, t)} | Internet Stuff`
  return width(full) <= MAX_TITLE ? full : categoryHeading(category, count, t)
}

/** `names` là tên các công cụ trong nhóm (đã dịch). Cắt bớt để mô tả không quá ~160 chữ. */
export function categoryDescription(names: string[], t: Translate = translate): string {
  const make = (list: string) => t('{count} công cụ miễn phí, không cần đăng ký: {list}.', { count: names.length, list })
  const sep = t(', @@list')
  let n = names.length
  while (n > 2 && width(make(names.slice(0, n).join(sep) + (n < names.length ? '…' : ''))) > 160) n--
  // Danh sách bị cắt thì bỏ dấu chấm cuối câu ngay sau "…"
  return make(names.slice(0, n).join(sep) + (n < names.length ? '…' : '')).replace(/…[.。।]$/, '…')
}

/** Câu về quyền riêng tư của một công cụ; `online` lấy từ ToolDef. */
export const toolPrivacy = (online: boolean | undefined, t: Translate = translate) =>
  online
    ? t('Công cụ này cần kết nối tới dịch vụ bên ngoài — trang ghi rõ dữ liệu nào được gửi đi.')
    : t('Xử lý ngay trên máy bạn — dữ liệu không được tải lên đâu cả.')

/** `description` là mô tả công cụ đã dịch. Công cụ `online` thì không kèm lời hứa xử lý trên máy. */
export const toolDescription = (description: string, online: boolean | undefined, t: Translate = translate) =>
  sentences(t('Miễn phí, không cần đăng ký, không quảng cáo.'), description, ...(online ? [] : [toolPrivacy(false, t)]))
