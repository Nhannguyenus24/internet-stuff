/**
 * Phân tích các bản ghi DNS bảo vệ tên miền email: SPF (RFC 7208), DMARC (RFC 7489), DKIM (RFC 6376),
 * MTA-STS (RFC 8461), TLS-RPT (RFC 8460), BIMI. Chỉ là hàm thuần — phần hỏi DNS nằm ở trang.
 */

/**
 * Dữ liệu TXT từ DoH JSON: Cloudflare trả `"chuỗi 1" "chuỗi 2"` (có ngoặc, có thể chia nhiều đoạn 255 byte),
 * Google trả đã ghép sẵn không ngoặc. Ghép lại thành một chuỗi như máy chủ thư đọc.
 */
export function joinTxt(data: string): string {
  const s = data.trim()
  if (!s.startsWith('"')) return s
  let out = ''
  let i = 0
  while (i < s.length) {
    if (s[i] !== '"') {
      i++
      continue
    }
    i++
    while (i < s.length && s[i] !== '"') {
      if (s[i] === '\\' && i + 1 < s.length) {
        // \DDD (mã thập phân) hoặc \x
        const dec = /^\d{3}/.exec(s.slice(i + 1, i + 4))
        if (dec) {
          out += String.fromCharCode(Number(dec[0]))
          i += 4
        } else {
          out += s[i + 1]
          i += 2
        }
        continue
      }
      out += s[i++]
    }
    i++
  }
  return out
}

/** Cặp tag=value tách bằng ; (DMARC, DKIM, MTA-STS, TLS-RPT, BIMI). Khoá viết thường. */
export function parseTags(record: string): Map<string, string> {
  const tags = new Map<string, string>()
  for (const part of record.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 0) continue
    const key = part.slice(0, eq).trim().toLowerCase()
    if (key && !tags.has(key)) tags.set(key, part.slice(eq + 1).trim())
  }
  return tags
}

// ---------- SPF ----------

export type SpfQualifier = '+' | '-' | '~' | '?'

export interface SpfTerm {
  /** Nguyên văn trong bản ghi */
  raw: string
  qualifier: SpfQualifier
  /** all, include, a, mx, ptr, ip4, ip6, exists, redirect, exp hoặc tên lạ */
  name: string
  value: string
  /** Có tốn một lượt tra DNS trong giới hạn 10 không */
  lookup: boolean
  modifier: boolean
}

const SPF_MECHANISMS = new Set(['all', 'include', 'a', 'mx', 'ptr', 'ip4', 'ip6', 'exists'])
const SPF_LOOKUP = new Set(['include', 'a', 'mx', 'ptr', 'exists', 'redirect'])

export function isSpf(txt: string): boolean {
  return /^v=spf1(\s|$)/i.test(txt.trim())
}

export function parseSpf(record: string): { terms: SpfTerm[]; errors: string[] } {
  const errors: string[] = []
  const terms: SpfTerm[] = []
  const parts = record.trim().split(/\s+/).slice(1)
  for (const raw of parts) {
    let rest = raw
    let qualifier: SpfQualifier = '+'
    if (/^[+\-~?]/.test(rest)) {
      qualifier = rest[0] as SpfQualifier
      rest = rest.slice(1)
    }
    const mod = /^([a-z][a-z0-9_.-]*)=(.*)$/i.exec(rest)
    if (mod) {
      const name = mod[1].toLowerCase()
      terms.push({ raw, qualifier, name, value: mod[2], lookup: name === 'redirect', modifier: true })
      continue
    }
    const m = /^([a-z0-9]+)(.*)$/i.exec(rest)
    const name = (m?.[1] ?? rest).toLowerCase()
    const tail = m?.[2] ?? ''
    if (!SPF_MECHANISMS.has(name) || (tail && !/^[:/]/.test(tail))) errors.push(raw)
    // a/mx có thể kèm /cidr — giữ nguyên; còn lại bỏ dấu ":" đầu
    const value = tail.startsWith(':') ? tail.slice(1) : tail
    terms.push({ raw, qualifier, name, value, lookup: SPF_LOOKUP.has(name), modifier: false })
  }
  return { terms, errors }
}

