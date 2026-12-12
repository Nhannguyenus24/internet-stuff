/** Đọc RSS 2.0 / RSS 1.0 (RDF) / Atom thành một cấu trúc JSON thống nhất. Thuần logic. */
import { XMLParser } from 'fast-xml-parser'
import { validateXml } from './convert.ts'
import { t } from '../../i18n/index.ts'

type Dict = Record<string, unknown>
const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)
const list = (v: unknown): unknown[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v])

/** Lấy chữ của một nút: chuỗi, số, hoặc { '#text': … } khi nút có thuộc tính. */
function text(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined
  if (Array.isArray(v)) return text(v[0])
  if (isDict(v)) return v['#text'] === undefined ? undefined : String(v['#text']).trim()
  const s = String(v).trim()
  return s === '' ? undefined : s
}

const attr = (v: unknown, name: string): string | undefined =>
  isDict(v) && v[`@_${name}`] !== undefined ? String(v[`@_${name}`]) : undefined

/** Ngày bất kỳ → ISO 8601; không đọc được thì giữ nguyên chuỗi gốc. */
function isoDate(v: unknown): string | undefined {
  const s = text(v)
  if (!s) return undefined
  const t = Date.parse(s)
  return Number.isNaN(t) ? s : new Date(t).toISOString()
}

/** Atom: chọn link rel="alternate" (hoặc không có rel); RSS: link là chữ. */
function atomLink(v: unknown, rel = 'alternate'): string | undefined {
  const links = list(v)
  const pick =
    links.find((l) => isDict(l) && (attr(l, 'rel') ?? 'alternate') === rel) ?? (rel === 'alternate' ? links[0] : undefined)
  return attr(pick, 'href') ?? (rel === 'alternate' ? text(pick) : undefined)
}

function prune<T extends Dict>(obj: T): T {
  for (const k of Object.keys(obj)) {
    const v = obj[k]
    if (v === undefined || (Array.isArray(v) && v.length === 0)) delete obj[k]
  }
  return obj
}

export interface FeedItem {
  title?: string
  link?: string
  id?: string
  published?: string
  updated?: string
  author?: string
  summary?: string
  content?: string
  categories?: string[]
  enclosures?: { url: string; type?: string; length?: number }[]
}

export interface Feed {
  format: 'RSS 2.0' | 'RSS 1.0 (RDF)' | 'Atom'
  title?: string
  link?: string
  description?: string
  language?: string
  updated?: string
  image?: string
  itemCount: number
  items: FeedItem[]
}

function rssItem(it: Dict): FeedItem {
  const guid = it.guid
  const enclosures = list(it.enclosure)
    .map((e) => ({ url: attr(e, 'url'), type: attr(e, 'type'), length: attr(e, 'length') }))
    .filter((e): e is { url: string; type: string | undefined; length: string | undefined } => !!e.url)
    .map((e) => prune({ url: e.url, type: e.type, length: e.length && /^\d+$/.test(e.length) ? Number(e.length) : undefined }))
  return prune({
    title: text(it.title),
    link: text(it.link) ?? atomLink(it['atom:link']),
    id: text(guid) ?? attr(it, 'rdf:about'),
    published: isoDate(it.pubDate ?? it['dc:date']),
    author: text(it.author) ?? text(it['dc:creator']),
    summary: text(it.description),
    content: text(it['content:encoded']),
    categories: list(it.category).map(text).filter((c): c is string => !!c),
    enclosures,
  }) as FeedItem
}

function atomEntry(e: Dict): FeedItem {
  const author = list(e.author)
    .map((a) => (isDict(a) ? text(a.name) : text(a)))
    .filter(Boolean)
    .join(', ')
  const enclosures = list(e.link)
    .filter((l) => attr(l, 'rel') === 'enclosure' && attr(l, 'href'))
    .map((l) => {
      const length = attr(l, 'length')
      return prune({
        url: attr(l, 'href') as string,
        type: attr(l, 'type'),
        length: length && /^\d+$/.test(length) ? Number(length) : undefined,
      })
    })
  return prune({
    title: text(e.title),
    link: atomLink(e.link),
    id: text(e.id),
    published: isoDate(e.published),
    updated: isoDate(e.updated),
    author: author || undefined,
    summary: text(e.summary),
    content: text(e.content),
    categories: list(e.category)
      .map((c) => attr(c, 'term') ?? text(c))
      .filter((c): c is string => !!c),
    enclosures,
  }) as FeedItem
}

export function parseFeedRaw(xml: string): Dict {
  validateXml(xml)
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    // Giữ nguyên chữ (tiêu đề "007", guid số…) — không tự ép kiểu
    parseTagValue: false,
    parseAttributeValue: false,
    ignoreDeclaration: true,
    ignorePiTags: true,
    trimValues: true,
  })
  return parser.parse(xml) as Dict
}

/** Ném Error nếu XML hợp lệ nhưng không phải RSS/Atom. */
export function normalizeFeed(raw: Dict): Feed {
  if (isDict(raw.rss) && isDict(raw.rss.channel)) {
    const ch = raw.rss.channel
    const items = list(ch.item).filter(isDict).map(rssItem)
    return prune({
      format: 'RSS 2.0' as const,
      title: text(ch.title),
      link: list(ch.link).map(text).find(Boolean) ?? atomLink(ch['atom:link']),
      description: text(ch.description),
      language: text(ch.language),
      updated: isoDate(ch.lastBuildDate ?? ch.pubDate),
      image: isDict(ch.image) ? text(ch.image.url) : undefined,
      itemCount: items.length,
      items,
    }) as Feed
  }
  if (isDict(raw.feed)) {
    const f = raw.feed
    const items = list(f.entry).filter(isDict).map(atomEntry)
    return prune({
      format: 'Atom' as const,
      title: text(f.title),
      link: atomLink(f.link),
      description: text(f.subtitle),
      language: attr(f, 'xml:lang'),
      updated: isoDate(f.updated),
      image: text(f.logo) ?? text(f.icon),
      itemCount: items.length,
      items,
    }) as Feed
  }
  if (isDict(raw['rdf:RDF'])) {
    const rdf = raw['rdf:RDF']
    const ch = isDict(rdf.channel) ? rdf.channel : {}
    const items = list(rdf.item).filter(isDict).map(rssItem)
    return prune({
      format: 'RSS 1.0 (RDF)' as const,
      title: text(ch.title),
      link: text(ch.link),
      description: text(ch.description),
      language: text(ch['dc:language']),
      updated: isoDate(ch['dc:date']),
      itemCount: items.length,
      items,
    }) as Feed
  }
  throw new Error(t('Đây là XML hợp lệ nhưng không phải RSS hay Atom (không thấy thẻ <rss>, <feed> hoặc <rdf:RDF>).'))
}
