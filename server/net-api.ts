import { Resolver, lookup as dnsLookup } from 'node:dns/promises'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import https from 'node:https'
import net from 'node:net'
import tls from 'node:tls'
import { domainToASCII } from 'node:url'
import type { Plugin } from 'vite'

/**
 * API nhỏ chạy kèm `vite` / `vite preview` dưới /api/net/* cho các công cụ mạng
 * mà trình duyệt không tự làm được (SSL, header, redirect, WHOIS, hỏi DNS resolver cụ thể).
 *
 * Đây là một bề mặt SSRF nên mọi thứ đều bị siết:
 *  - chỉ GET, chỉ nhận từ loopback, Host phải là localhost, Origin/Sec-Fetch-Site phải cùng gốc,
 *    bắt buộc header tuỳ biến `X-Net-Api: 1` (trang web khác không gửi được nếu không có CORS);
 *  - đích phải là tên miền/IP công khai: phân giải DNS trước, từ chối mọi dải nội bộ, rồi kết nối
 *    thẳng tới đúng IP đã kiểm (không phân giải lần hai), kiểm lại ở từng bước redirect;
 *  - chỉ cổng cho phép, timeout ngắn, giới hạn số bước và số yêu cầu đồng thời;
 *  - không trả thân phản hồi, trừ /api/net/page: chỉ trang HTML, cắt ở PAGE_CAP byte đầu (đủ cho phần <head>).
 */

const TIMEOUT_MS = 8000
const MAX_HOPS = 10
const MAX_INFLIGHT = 12
const HTTP_PORTS = new Set([80, 443])
const TLS_PORTS = new Set([443, 465, 853, 993, 995, 8443])
const USER_AGENT = 'InternetStuff-NetTools/1.0 (local dev tool)'
/** Số byte HTML tối đa /api/net/page đọc rồi trả về */
const PAGE_CAP = 1_000_000

class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// ---------- Kiểm tra nguồn gọi ----------

const LOOPBACK_REMOTES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

function guardCaller(req: IncomingMessage) {
  if (req.method !== 'GET') throw new ApiError(405, 'Chỉ hỗ trợ GET.')
  if (!LOOPBACK_REMOTES.has(req.socket.remoteAddress ?? '')) {
    throw new ApiError(403, 'API mạng chỉ dùng được từ chính máy đang chạy app (localhost).')
  }
  const hostHeader = req.headers.host ?? ''
  let hostname = ''
  try {
    hostname = new URL(`http://${hostHeader}`).hostname
  } catch {
    // hostname rỗng → bị từ chối bên dưới
  }
  if (!LOCAL_HOSTNAMES.has(hostname)) {
    throw new ApiError(403, 'API mạng chỉ dùng được khi mở app bằng địa chỉ localhost.')
  }
  const origin = req.headers.origin
  if (origin !== undefined) {
    let originHost = ''
    try {
      originHost = new URL(origin).host
    } catch {
      // Origin: null / hỏng → từ chối
    }
    if (originHost !== hostHeader) throw new ApiError(403, 'Từ chối yêu cầu từ nguồn khác (Origin).')
  }
  const site = req.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin') {
    throw new ApiError(403, 'Từ chối yêu cầu từ nguồn khác (Sec-Fetch-Site).')
  }
  if (req.headers['x-net-api'] !== '1') throw new ApiError(403, 'Thiếu header X-Net-Api.')
}

// ---------- Kiểm tra đích ----------

const blocked = new net.BlockList()
for (const [prefix, bits] of [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // nội bộ
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, gồm cả metadata 169.254.169.254
  ['172.16.0.0', 12], // nội bộ
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // tài liệu
  ['192.88.99.0', 24], // 6to4 relay
  ['192.168.0.0', 16], // nội bộ
  ['198.18.0.0', 15], // benchmark
  ['198.51.100.0', 24], // tài liệu
  ['203.0.113.0', 24], // tài liệu
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // dành riêng + broadcast
] as const) {
  blocked.addSubnet(prefix, bits, 'ipv4')
}
for (const [prefix, bits] of [
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  ['::', 96], // IPv4-compatible (cũ)
  ['64:ff9b::', 96], // NAT64 (nhúng IPv4)
  ['64:ff9b:1::', 48], // NAT64 cục bộ
  ['100::', 64], // discard
  ['2001::', 32], // Teredo (nhúng IPv4)
  ['2001:db8::', 32], // tài liệu
  ['2002::', 16], // 6to4 (nhúng IPv4)
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // site-local (cũ)
  ['ff00::', 8], // multicast
] as const) {
  blocked.addSubnet(prefix, bits, 'ipv6')
}

