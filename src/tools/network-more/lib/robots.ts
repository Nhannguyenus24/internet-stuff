/**
 * robots.txt theo RFC 9309 và cách Google đọc: nhóm theo user-agent (lấy nhóm cụ thể nhất, gộp các nhóm trùng tên),
 * luật dài nhất thắng, hoà thì allow thắng; hỗ trợ * và $ ở cuối.
 */

export interface RobotsRule {
  type: 'allow' | 'disallow'
  path: string
  line: number
}

export interface RobotsGroup {
  agents: string[]
  rules: RobotsRule[]
  crawlDelay: string | null
  line: number
}

export interface ParsedRobots {
  groups: RobotsGroup[]
  sitemaps: string[]
  /** Dòng không hiểu hoặc sai vị trí */
  warnings: { line: number; text: string; kind: 'unknown' | 'orphan' | 'syntax' }[]
}

export function parseRobots(text: string): ParsedRobots {
  const groups: RobotsGroup[] = []
  const sitemaps: string[] = []
  const warnings: ParsedRobots['warnings'] = []
  let current: RobotsGroup | null = null
  /** Đang đọc chuỗi dòng user-agent liên tiếp (chưa gặp luật) */
  let collectingAgents = false
  text.replace(/^﻿/, '').split(/\r\n|\r|\n/).forEach((rawLine, i) => {
    const line = i + 1
    const content = rawLine.replace(/#.*$/, '').trim()
    if (!content) return
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(content)
    if (!m) {
      warnings.push({ line, text: rawLine.trim(), kind: 'syntax' })
      return
    }
    const key = m[1].toLowerCase()
    const value = m[2].trim()
    if (key === 'user-agent') {
      if (!collectingAgents || !current) {
        current = { agents: [], rules: [], crawlDelay: null, line }
        groups.push(current)
        collectingAgents = true
      }
      current.agents.push(value)
      return
    }
    if (key === 'sitemap') {
      sitemaps.push(value)
      return
    }
    if (key === 'allow' || key === 'disallow') {
      collectingAgents = false
      if (!current) {
        warnings.push({ line, text: rawLine.trim(), kind: 'orphan' })
        return
      }
      current.rules.push({ type: key, path: value, line })
      return
    }
    if (key === 'crawl-delay') {
      collectingAgents = false
      if (current) current.crawlDelay = value
      else warnings.push({ line, text: rawLine.trim(), kind: 'orphan' })
      return
    }
    if (key !== 'host' && key !== 'clean-param') warnings.push({ line, text: rawLine.trim(), kind: 'unknown' })
  })
  return { groups, sitemaps, warnings }
}

/** Phần tên của user-agent (Googlebot/2.1 → googlebot). */
export function productToken(ua: string): string {
  const s = ua.trim()
  // Chuỗi UA đầy đủ của trình duyệt: tìm tên bot quen thuộc trong đó
  const known = /\b([A-Za-z][A-Za-z0-9_-]*(?:bot|crawler|spider|Agent|User|Extended|Scraper))\b/i.exec(s)
  if (/^mozilla\//i.test(s) && known) return known[1].toLowerCase()
  return (/^[A-Za-z_-]+/.exec(s)?.[0] ?? s).toLowerCase()
}

/** Nhóm áp dụng cho một crawler: tên khớp chính xác (không phân biệt hoa thường), không có thì nhóm '*'. */
export function selectGroups(parsed: ParsedRobots, ua: string): { groups: RobotsGroup[]; matchedAgent: string | null } {
  const token = productToken(ua)
  const specific = parsed.groups.filter((g) => g.agents.some((a) => a.toLowerCase().replace(/\/.*$/, '').trim() === token && a !== '*'))
  if (specific.length) return { groups: specific, matchedAgent: token }
  // Googlebot-Image, Googlebot-News… không có nhóm riêng thì theo nhóm Googlebot
  if (token.startsWith('googlebot-')) {
    const parent = parsed.groups.filter((g) => g.agents.some((a) => a.toLowerCase().trim() === 'googlebot'))
    if (parent.length) return { groups: parent, matchedAgent: 'googlebot' }
  }
  const star = parsed.groups.filter((g) => g.agents.some((a) => a.trim() === '*'))
  return { groups: star, matchedAgent: star.length ? '*' : null }
}

/** Chuẩn hoá percent-encoding để so khớp: giải mã ký tự không đặc biệt, viết hoa mã hex. */
function normalizePath(p: string): string {
  return p.replace(/%([0-9a-fA-F]{2})/g, (_, hex: string) => {
    const c = parseInt(hex, 16)
    const ch = String.fromCharCode(c)
    return /[A-Za-z0-9\-._~]/.test(ch) ? ch : `%${hex.toUpperCase()}`
  }).replace(/[^\x21-\x7e]/g, (ch) =>
    [...new TextEncoder().encode(ch)].map((b) => `%${b.toString(16).toUpperCase().padStart(2, '0')}`).join(''),
  )
}

export function patternMatches(pattern: string, path: string): boolean {
  const p = normalizePath(pattern)
  const anchored = p.endsWith('$')
  const body = anchored ? p.slice(0, -1) : p
  const re = new RegExp(`^${body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}${anchored ? '$' : ''}`)
  return re.test(normalizePath(path))
}

export interface Verdict {
  allowed: boolean
  rule: RobotsRule | null
  groups: RobotsGroup[]
  matchedAgent: string | null
  /** Mọi luật khớp, để giải thích */
  matches: RobotsRule[]
}

/** Đường dẫn + query của URL (hoặc chuỗi bắt đầu bằng /). */
export function pathOf(input: string): string {
  const s = input.trim()
  if (s.startsWith('/')) return s
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`)
    return u.pathname + u.search
  } catch {
    return `/${s}`
  }
}

export function check(parsed: ParsedRobots, ua: string, url: string): Verdict {
  const path = pathOf(url)
  const { groups, matchedAgent } = selectGroups(parsed, ua)
  if (path === '/robots.txt') return { allowed: true, rule: null, groups, matchedAgent, matches: [] }
  const matches = groups
    .flatMap((g) => g.rules)
    .filter((r) => r.path !== '' && patternMatches(r.path, path))
  let best: RobotsRule | null = null
  for (const r of matches) {
    const len = normalizePath(r.path).length
    const bestLen = best ? normalizePath(best.path).length : -1
    if (len > bestLen || (len === bestLen && r.type === 'allow' && best?.type === 'disallow')) best = r
  }
  return { allowed: !best || best.type === 'allow', rule: best, groups, matchedAgent, matches }
}

// ---------- Tạo robots.txt ----------

export interface BuilderGroup {
  agents: string[]
  allow: string[]
  disallow: string[]
  crawlDelay: string
}

export function buildRobots(groups: BuilderGroup[], sitemaps: string[], comment?: string): string {
  const lines: string[] = []
  if (comment) lines.push(...comment.split('\n').map((l) => `# ${l}`), '')
  for (const g of groups) {
    const agents = g.agents.map((a) => a.trim()).filter(Boolean)
    if (agents.length === 0) continue
    for (const a of agents) lines.push(`User-agent: ${a}`)
    const allow = g.allow.map((p) => p.trim()).filter(Boolean)
    const disallow = g.disallow.map((p) => p.trim()).filter(Boolean)
    for (const p of allow) lines.push(`Allow: ${p}`)
    for (const p of disallow) lines.push(`Disallow: ${p}`)
    if (allow.length === 0 && disallow.length === 0) lines.push('Disallow:')
    if (g.crawlDelay.trim()) lines.push(`Crawl-delay: ${g.crawlDelay.trim()}`)
    lines.push('')
  }
  const maps = sitemaps.map((s) => s.trim()).filter(Boolean)
  for (const s of maps) lines.push(`Sitemap: ${s}`)
  return `${lines.join('\n').trimEnd()}\n`
}

/** Bot AI thu thập dữ liệu huấn luyện / trả lời — để chặn hàng loạt. */
export const AI_CRAWLERS: { ua: string; owner: string }[] = [
  { ua: 'GPTBot', owner: 'OpenAI' },
  { ua: 'ChatGPT-User', owner: 'OpenAI' },
  { ua: 'OAI-SearchBot', owner: 'OpenAI' },
  { ua: 'ClaudeBot', owner: 'Anthropic' },
  { ua: 'Claude-User', owner: 'Anthropic' },
  { ua: 'Claude-SearchBot', owner: 'Anthropic' },
  { ua: 'anthropic-ai', owner: 'Anthropic' },
  { ua: 'Google-Extended', owner: 'Google (Gemini)' },
  { ua: 'Applebot-Extended', owner: 'Apple' },
  { ua: 'CCBot', owner: 'Common Crawl' },
  { ua: 'PerplexityBot', owner: 'Perplexity' },
  { ua: 'Perplexity-User', owner: 'Perplexity' },
  { ua: 'Bytespider', owner: 'ByteDance' },
  { ua: 'meta-externalagent', owner: 'Meta' },
  { ua: 'FacebookBot', owner: 'Meta' },
  { ua: 'Amazonbot', owner: 'Amazon' },
  { ua: 'cohere-ai', owner: 'Cohere' },
  { ua: 'MistralAI-User', owner: 'Mistral' },
  { ua: 'DuckAssistBot', owner: 'DuckDuckGo' },
  { ua: 'Diffbot', owner: 'Diffbot' },
  { ua: 'Timpibot', owner: 'Timpi' },
  { ua: 'omgili', owner: 'Webz.io' },
  { ua: 'ImagesiftBot', owner: 'ImageSift' },
]

/** Crawler hay gặp cho ô chọn ở phần kiểm tra. */
export const COMMON_AGENTS = [
  'Googlebot', 'Googlebot-Image', 'Googlebot-News', 'Bingbot', 'coccocbot-web', 'YandexBot', 'Baiduspider', 'DuckDuckBot',
  'Applebot', 'facebookexternalhit', 'Twitterbot', 'LinkedInBot', 'Slurp', 'AhrefsBot', 'SemrushBot',
  ...AI_CRAWLERS.map((a) => a.ua),
]
