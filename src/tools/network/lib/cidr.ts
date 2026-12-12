import { locale, t } from '../../../i18n/index.ts'

/** Tính toán IPv4/IPv6 bằng BigInt. */
export type Family = 4 | 6

export interface Ip {
  family: Family
  value: bigint
}

export interface Cidr extends Ip {
  prefix: number
}

const bits = (family: Family) => (family === 4 ? 32 : 128)
const full = (family: Family) => (1n << BigInt(bits(family))) - 1n

export function parseIp(input: string): Ip | null {
  const s = input.trim()
  if (!s) return null
  if (!s.includes(':')) {
    const parts = s.split('.')
    if (parts.length !== 4) return null
    let value = 0n
    for (const p of parts) {
      if (!/^(0|[1-9]\d{0,2})$/.test(p)) return null
      const n = Number(p)
      if (n > 255) return null
      value = (value << 8n) | BigInt(n)
    }
    return { family: 4, value }
  }
  // IPv6, có thể kết thúc bằng IPv4 (::ffff:1.2.3.4)
  let text = s
  const lastColon = text.lastIndexOf(':')
  const tail = text.slice(lastColon + 1)
  if (tail.includes('.')) {
    const v4 = parseIp(tail)
    if (!v4 || v4.family !== 4) return null
    text = `${text.slice(0, lastColon + 1)}${(v4.value >> 16n).toString(16)}:${(v4.value & 0xffffn).toString(16)}`
  }
  const halves = text.split('::')
  if (halves.length > 2) return null
  const parse = (part: string) => (part === '' ? [] : part.split(':'))
  const head = parse(halves[0])
  const rest = halves.length === 2 ? parse(halves[1]) : []
  const missing = 8 - head.length - rest.length
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...rest]
  let value = 0n
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) return null
    value = (value << 16n) | BigInt(parseInt(g, 16))
  }
  return { family: 6, value }
}

export function ipGroups(value: bigint): number[] {
  const out: number[] = []
  for (let i = 7; i >= 0; i--) out.push(Number((value >> BigInt(i * 16)) & 0xffffn))
  return out
}

