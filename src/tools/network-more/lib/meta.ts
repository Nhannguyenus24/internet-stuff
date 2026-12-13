/** Đọc thẻ meta / Open Graph / Twitter Card từ HTML (dùng DOMParser — không chạy script nào của trang). */

export interface PageMeta {
  /** <title> */
  title: string | null
  /** Toàn bộ meta theo khoá viết thường (property hoặc name), giữ mọi giá trị */
  tags: Map<string, string[]>
  canonical: string | null
  icon: string | null
  lang: string | null
  /** URL gốc dùng để đổi đường dẫn tương đối */
  base: string | null
}

export function parseMeta(html: string, pageUrl: string | null): PageMeta {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let base = pageUrl
  const baseHref = doc.querySelector('base[href]')?.getAttribute('href')
  if (baseHref) {
    try {
      base = new URL(baseHref, pageUrl ?? undefined).href
    } catch {
      // <base> hỏng → giữ URL trang
    }
  }
  const tags = new Map<string, string[]>()
  for (const el of doc.querySelectorAll('meta')) {
    const key = (el.getAttribute('property') ?? el.getAttribute('name') ?? el.getAttribute('itemprop') ?? '').trim().toLowerCase()
    const content = el.getAttribute('content')
    if (!key || content === null) continue
    const list = tags.get(key) ?? []
    list.push(content.trim())
    tags.set(key, list)
  }
  const linkHref = (sel: string) => doc.querySelector(sel)?.getAttribute('href')?.trim() ?? null
  return {
    title: doc.querySelector('title')?.textContent?.replace(/\s+/g, ' ').trim() || null,
    tags,
    canonical: linkHref('link[rel~="canonical" i]'),
    icon: linkHref('link[rel~="icon" i]') ?? linkHref('link[rel="apple-touch-icon" i]'),
    lang: doc.documentElement.getAttribute('lang'),
    base,
  }
}

export function tag(meta: PageMeta, key: string): string | null {
  const v = meta.tags.get(key)?.find((x) => x !== '')
  return v ?? null
}

/** Đổi URL tương đối thành tuyệt đối theo base; null nếu không đổi được. */
export function absolute(meta: PageMeta, url: string | null): string | null {
  if (!url) return null
  try {
    return new URL(url, meta.base ?? undefined).href
  } catch {
    return null
  }
}

export function isAbsoluteHttp(url: string): boolean {
  return /^https?:\/\//i.test(url.trim())
}

/** Các giá trị mà từng nền tảng thật sự dùng (có tính thứ tự dự phòng). */
export function resolved(meta: PageMeta) {
  const ogTitle = tag(meta, 'og:title')
  const ogDesc = tag(meta, 'og:description')
  const desc = tag(meta, 'description')
  const ogImage = tag(meta, 'og:image') ?? tag(meta, 'og:image:url') ?? tag(meta, 'og:image:secure_url')
  const twImage = tag(meta, 'twitter:image') ?? tag(meta, 'twitter:image:src')
  const url = absolute(meta, tag(meta, 'og:url') ?? meta.canonical) ?? meta.base
  let host = ''
  try {
    host = url ? new URL(url).hostname.replace(/^www\./, '') : ''
  } catch {
    host = ''
  }
  return {
    url,
    host,
    siteName: tag(meta, 'og:site_name'),
    title: ogTitle ?? meta.title,
    description: ogDesc ?? desc,
    image: absolute(meta, ogImage),
    imageAlt: tag(meta, 'og:image:alt'),
    twitterCard: tag(meta, 'twitter:card'),
    twitterTitle: tag(meta, 'twitter:title') ?? ogTitle ?? meta.title,
    twitterDescription: tag(meta, 'twitter:description') ?? ogDesc ?? desc,
    twitterImage: absolute(meta, twImage ?? ogImage),
    /** Google dùng <title> và meta description, không dùng og: */
    googleTitle: meta.title ?? ogTitle,
    googleDescription: desc ?? ogDesc,
    icon: absolute(meta, meta.icon ?? '/favicon.ico'),
  }
}