/** IPv6 dạng chữ → 8 nhóm 16 bit; null nếu không phân tích được. */
function expandV6(address: string): number[] | null {
  let s = address.split('%')[0]
  const v4 = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s)
  if (v4) {
    const [a, b, c, d] = v4.slice(2).map(Number)
    s = `${v4[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0
  if (fill < 0) return null
  const groups = [...head, ...Array<string>(fill).fill('0'), ...tail].map((g) => parseInt(g, 16))
  return groups.length === 8 && groups.every((g) => g >= 0 && g <= 0xffff) ? groups : null
}

function isBlockedIp(address: string): boolean {
  const family = net.isIP(address)
  if (family === 4) return blocked.check(address, 'ipv4')
  if (family === 6) {
    // IPv4-mapped (::ffff:a.b.c.d): chặn hết. Không đưa dải này vào BlockList được vì
    // BlockList coi mọi địa chỉ IPv4 là ::ffff:… nên sẽ chặn nhầm toàn bộ IPv4.
    const groups = expandV6(address)
    if (groups === null) return true
    if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) return true
    return blocked.check(address, 'ipv6')
  }
  return true
}

interface Host {
  /** Tên ASCII (punycode) viết thường, hoặc IP chuẩn hoá — không có ngoặc vuông */
  name: string
  isIp: boolean
}

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/
const TLD = /^(xn--[a-z0-9-]{1,59}|[a-z]{2,63})$/

/** Chỉ nhận tên miền đầy đủ (có TLD chữ) hoặc IP viết chuẩn. Không nhận "localhost", "127.1", số nguyên… */
function parseHost(input: string): Host {
  let s = input.trim().toLowerCase()
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1)
  if (s.length === 0 || s.length > 253) throw new ApiError(400, 'Thiếu tên miền hoặc IP hợp lệ.')
  if (net.isIP(s)) return { name: s, isIp: true }
  if (/[\s/\\@:?#%[\]]/.test(s)) throw new ApiError(400, 'Chỉ nhập tên miền hoặc IP, không kèm đường dẫn.')
  const ascii = domainToASCII(s).replace(/\.$/, '')
  const labels = ascii.split('.')
  if (
    ascii.length === 0 ||
    ascii.length > 253 ||
    labels.length < 2 ||
    !labels.every((l) => LABEL.test(l)) ||
    !TLD.test(labels[labels.length - 1])
  ) {
    throw new ApiError(400, 'Tên miền không hợp lệ.')
  }
  return { name: ascii, isIp: false }
}

function parseHttpUrl(input: string): URL {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    throw new ApiError(400, 'URL không hợp lệ — cần dạng https://ten-mien/duong-dan.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'Chỉ hỗ trợ URL http:// và https://.')
  }
  if (url.username || url.password) throw new ApiError(400, 'URL không được chứa tên đăng nhập/mật khẩu.')
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80
  if (!HTTP_PORTS.has(port)) throw new ApiError(400, 'Chỉ cho phép cổng 80 và 443.')
  parseHost(url.hostname) // new URL đã chuẩn hoá mọi dạng IP lạ (0x7f.1, 2130706433…) về IP chuẩn
  return url
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new ApiError(504, message)), ms)
    }),
  ]).finally(() => clearTimeout(timer))
}

interface Target {
  host: Host
  /** IP công khai đã kiểm — mọi kết nối đi thẳng tới đây */
  address: string
  family: 4 | 6
}

/** Phân giải rồi kiểm: chỉ cần MỘT bản ghi trỏ vào dải nội bộ là từ chối cả tên. */
async function resolvePublic(host: Host): Promise<Target> {
  if (host.isIp) {
    if (isBlockedIp(host.name)) throw new ApiError(403, 'Từ chối: địa chỉ IP nội bộ hoặc dành riêng.')
    return { host, address: host.name, family: net.isIP(host.name) as 4 | 6 }
  }
  let records: { address: string; family: number }[]
  try {
    records = await withTimeout(dnsLookup(host.name, { all: true }), 5000, 'Phân giải DNS quá lâu.')
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(502, `Không phân giải được tên miền ${host.name}.`)
  }
  if (records.length === 0) throw new ApiError(502, `Không phân giải được tên miền ${host.name}.`)
  if (records.some((r) => isBlockedIp(r.address))) {
    throw new ApiError(403, 'Từ chối: tên miền trỏ tới địa chỉ nội bộ hoặc dành riêng.')
  }
  const pick = records.find((r) => r.family === 4) ?? records[0]
  return { host, address: pick.address, family: pick.family as 4 | 6 }
}

function netError(e: unknown): ApiError {
  if (e instanceof ApiError) return e
  const err = e as NodeJS.ErrnoException
  const code = err.code ?? ''
  if (code === 'ETIMEDOUT' || /timeout/i.test(err.message)) return new ApiError(504, 'Máy chủ đích không trả lời kịp.')
  if (code === 'ECONNREFUSED') return new ApiError(502, 'Máy chủ đích từ chối kết nối.')
  if (code === 'ECONNRESET') return new ApiError(502, 'Kết nối bị máy chủ đích ngắt.')
  if (code === 'ENOTFOUND') return new ApiError(502, 'Không phân giải được tên miền.')
  return new ApiError(502, `Lỗi kết nối: ${err.message || code || 'không rõ'}`)
}

// ---------- HTTP (không đọc thân trừ khi được phép, có trần) ----------

interface HttpResult {
  status: number
  statusText: string
  httpVersion: string
  /** Giữ nguyên thứ tự và các header trùng tên */
  headers: [string, string][]
  ms: number
  ip: string
  /** Chỉ có với https */
  tlsAuthorized?: boolean
  tlsError?: string
  body?: string
  /** Thân bị cắt ở bodyCap (chỉ khi truncate) */
  truncated?: boolean
}

function httpRequest(
  url: URL,
  target: Target,
  method: 'HEAD' | 'GET',
  opts: { bodyCap?: number; verifyTls?: boolean; accept?: string; truncate?: boolean } = {},
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const secure = url.protocol === 'https:'
    const started = performance.now()
    const options: https.RequestOptions = {
      // Kết nối thẳng tới IP đã kiểm; tên miền chỉ đi trong SNI và header Host
      host: target.address,
      family: target.family,
      port: url.port ? Number(url.port) : secure ? 443 : 80,
      method,
      path: url.pathname + url.search,
      headers: {
        host: url.host,
        'user-agent': USER_AGENT,
        accept: opts.accept ?? '*/*',
        'accept-encoding': 'identity',
        connection: 'close',
      },
      agent: false,
      timeout: TIMEOUT_MS,
      ...(secure
        ? {
            servername: target.host.isIp ? undefined : target.host.name,
            rejectUnauthorized: opts.verifyTls === true,
          }
        : null),
    }
    const req = (secure ? https : http).request(options, (res) => {
      const headers: [string, string][] = []
      for (let i = 0; i + 1 < res.rawHeaders.length; i += 2) {
        headers.push([res.rawHeaders[i], res.rawHeaders[i + 1]])
      }
      const result: HttpResult = {
        status: res.statusCode ?? 0,
        statusText: res.statusMessage ?? '',
        httpVersion: res.httpVersion,
        headers,
        ms: Math.round(performance.now() - started),
        ip: target.address,
      }
      if (secure) {
        const socket = res.socket as tls.TLSSocket
        result.tlsAuthorized = socket.authorized
        if (!socket.authorized && socket.authorizationError) {
          result.tlsError = String(socket.authorizationError)
        }
      }
      const cap = opts.bodyCap ?? 0
      if (cap === 0 || method === 'HEAD') {
        res.destroy()
        clearTimeout(hardTimer)
        resolve(result)
        return
      }
      const chunks: Buffer[] = []
      let size = 0
      res.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > cap && opts.truncate) {
          chunks.push(chunk.subarray(0, chunk.length - (size - cap)))
          res.destroy()
          clearTimeout(hardTimer)
          result.body = Buffer.concat(chunks).toString('utf8')
          result.truncated = true
          resolve(result)
          return
        }
        if (size > cap) {
          res.destroy()
          clearTimeout(hardTimer)
          reject(new ApiError(502, 'Phản hồi từ máy chủ đích quá lớn.'))
          return
        }
        chunks.push(chunk)
      })
      res.on('end', () => {
        clearTimeout(hardTimer)
        result.body = Buffer.concat(chunks).toString('utf8')
        resolve(result)
      })
      res.on('error', (e) => {
        clearTimeout(hardTimer)
        reject(netError(e))
      })
    })
    // Trần cứng cho cả yêu cầu (timeout của socket chỉ tính lúc im lặng)
    const hardTimer = setTimeout(() => req.destroy(new Error('timeout')), TIMEOUT_MS + 2000)
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', (e) => {
      clearTimeout(hardTimer)
      reject(netError(e))
    })
    req.end()
  })
}

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308])

function headerValue(headers: [string, string][], name: string): string | undefined {
  return headers.find(([k]) => k.toLowerCase() === name)?.[1]
}

/** Tải JSON/text nhỏ từ dịch vụ công khai (IANA, RDAP), tự theo redirect và kiểm từng bước. */
async function fetchText(start: string, cap: number): Promise<{ url: string; status: number; body: string }> {
  let url = parseHttpUrl(start)
  for (let hop = 0; hop <= 5; hop++) {
    const target = await resolvePublic(parseHost(url.hostname))
    const res = await httpRequest(url, target, 'GET', { bodyCap: cap, verifyTls: true })
    const location = headerValue(res.headers, 'location')
    if (REDIRECT_CODES.has(res.status) && location) {
      url = parseHttpUrl(new URL(location, url).href)
      continue
    }
    return { url: url.href, status: res.status, body: res.body ?? '' }
  }
  throw new ApiError(502, 'Quá nhiều lần chuyển hướng.')
}

// ---------- Các endpoint ----------

async function apiHeaders(q: URLSearchParams) {
  const url = parseHttpUrl(q.get('url') ?? '')
  const target = await resolvePublic(parseHost(url.hostname))
  let method: 'HEAD' | 'GET' = 'HEAD'
  let res: HttpResult
  try {
    res = await httpRequest(url, target, 'HEAD')
    if (res.status === 405 || res.status === 501 || res.status === 400 || res.status === 403) {
      // Nhiều máy chủ chặn/không hỗ trợ HEAD → thử lại bằng GET (không đọc thân)
      method = 'GET'
      res = await httpRequest(url, target, 'GET')
    }
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) throw e
    method = 'GET'
    res = await httpRequest(url, target, 'GET')
  }
  const { body: _body, ...rest } = res
  return { url: url.href, method, ...rest }
}

async function apiRedirects(q: URLSearchParams) {
  let url = parseHttpUrl(q.get('url') ?? '')
  const hops: {
    url: string
    status: number
    statusText: string
    location: string | null
    ms: number
    ip: string
    server: string | null
    tlsError: string | null
  }[] = []
  const seen = new Set<string>()
  let loop = false
  let truncated = false
  let stopReason: string | null = null
  for (;;) {
    if (seen.has(url.href)) {
      loop = true
      break
    }
    if (hops.length >= MAX_HOPS) {
      truncated = true
      break
    }
    seen.add(url.href)
    const target = await resolvePublic(parseHost(url.hostname))
    const res = await httpRequest(url, target, 'GET')
    const location = headerValue(res.headers, 'location') ?? null
    hops.push({
      url: url.href,
      status: res.status,
      statusText: res.statusText,
      location,
      ms: res.ms,
      ip: res.ip,
      server: headerValue(res.headers, 'server') ?? null,
      tlsError: res.tlsError ?? null,
    })
    if (!REDIRECT_CODES.has(res.status) || !location) break
    let next: URL
    try {
      next = new URL(location, url)
    } catch {
      stopReason = 'Header Location không phải URL hợp lệ.'
      break
    }
    try {
      url = parseHttpUrl(next.href)
    } catch (e) {
      stopReason = `Dừng tại ${next.href}: ${(e as Error).message}`
      break
    }
  }
  return { hops, finalUrl: hops[hops.length - 1]?.url ?? url.href, loop, truncated, stopReason }
}

/** Tải HTML của một trang (theo redirect, kiểm từng bước) để đọc thẻ meta / Open Graph. */
async function apiPage(q: URLSearchParams) {
  let url = parseHttpUrl(q.get('url') ?? '')
  const seen = new Set<string>()
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (seen.has(url.href)) throw new ApiError(502, 'Chuyển hướng vòng lặp.')
    seen.add(url.href)
    const target = await resolvePublic(parseHost(url.hostname))
    const res = await httpRequest(url, target, 'GET', {
      bodyCap: PAGE_CAP,
      truncate: true,
      accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
    })
    const location = headerValue(res.headers, 'location')
    if (REDIRECT_CODES.has(res.status) && location) {
      url = parseHttpUrl(new URL(location, url).href)
      continue
    }
    const contentType = headerValue(res.headers, 'content-type') ?? ''
    const html = /^\s*$|html|xml/i.test(contentType)
    return {
      url: q.get('url'),
      finalUrl: url.href,
      redirects: hop,
      status: res.status,
      contentType,
      ms: res.ms,
      ip: res.ip,
      tlsError: res.tlsError ?? null,
      truncated: Boolean(res.truncated),
      // Chỉ trả HTML; ảnh, PDF… thì chỉ báo loại nội dung
      body: html ? (res.body ?? '') : null,
    }
  }
  throw new ApiError(502, 'Quá nhiều lần chuyển hướng.')
}

interface CertInfo {
  subject: Record<string, string | string[]>
  issuer: Record<string, string | string[]>
  validFrom: string
  validTo: string
  serialNumber: string
  fingerprint256: string
  altNames: string[]
  keyType: string | null
  keyBits: number | null
  isCa: boolean
}

function certInfo(c: tls.DetailedPeerCertificate): CertInfo {
  const alt = (c.subjectaltname ?? '')
    .split(/,\s*/)
    .filter(Boolean)
    .map((s) => s.replace(/^DNS:/, '').replace(/^IP Address:/, 'IP '))
  const extra = c as tls.DetailedPeerCertificate & { asn1Curve?: string; nistCurve?: string }
  return {
    subject: { ...c.subject } as unknown as Record<string, string | string[]>,
    issuer: { ...c.issuer } as unknown as Record<string, string | string[]>,
    validFrom: new Date(c.valid_from).toISOString(),
    validTo: new Date(c.valid_to).toISOString(),
    serialNumber: c.serialNumber,
    fingerprint256: c.fingerprint256,
    altNames: alt,
    keyType: extra.asn1Curve || extra.nistCurve ? `EC ${extra.nistCurve ?? extra.asn1Curve}` : c.modulus ? 'RSA' : null,
    keyBits: c.bits ?? null,
    isCa: c.ca,
  }
}

async function apiSsl(q: URLSearchParams) {
  const host = parseHost(q.get('host') ?? '')
  const port = Number(q.get('port') ?? '443')
  if (!TLS_PORTS.has(port)) {
    throw new ApiError(400, `Chỉ cho phép các cổng TLS: ${[...TLS_PORTS].join(', ')}.`)
  }
  const target = await resolvePublic(host)
  return new Promise<unknown>((resolve, reject) => {
    const started = performance.now()
    const socket = tls.connect({
      host: target.address,
      port,
      servername: host.isIp ? undefined : host.name,
      // Vẫn kết nối để đọc được cả chứng chỉ lỗi; kết quả kiểm tra trả riêng bên dưới
      rejectUnauthorized: false,
      ALPNProtocols: ['h2', 'http/1.1'],
      timeout: TIMEOUT_MS,
    })
    const hardTimer = setTimeout(() => socket.destroy(new Error('timeout')), TIMEOUT_MS + 2000)
    const fail = (e: unknown) => {
      clearTimeout(hardTimer)
      socket.destroy()
      reject(netError(e))
    }
    socket.on('timeout', () => fail(new Error('timeout')))
    socket.on('error', fail)
    socket.on('secureConnect', () => {
      clearTimeout(hardTimer)
      try {
        const leaf = socket.getPeerCertificate(true)
        if (!leaf || !leaf.subject) throw new ApiError(502, 'Máy chủ không gửi chứng chỉ.')
        const chain: CertInfo[] = []
        const seen = new Set<string>()
        let cur: tls.DetailedPeerCertificate | undefined = leaf
        while (cur && cur.fingerprint256 && !seen.has(cur.fingerprint256) && chain.length < 10) {
          seen.add(cur.fingerprint256)
          chain.push(certInfo(cur))
          cur = cur.issuerCertificate
        }
        const nameError = tls.checkServerIdentity(host.name, leaf)
        const authError = socket.authorized ? null : String(socket.authorizationError ?? 'UNKNOWN')
        const cipher = socket.getCipher()
        resolve({
          host: host.name,
          port,
          ip: target.address,
          ms: Math.round(performance.now() - started),
          protocol: socket.getProtocol(),
          cipher: cipher ? cipher.name : null,
          alpn: socket.alpnProtocol || null,
          // Chuỗi chứng chỉ có nối được tới CA gốc tin cậy không (không tính chuyện sai tên)
          chainValid: socket.authorized || authError === 'ERR_TLS_CERT_ALTNAME_INVALID',
          chainError: authError && authError !== 'ERR_TLS_CERT_ALTNAME_INVALID' ? authError : null,
          nameMatch: nameError === undefined,
          nameError: nameError ? nameError.message : null,
          chain,
        })
      } catch (e) {
        reject(netError(e))
      } finally {
        socket.destroy()
      }
    })
  })
}

// --- DNS qua resolver công khai cố định (UDP/53) — không nhận địa chỉ resolver từ người dùng ---

const RESOLVERS: Record<string, { name: string; ip: string; location: string }> = {
  quad9: { name: 'Quad9', ip: '9.9.9.9', location: 'Toàn cầu (anycast)' },
  opendns: { name: 'OpenDNS (Cisco)', ip: '208.67.222.222', location: 'Toàn cầu (anycast)' },
  adguard: { name: 'AdGuard DNS', ip: '94.140.14.14', location: 'Toàn cầu (anycast)' },
  cleanbrowsing: { name: 'CleanBrowsing', ip: '185.228.168.9', location: 'Toàn cầu (anycast)' },
  level3: { name: 'Level3 / Lumen', ip: '4.2.2.2', location: 'Mỹ (anycast)' },
  dnswatch: { name: 'DNS.WATCH', ip: '84.200.69.80', location: 'Đức' },
  yandex: { name: 'Yandex DNS', ip: '77.88.8.8', location: 'Nga' },
  dns114: { name: '114DNS', ip: '114.114.114.114', location: 'Trung Quốc' },
}

const DNS_TYPES = new Set(['A', 'AAAA', 'MX', 'TXT', 'CNAME', 'NS', 'SOA', 'CAA'])

async function apiDns(q: URLSearchParams) {
  const host = parseHost(q.get('name') ?? '')
  if (host.isIp) throw new ApiError(400, 'Cần tên miền, không phải IP.')
  const type = (q.get('type') ?? 'A').toUpperCase()
  if (!DNS_TYPES.has(type)) throw new ApiError(400, 'Loại bản ghi không được hỗ trợ.')
  const id = q.get('resolver') ?? ''
  if (!Object.hasOwn(RESOLVERS, id)) throw new ApiError(400, 'Resolver không có trong danh sách.')
  const resolver = new Resolver({ timeout: 2500, tries: 2 })
  resolver.setServers([RESOLVERS[id].ip])
  const started = performance.now()
  let answers: { data: string; ttl: number | null }[] = []
  let status: 'OK' | 'NXDOMAIN' | 'NODATA' = 'OK'
  try {
    if (type === 'A' || type === 'AAAA') {
      const recs = type === 'A'
        ? await resolver.resolve4(host.name, { ttl: true })
        : await resolver.resolve6(host.name, { ttl: true })
      answers = recs.map((r) => ({ data: r.address, ttl: r.ttl }))
    } else if (type === 'MX') {
      answers = (await resolver.resolveMx(host.name)).map((r) => ({ data: `${r.priority} ${r.exchange}.`, ttl: null }))
    } else if (type === 'TXT') {
      answers = (await resolver.resolveTxt(host.name)).map((r) => ({ data: `"${r.join('')}"`, ttl: null }))
    } else if (type === 'CNAME') {
      answers = (await resolver.resolveCname(host.name)).map((r) => ({ data: `${r}.`, ttl: null }))
    } else if (type === 'NS') {
      answers = (await resolver.resolveNs(host.name)).map((r) => ({ data: `${r}.`, ttl: null }))
    } else if (type === 'SOA') {
      const s = await resolver.resolveSoa(host.name)
      answers = [
        {
          data: `${s.nsname}. ${s.hostmaster}. ${s.serial} ${s.refresh} ${s.retry} ${s.expire} ${s.minttl}`,
          ttl: null,
        },
      ]
    } else {
      answers = (await resolver.resolveCaa(host.name)).map((r) => {
        const tag = r.issue !== undefined ? 'issue' : r.issuewild !== undefined ? 'issuewild' : 'iodef'
        const value = r.issue ?? r.issuewild ?? r.iodef ?? ''
        return { data: `${r.critical} ${tag} "${value}"`, ttl: null }
      })
    }
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code
    if (code === 'ENOTFOUND') status = 'NXDOMAIN'
    else if (code === 'ENODATA') status = 'NODATA'
    else if (code === 'ETIMEOUT' || code === 'ECANCELLED') throw new ApiError(504, 'Resolver không trả lời.')
    else throw new ApiError(502, `Resolver báo lỗi: ${code ?? (e as Error).message}`)
  }
  return { resolver: id, name: host.name, type, status, answers, ms: Math.round(performance.now() - started) }
}

// --- WHOIS: RDAP trước, không có thì hỏi WHOIS cổng 43 theo chỉ dẫn của IANA ---

let rdapBootstrap: { at: number; services: [string[], string[]][] } | undefined

async function rdapBaseFor(tld: string): Promise<string | null> {
  if (!rdapBootstrap || Date.now() - rdapBootstrap.at > 6 * 3600_000) {
    const res = await fetchText('https://data.iana.org/rdap/dns.json', 2_000_000)
    if (res.status !== 200) throw new ApiError(502, 'Không tải được danh mục RDAP của IANA.')
    rdapBootstrap = { at: Date.now(), services: JSON.parse(res.body).services }
  }
  const entry = rdapBootstrap.services.find(([tlds]) => tlds.includes(tld))
  if (!entry) return null
  const bases = entry[1]
  return bases.find((b) => b.startsWith('https://')) ?? bases[0] ?? null
}

function whoisQuery(target: Target, query: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: target.address, family: target.family, port: 43, timeout: TIMEOUT_MS })
    const chunks: Buffer[] = []
    let size = 0
    const hardTimer = setTimeout(() => socket.destroy(new Error('timeout')), TIMEOUT_MS + 2000)
    socket.on('connect', () => socket.write(`${query}\r\n`))
    socket.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 64 * 1024) {
        socket.destroy()
        return
      }
      chunks.push(chunk)
    })
    socket.on('timeout', () => socket.destroy(new Error('timeout')))
    socket.on('error', (e) => {
      clearTimeout(hardTimer)
      reject(netError(e))
    })
    socket.on('close', (hadError) => {
      clearTimeout(hardTimer)
      if (!hadError) resolve(Buffer.concat(chunks).toString('utf8'))
    })
  })
}

async function apiWhois(q: URLSearchParams) {
  const host = parseHost(q.get('domain') ?? '')
  if (host.isIp) throw new ApiError(400, 'Cần tên miền, không phải IP.')
  const labels = host.name.split('.')
  const tld = labels[labels.length - 1]

  let rdap: { url: string; data: unknown; domain: string } | null = null
  let rdapError: string | null = null
  let rdapBase: string | null = null
  try {
    rdapBase = await rdapBaseFor(tld)
    if (!rdapBase) {
      rdapError = `Tên miền .${tld} chưa có dịch vụ RDAP trong danh mục của IANA.`
    } else {
      // Không có danh sách public-suffix: thử tên đầy đủ, 404 thì bỏ dần nhãn bên trái
      for (let i = 0; i <= labels.length - 2 && i < 4; i++) {
        const name = labels.slice(i).join('.')
        const res = await fetchText(`${rdapBase.replace(/\/?$/, '/')}domain/${name}`, 512_000)
        if (res.status === 200) {
          rdap = { url: res.url, data: JSON.parse(res.body), domain: name }
          break
        }
        rdapError =
          res.status === 404
            ? 'Không tìm thấy tên miền này trong RDAP (có thể chưa đăng ký).'
            : `Máy chủ RDAP trả về mã ${res.status}.`
        if (res.status !== 404 && res.status !== 400) break
      }
      if (rdap) rdapError = null
    }
  } catch (e) {
    rdapError = (e as Error).message
  }

  let whois: { server: string; text: string; domain: string } | null = null
  let whoisError: string | null = null
  if (!rdap) {
    try {
      const iana = await whoisQuery(await resolvePublic(parseHost('whois.iana.org')), tld)
      const server = /^whois:[ \t]+(\S+)/im.exec(iana)?.[1]
      if (!server) {
        whoisError = `IANA không ghi nhận máy chủ WHOIS công khai nào cho .${tld}.`
      } else {
        const target = await resolvePublic(parseHost(server))
        const registered = labels.slice(-Math.min(labels.length, 3)).join('.')
        const candidates = [...new Set([host.name, registered, labels.slice(-2).join('.')])]
        for (const name of candidates) {
          const text = await whoisQuery(target, name)
          whois = { server, text, domain: name }
          if (!/no match|not found|no entries|no data found|is free|available/i.test(text)) break
        }
      }
    } catch (e) {
      whoisError = (e as Error).message
    }
  }
  return { domain: host.name, tld, rdapBase, rdap, rdapError, whois, whoisError }
}

// ---------- Bộ định tuyến ----------

const ROUTES: Record<string, (q: URLSearchParams) => Promise<unknown>> = {
  '/api/net/health': async () => ({ ok: true, resolvers: RESOLVERS }),
  '/api/net/headers': apiHeaders,
  '/api/net/redirects': apiRedirects,
  '/api/net/ssl': apiSsl,
  '/api/net/dns': apiDns,
  '/api/net/whois': apiWhois,
  '/api/net/page': apiPage,
}

let inflight = 0

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (!req.url?.startsWith('/api/net/')) return next()
  let acquired = false
  try {
    guardCaller(req)
    const url = new URL(req.url, 'http://localhost')
    const route = Object.hasOwn(ROUTES, url.pathname) ? ROUTES[url.pathname] : undefined
    if (!route) throw new ApiError(404, 'Không có endpoint này.')
    if (inflight >= MAX_INFLIGHT) throw new ApiError(429, 'Đang có quá nhiều yêu cầu — thử lại sau giây lát.')
    inflight++
    acquired = true
    send(res, 200, await route(url.searchParams))
  } catch (e) {
    const err = netError(e)
    send(res, err.status, { error: err.message })
  } finally {
    if (acquired) inflight--
  }
}

export function netApi(): Plugin {
  return {
    name: 'net-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}