export interface SpfNode {
  domain: string
  record: string | null
  /** Lỗi khi tra (không có bản ghi, nhiều bản ghi, lỗi DNS…) */
  error?: string
  terms: SpfTerm[]
  unknown: string[]
  children: SpfNode[]
}

/** Đếm lượt tra DNS của cả cây (include/redirect lồng nhau cũng tính). */
export function countLookups(node: SpfNode): number {
  return node.terms.filter((tm) => tm.lookup).length + node.children.reduce((n, c) => n + countLookups(c), 0)
}

/**
 * Dựng cây SPF: hỏi TXT của từng include/redirect (đệ quy, chống vòng lặp). `fetchTxt` trả danh sách TXT
 * hoặc ném lỗi. Giới hạn độ sâu để không treo khi gặp bản ghi hỏng.
 */
export async function buildSpfTree(
  domain: string,
  fetchTxt: (name: string) => Promise<string[]>,
  record?: string,
  seen = new Set<string>(),
  depth = 0,
): Promise<SpfNode> {
  const node: SpfNode = { domain, record: null, terms: [], unknown: [], children: [] }
  seen.add(domain.toLowerCase())
  if (record === undefined) {
    try {
      const spf = (await fetchTxt(domain)).filter(isSpf)
      if (spf.length === 0) {
        node.error = 'none'
        return node
      }
      if (spf.length > 1) node.error = 'multiple'
      record = spf[0]
    } catch (e) {
      node.error = e instanceof Error ? e.message : String(e)
      return node
    }
  }
  node.record = record
  const parsed = parseSpf(record)
  node.terms = parsed.terms
  node.unknown = parsed.errors
  if (depth >= 6) return node
  const targets = node.terms
    .filter((tm) => (tm.name === 'include' || tm.name === 'redirect') && tm.value && !tm.value.includes('%{'))
    .map((tm) => tm.value.toLowerCase().replace(/\.$/, ''))
  for (const target of targets) {
    if (seen.has(target)) {
      node.children.push({ domain: target, record: null, error: 'loop', terms: [], unknown: [], children: [] })
      continue
    }
    node.children.push(await buildSpfTree(target, fetchTxt, undefined, seen, depth + 1))
  }
  return node
}

/** Cơ chế `all` hiệu lực (redirect chỉ có tác dụng khi không có all). */
export function spfAll(node: SpfNode): SpfQualifier | null {
  const all = node.terms.find((tm) => tm.name === 'all' && !tm.modifier)
  if (all) return all.qualifier
  const redirectIndex = node.terms.findIndex((tm) => tm.name === 'redirect')
  if (redirectIndex >= 0) {
    const child = node.children.find((c) => c.domain === node.terms[redirectIndex].value.toLowerCase().replace(/\.$/, ''))
    return child ? spfAll(child) : null
  }
  return null
}

// ---------- DKIM ----------

/** Selector hay gặp: cPanel/Plesk, Google Workspace, Microsoft 365, Mailchimp, SendGrid, Zoho, Fastmail, Proton… */
export const DKIM_SELECTORS = [
  'default', 'google', 'selector1', 'selector2', 'k1', 'k2', 'k3', 's1', 's2', 'mail', 'dkim', 'mxvault',
  'smtp', 'email', 'key1', 'key2', 'sig1', 'zoho', 'zmail', 'fm1', 'fm2', 'fm3', 'protonmail', 'protonmail2',
  'protonmail3', 'mandrill', 'mailjet', 'everlytickey1', 'everlytickey2', 'cm', 'dkim1', 'mailo', 'x',
]

export interface DkimInfo {
  version: string | null
  keyType: string
  /** Khoá rỗng (p=) = khoá đã thu hồi */
  revoked: boolean
  /** Độ dài khoá RSA (bit) nếu đọc được */
  bits: number | null
  testing: boolean
  hashes: string | null
}

