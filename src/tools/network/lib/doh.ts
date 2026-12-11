/** DNS-over-HTTPS dạng JSON, gọi thẳng từ trình duyệt. Chỉ gồm các dịch vụ có bật CORS (đã kiểm). */
export interface DohProvider {
  id: string
  name: string
  location: string
  url: string
}

export const DOH_PROVIDERS: DohProvider[] = [
  { id: 'cloudflare', name: 'Cloudflare (1.1.1.1)', location: 'Toàn cầu (anycast)', url: 'https://cloudflare-dns.com/dns-query' },
  { id: 'google', name: 'Google (8.8.8.8)', location: 'Toàn cầu (anycast)', url: 'https://dns.google/resolve' },
  { id: 'alidns', name: 'AliDNS (223.5.5.5)', location: 'Trung Quốc / châu Á', url: 'https://dns.alidns.com/resolve' },
]

export const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'] as const
export type RecordType = (typeof RECORD_TYPES)[number] | 'PTR'

const TYPE_NAMES: Record<number, string> = {
  1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 46: 'RRSIG', 257: 'CAA',
}

const RCODES: Record<number, string> = {
  0: 'NOERROR', 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED',
}

export interface DnsAnswer {
  name: string
  type: string
  ttl: number | null
  data: string
}

export interface DnsResult {
  /** NOERROR, NXDOMAIN, SERVFAIL… */
  status: string
  answers: DnsAnswer[]
  /** Resolver đã xác thực DNSSEC */
  authenticated: boolean
  ms: number
}

export async function dohQuery(provider: DohProvider, name: string, type: RecordType): Promise<DnsResult> {
  const started = performance.now()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const res = await fetch(`${provider.url}?${new URLSearchParams({ name, type })}`, {
      headers: { accept: 'application/dns-json' },
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`${provider.name} trả về mã ${res.status}`)
    const body = (await res.json()) as {
      Status: number
      AD?: boolean
      Answer?: { name: string; type: number; TTL?: number; data: string }[]
    }
    return {
      status: RCODES[body.Status] ?? `RCODE ${body.Status}`,
      authenticated: Boolean(body.AD),
      ms: Math.round(performance.now() - started),
      answers: (body.Answer ?? [])
        .filter((a) => a.type !== 46)
        .map((a) => ({
          name: a.name.replace(/\.$/, ''),
          type: TYPE_NAMES[a.type] ?? `TYPE${a.type}`,
          ttl: a.TTL ?? null,
          data: a.data,
        })),
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error(`${provider.name} không trả lời kịp`, { cause: e })
    if (e instanceof TypeError) throw new Error(`Không kết nối được tới ${provider.name}`, { cause: e })
    throw e
  } finally {
    clearTimeout(timer)
  }
}

/** Tên miền ngược để hỏi bản ghi PTR của một IP. */
export function reverseName(ip: string, groups?: number[]): string {
  if (!groups) return `${ip.split('.').reverse().join('.')}.in-addr.arpa`
  return `${groups
    .map((g) => g.toString(16).padStart(4, '0'))
    .join('')
    .split('')
    .reverse()
    .join('.')}.ip6.arpa`
}

export function formatTtl(ttl: number | null): string {
  if (ttl === null) return '—'
  if (ttl < 60) return `${ttl} giây`
  if (ttl < 3600) return `${Math.round(ttl / 60)} phút`
  if (ttl < 86400) return `${+(ttl / 3600).toFixed(1)} giờ`
  return `${+(ttl / 86400).toFixed(1)} ngày`
}