/** IPv6 viết gọn theo RFC 5952 (chữ thường, nén chuỗi 0 dài nhất ≥ 2 nhóm). */
export function formatIp(value: bigint, family: Family): string {
  if (family === 4) {
    return [24n, 16n, 8n, 0n].map((shift) => Number((value >> shift) & 0xffn)).join('.')
  }
  const groups = ipGroups(value)
  let bestStart = -1
  let bestLen = 0
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) {
      i++
      continue
    }
    let j = i
    while (j < 8 && groups[j] === 0) j++
    if (j - i > bestLen) {
      bestStart = i
      bestLen = j - i
    }
    i = j
  }
  const hex = groups.map((g) => g.toString(16))
  if (bestLen < 2) return hex.join(':')
  return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLen).join(':')}`
}

export function expandIp6(value: bigint): string {
  return ipGroups(value).map((g) => g.toString(16).padStart(4, '0')).join(':')
}

export function maskOf(prefix: number, family: Family): bigint {
  const total = bits(family)
  return prefix === 0 ? 0n : (full(family) >> BigInt(total - prefix)) << BigInt(total - prefix)
}

/** Mặt nạ dạng 255.255.255.0 → 24; null nếu các bit 1 không liền nhau. */
function maskToPrefix(mask: bigint): number | null {
  for (let p = 0; p <= 32; p++) if (maskOf(p, 4) === mask) return p
  return null
}

/**
 * Nhận "192.168.1.10/24", "192.168.1.10 255.255.255.0", "192.168.1.10/255.255.255.0",
 * "2001:db8::/32", hoặc chỉ một IP (coi như /32 hay /128).
 */
export function parseCidr(input: string): Cidr | string {
  const s = input.trim()
  if (!s) return t('Nhập một dải CIDR, ví dụ 192.168.1.0/24.')
  const m = /^(\S+?)(?:\s*\/\s*|\s+)(\S+)$/.exec(s)
  const ip = parseIp(m ? m[1] : s)
  if (!ip) return t('Địa chỉ IP không hợp lệ.')
  if (!m) return { ...ip, prefix: bits(ip.family) }
  const suffix = m[2]
  if (/^\d{1,3}$/.test(suffix)) {
    const prefix = Number(suffix)
    if (prefix > bits(ip.family)) return t('Tiền tố phải từ 0 đến {max}.', { max: bits(ip.family) })
    return { ...ip, prefix }
  }
  const mask = ip.family === 4 ? parseIp(suffix) : null
  if (mask && mask.family === 4) {
    const prefix = maskToPrefix(mask.value)
    if (prefix === null) return t('Subnet mask không hợp lệ (các bit 1 phải liền nhau).')
    return { ...ip, prefix }
  }
  return t('Phần sau dấu / phải là độ dài tiền tố (vd /24) hoặc subnet mask.')
}

const V4_RANGES: [string, string][] = [
  ['0.0.0.0/8', t('Mạng "này" (dành riêng)')],
  ['10.0.0.0/8', t('Nội bộ (RFC 1918)')],
  ['100.64.0.0/10', t('CGNAT của nhà mạng (RFC 6598)')],
  ['127.0.0.0/8', 'Loopback'],
  ['169.254.0.0/16', 'Link-local (APIPA)'],
  ['172.16.0.0/12', t('Nội bộ (RFC 1918)')],
  ['192.0.2.0/24', t('Dành cho tài liệu (TEST-NET-1)')],
  ['192.168.0.0/16', t('Nội bộ (RFC 1918)')],
  ['198.18.0.0/15', t('Đo kiểm hiệu năng')],
  ['198.51.100.0/24', t('Dành cho tài liệu (TEST-NET-2)')],
  ['203.0.113.0/24', t('Dành cho tài liệu (TEST-NET-3)')],
  ['224.0.0.0/4', 'Multicast'],
  ['240.0.0.0/4', t('Dành riêng')],
]

const PUBLIC_V6 = '2000::/3'

const V6_RANGES: [string, string][] = [
  ['::/128', t('Chưa xác định')],
  ['::1/128', 'Loopback'],
  ['::ffff:0:0/96', 'IPv4-mapped'],
  ['64:ff9b::/96', 'NAT64'],
  ['2001:db8::/32', t('Dành cho tài liệu')],
  ['2002::/16', '6to4'],
  ['fc00::/7', t('Nội bộ (Unique Local)')],
  ['fe80::/10', 'Link-local'],
  ['ff00::/8', 'Multicast'],
  [PUBLIC_V6, t('Công khai (Global Unicast)')],
]

export function contains(c: Cidr, ip: Ip): boolean {
  if (c.family !== ip.family) return false
  const mask = maskOf(c.prefix, c.family)
  return (c.value & mask) === (ip.value & mask)
}

/** Dải đặc biệt đầu tiên chứa `ip` (không có thì undefined). */
function matchRange(ip: Ip): [string, string] | undefined {
  const table = ip.family === 4 ? V4_RANGES : V6_RANGES
  return table.find(([range]) => {
    const c = parseCidr(range)
    return typeof c !== 'string' && contains(c, ip)
  })
}

export function addressKind(ip: Ip): string {
  const hit = matchRange(ip)
  if (hit) return hit[1]
  return ip.family === 4 ? t('Công khai') : t('Dành riêng / chưa cấp phát')
}

/** Địa chỉ định tuyến được trên Internet — không dựa vào nhãn hiển thị (nhãn đổi theo ngôn ngữ). */
export function isPublicIp(ip: Ip): boolean {
  const hit = matchRange(ip)
  return ip.family === 4 ? !hit : hit?.[0] === PUBLIC_V6
}

function v4Class(value: bigint): string {
  const first = Number(value >> 24n)
  if (first < 128) return 'A'
  if (first < 192) return 'B'
  if (first < 224) return 'C'
  if (first < 240) return 'D (multicast)'
  return t('E (dành riêng)')
}

export interface CidrInfo {
  family: Family
  prefix: number
  /** Địa chỉ người dùng nhập */
  address: string
  network: string
  /** Địa chỉ cuối dải (IPv4: broadcast) */
  last: string
  firstHost: string
  lastHost: string
  /** Tổng số địa chỉ trong dải */
  total: bigint
  /** Số host dùng được (IPv4 trừ network + broadcast, trừ /31 và /32) */
  usable: bigint
  mask: string
  wildcard: string | null
  maskBinary: string | null
  ipClass: string | null
  kind: string
  /** IP nhập vào có bit host khác 0 (không phải địa chỉ mạng) */
  hasHostBits: boolean
  canonical: string
}

export function describeCidr(c: Cidr): CidrInfo {
  const mask = maskOf(c.prefix, c.family)
  const network = c.value & mask
  const last = network | (full(c.family) ^ mask)
  const total = 1n << BigInt(bits(c.family) - c.prefix)
  const fmt = (v: bigint) => formatIp(v, c.family)
  const v4 = c.family === 4
  // IPv4: /31 (RFC 3021) và /32 không có network/broadcast riêng
  const plain = !v4 || c.prefix >= 31
  return {
    family: c.family,
    prefix: c.prefix,
    address: fmt(c.value),
    network: fmt(network),
    last: fmt(last),
    firstHost: fmt(plain ? network : network + 1n),
    lastHost: fmt(plain ? last : last - 1n),
    total,
    usable: plain ? total : total - 2n,
    mask: fmt(mask),
    wildcard: v4 ? fmt(full(4) ^ mask) : null,
    maskBinary: v4
      ? mask.toString(2).padStart(32, '0').replace(/(.{8})(?=.)/g, '$1.')
      : null,
    ipClass: v4 ? v4Class(c.value) : null,
    kind: addressKind({ family: c.family, value: network }),
    hasHostBits: network !== c.value,
    canonical: `${fmt(network)}/${c.prefix}`,
  }
}

/** Chia dải thành các subnet có tiền tố mới; chỉ trả `limit` dải đầu kèm tổng số. */
export function splitCidr(c: Cidr, newPrefix: number, limit = 256): { count: bigint; subnets: CidrInfo[] } {
  if (newPrefix < c.prefix || newPrefix > bits(c.family)) return { count: 0n, subnets: [] }
  const count = 1n << BigInt(newPrefix - c.prefix)
  const size = 1n << BigInt(bits(c.family) - newPrefix)
  const network = c.value & maskOf(c.prefix, c.family)
  const subnets: CidrInfo[] = []
  for (let i = 0n; i < count && i < BigInt(limit); i++) {
    subnets.push(describeCidr({ family: c.family, value: network + i * size, prefix: newPrefix }))
  }
  return { count, subnets }
}

export function formatCount(n: bigint): string {
  if (n < 10n ** 15n) return n.toLocaleString(locale())
  const s = n.toString()
  const mantissa = (Number(s.slice(0, 3)) / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `≈ ${mantissa} × 10^${s.length - 1}`
}