/** Đọc độ dài modulus từ SubjectPublicKeyInfo (DER) của khoá RSA; hoặc RSAPublicKey trần. */
export function rsaBits(der: Uint8Array): number | null {
  let pos = 0
  const readLen = (): number => {
    let len = der[pos++]
    if (len & 0x80) {
      const n = len & 0x7f
      len = 0
      for (let i = 0; i < n; i++) len = (len << 8) | der[pos++]
    }
    return len
  }
  const expect = (tag: number) => {
    if (der[pos++] !== tag) throw new Error('der')
    return readLen()
  }
  try {
    expect(0x30) // SPKI hoặc RSAPublicKey
    if (der[pos] === 0x30) {
      // AlgorithmIdentifier → bỏ qua
      const algLen = expect(0x30)
      pos += algLen
      const bitLen = expect(0x03)
      if (bitLen < 2) return null
      pos++ // số bit thừa
      expect(0x30)
    }
    let modLen = expect(0x02)
    while (modLen > 0 && der[pos] === 0) {
      pos++
      modLen--
    }
    if (modLen <= 0) return null
    let bits = modLen * 8
    for (let b = 7; b >= 0 && !(der[pos] & (1 << b)); b--) bits--
    return bits
  } catch {
    return null
  }
}

export function parseDkim(record: string): DkimInfo {
  const tags = parseTags(record)
  const p = (tags.get('p') ?? '').replace(/\s+/g, '')
  const keyType = (tags.get('k') ?? 'rsa').toLowerCase()
  let bits: number | null = null
  if (p && keyType === 'rsa') {
    try {
      const bin = atob(p)
      bits = rsaBits(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
    } catch {
      bits = null
    }
  } else if (p && keyType === 'ed25519') {
    bits = 256
  }
  return {
    version: tags.get('v') ?? null,
    keyType,
    revoked: p === '',
    bits,
    testing: (tags.get('t') ?? '').split(':').map((x) => x.trim()).includes('y'),
    hashes: tags.get('h') ?? null,
  }
}

export function looksLikeDkim(txt: string): boolean {
  return /(^|;)\s*(v\s*=\s*DKIM1|p\s*=)/i.test(txt)
}

// ---------- DMARC ----------

export interface DmarcInfo {
  policy: string | null
  subdomainPolicy: string | null
  pct: number
  rua: string[]
  ruf: string[]
  adkim: 'r' | 's'
  aspf: 'r' | 's'
  fo: string | null
  /** Thẻ lạ hoặc giá trị sai */
  problems: string[]
}

export function parseDmarc(record: string): DmarcInfo {
  const tags = parseTags(record)
  const problems: string[] = []
  const policy = tags.get('p')?.toLowerCase() ?? null
  if (policy !== null && !['none', 'quarantine', 'reject'].includes(policy)) problems.push(`p=${policy}`)
  const sp = tags.get('sp')?.toLowerCase() ?? null
  if (sp !== null && !['none', 'quarantine', 'reject'].includes(sp)) problems.push(`sp=${sp}`)
  const pctRaw = tags.get('pct')
  let pct = 100
  if (pctRaw !== undefined) {
    pct = Number(pctRaw)
    if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
      problems.push(`pct=${pctRaw}`)
      pct = 100
    }
  }
  const uris = (v: string | undefined) =>
    (v ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  const align = (v: string | undefined): 'r' | 's' => (v?.toLowerCase() === 's' ? 's' : 'r')
  return {
    policy,
    subdomainPolicy: sp,
    pct,
    rua: uris(tags.get('rua')),
    ruf: uris(tags.get('ruf')),
    adkim: align(tags.get('adkim')),
    aspf: align(tags.get('aspf')),
    fo: tags.get('fo') ?? null,
    problems,
  }
}

export function isDmarc(txt: string): boolean {
  return /^v\s*=\s*DMARC1\s*(;|$)/i.test(txt.trim())
}
