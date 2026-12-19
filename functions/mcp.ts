/**
 * /mcp — MCP server (Model Context Protocol, transport "Streamable HTTP") để trợ lý AI (Claude, ChatGPT, Cursor…)
 * dùng được các công cụ của Internet Stuff.
 *
 * Không trạng thái: mỗi POST là một thông điệp JSON-RPC, trả lời bằng JSON (không SSE, không session).
 * GET/DELETE trả 405 đúng như spec cho server không mở luồng SSE.
 *
 * Chỉ đưa ra các công cụ tính toán thuần (dùng lại logic trong src/tools — những file không phụ thuộc React/i18n)
 * và tra DNS qua DoH công khai. Công cụ làm việc với file (PDF, ảnh, video…) không chạy ở đây vì file phải ở lại
 * máy người dùng: `find_tools` trả về đường link tới trang công cụ đó.
 * Không có công cụ nào gửi yêu cầu tới địa chỉ do người gọi chọn (không SSRF), không ghi D1.
 */
import { BANKS, fold } from '../src/tools/vietqr/banks.ts'
import { buildVietQr, cleanAccount, cleanMessage, validateAccount, MESSAGE_MAX } from '../src/tools/vietqr/vietqr.ts'
import { grossToNet, loanSchedule, netToGross, VN_RULES, type SalaryInput } from '../src/tools/finance/calc.ts'
import { dayCanChi, jdFromDate, leapMonthOf, lunarToSolar, monthCanChi, solarToLunar, yearCanChi } from '../src/tools/datetime-extra/lunar.ts'
import { parseNumberText, toEnglishWords, toVietnameseWords, DEFAULT_VN, type MoneySuffix } from '../src/tools/vn-calc/numberWords.ts'
import { detectCharset, toUnicode, type Charset } from '../src/tools/text-extra/vnfont.ts'
import { removeDiacritics, slugify } from '../src/tools/text-extra/lib.ts'
import { digest, toHex, toBase64, HASH_ALGOS, type HashAlgo } from '../src/tools/encode/hash.ts'
import { uuidV4, uuidV7 } from '../src/tools/encode/uuid.ts'
import { nanoid, NANOID_DEFAULT, ulid, uniqueChars } from '../src/tools/crypto/ids.ts'

interface Env {
  ASSETS: { fetch(input: Request | string | URL): Promise<Response> }
}
interface Ctx {
  request: Request
  env: Env
}

const SERVER_INFO = { name: 'internet-stuff', title: 'Internet Stuff', version: '1.0.0' }
/** Mới nhất trước; client xin bản nào trong danh sách thì trả đúng bản đó, không thì trả bản mới nhất. */
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const MAX_BODY = 64 * 1024
const MAX_TEXT = 20_000

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-protocol-version',
  'access-control-max-age': '86400',
}

const reply = (status: number, body: unknown) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })

const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })

/** Lỗi do tham số sai: trả về cho mô hình dưới dạng kết quả isError để nó tự sửa. */
class InputError extends Error {}

// ───────────────────────── Đọc tham số ─────────────────────────

type Args = Record<string, unknown>

function text(a: Args, key: string, required = true, max = MAX_TEXT): string {
  const v = a[key]
  if (v == null || v === '') {
    if (required) throw new InputError(`"${key}" is required.`)
    return ''
  }
  if (typeof v !== 'string') throw new InputError(`"${key}" must be a string.`)
  if (v.length > max) throw new InputError(`"${key}" is longer than ${max} characters.`)
  return v
}

function number(a: Args, key: string, fallback?: number, min = -Infinity, max = Infinity): number {
  const v = a[key]
  if (v == null || v === '') {
    if (fallback === undefined) throw new InputError(`"${key}" is required.`)
    return fallback
  }
  const n = typeof v === 'string' ? Number(v) : v
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new InputError(`"${key}" must be a number.`)
  if (n < min || n > max) throw new InputError(`"${key}" must be between ${min} and ${max}.`)
  return n
}

function oneOf<T extends string>(a: Args, key: string, options: readonly T[], fallback: T): T {
  const v = a[key]
  if (v == null || v === '') return fallback
  if (typeof v !== 'string' || !options.includes(v as T)) throw new InputError(`"${key}" must be one of: ${options.join(', ')}.`)
  return v as T
}

function ymd(s: string, key: string): { y: number; m: number; d: number } {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim())
  if (!m) throw new InputError(`"${key}" must be a date in YYYY-MM-DD form.`)
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (y < 1800 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) throw new InputError(`"${key}" is out of range (years 1800–2199).`)
  return { y, m: mo, d }
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const round = (n: number) => Math.round(n)

// ───────────────────────── Danh mục công cụ của web ─────────────────────────

interface CatalogTool {
  path: string
  category: string
  category_en: string
  name: string
  name_en: string
  description: string
  description_en: string
  keywords: string[]
}
let catalog: { languages: string[]; tools: CatalogTool[] } | null = null

async function loadCatalog(ctx: Ctx) {
  if (!catalog) {
    const res = await ctx.env.ASSETS.fetch(new URL('/tools.json', ctx.request.url))
    if (!res.ok) throw new Error('Tool catalog is not available.')
    catalog = await res.json()
  }
  return catalog!
}

const norm = (s: string) => removeDiacritics(s).toLowerCase()

// ───────────────────────── Công cụ ─────────────────────────

interface Tool {
  name: string
  title: string
  description: string
  inputSchema: object
  run(args: Args, ctx: Ctx): unknown | Promise<unknown>
}

const TOOLS: Tool[] = [
  {
    name: 'find_tools',
    title: 'Find a tool on Internet Stuff',
    description:
      'Search the 200+ browser tools of Internet Stuff (PDF compress/merge/sign, image convert/resize/remove background, ' +
      'video → GIF, OCR, JSON/code formatters, QR codes, network checks, Vietnamese utilities…) and get a link to each. ' +
      'Use this when the user needs to process a file or wants an interactive tool: those run locally in their browser, ' +
      'so give them the link instead of asking them to upload the file. An empty query lists every tool.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What the user wants to do, in English or Vietnamese, e.g. "compress pdf", "nén ảnh".' },
        language: { type: 'string', description: 'Interface language of the returned links (vi, en, zh, hi, es, fr, ar, pt, ru, ja). Default en.' },
        limit: { type: 'integer', minimum: 1, maximum: 250, description: 'Maximum results. Default 10.' },
      },
    },
    async run(a, ctx) {
      const { languages, tools } = await loadCatalog(ctx)
      const lang = oneOf(a, 'language', languages, 'en')
      const limit = number(a, 'limit', 10, 1, 250)
      const terms = norm(text(a, 'query', false, 200)).split(/\s+/).filter(Boolean)
      const origin = new URL(ctx.request.url).origin
      const scored = tools
        .map((t) => {
          if (!terms.length) return { t, score: 1 }
          const name = norm(`${t.name} ${t.name_en}`)
          const rest = norm(`${t.description} ${t.description_en} ${t.keywords.join(' ')} ${t.category} ${t.category_en} ${t.path}`)
          let score = 0
          for (const w of terms) {
            if (name.includes(w)) score += 3
            else if (rest.includes(w)) score += 1
            else return { t, score: 0 }
          }
          return { t, score }
        })
        .filter((x) => x.score > 0)
        .sort((x, y) => y.score - x.score)
      return {
        total: scored.length,
        tools: scored.slice(0, limit).map(({ t }) => ({
          name: lang === 'vi' ? t.name : t.name_en,
          description: lang === 'vi' ? t.description : t.description_en,
          category: lang === 'vi' ? t.category : t.category_en,
          url: `${origin}/${lang}${t.path}`,
        })),
      }
    },
  },
  {
    name: 'vn_salary',
    title: 'Vietnam salary: gross ↔ net',
    description:
      'Convert a Vietnamese monthly salary between gross and net (VND) under the 2026 rules: employee social/health/' +
      'unemployment insurance (8% / 1.5% / 1%, with caps), personal deduction 15.5M, dependant deduction 6.2M, ' +
      'progressive personal income tax 5–35%. Returns the full breakdown and the employer cost.',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Monthly salary in VND.' },
        direction: { type: 'string', enum: ['gross_to_net', 'net_to_gross'], description: 'Default gross_to_net.' },
        dependants: { type: 'integer', minimum: 0, maximum: 20, description: 'Number of registered dependants. Default 0.' },
        region: { type: 'integer', minimum: 1, maximum: 4, description: 'Minimum-wage region I–IV as 1–4. Default 1.' },
        insurance_salary: { type: 'number', description: 'Salary used for insurance contributions, if different from gross.' },
        tax_exempt: { type: 'number', description: 'Tax-exempt allowances already included in gross (VND/month). Default 0.' },
      },
      required: ['amount'],
    },
    run(a) {
      const amount = number(a, 'amount', undefined, 0, 1e12)
      const rest: Omit<SalaryInput, 'gross'> = {
        insuranceSalary: a.insurance_salary == null ? null : number(a, 'insurance_salary', undefined, 0, 1e12),
        region: (number(a, 'region', 1, 1, 4) - 1) as 0 | 1 | 2 | 3,
        dependants: number(a, 'dependants', 0, 0, 20),
        taxExempt: number(a, 'tax_exempt', 0, 0, 1e12),
        baseSalary: VN_RULES.baseSalary,
        regionMin: [...VN_RULES.regionMin],
        personalDeduction: VN_RULES.personalDeduction,
        dependantDeduction: VN_RULES.dependantDeduction,
        employee: VN_RULES.employee,
      }
      const r = oneOf(a, 'direction', ['gross_to_net', 'net_to_gross'], 'gross_to_net') === 'net_to_gross'
        ? netToGross(amount, rest)
        : grossToNet({ ...rest, gross: amount })
      return {
        currency: 'VND',
        gross: round(r.gross),
        net: round(r.net),
        insurance: { social: round(r.social), health: round(r.health), unemployment: round(r.unemployment), total: round(r.insurance) },
        family_deductions: round(r.deductions),
        taxable_income: round(r.taxable),
        income_tax: round(r.tax),
        tax_brackets: r.parts.map((p) => ({ rate_percent: p.rate, taxed: round(p.taxed), tax: round(p.tax) })),
        employer_insurance: round(r.employerInsurance),
        employer_total_cost: round(r.gross + r.employerInsurance),
      }
    },
  },
  {
    name: 'loan_schedule',
    title: 'Loan repayment schedule',
    description:
      'Monthly repayment plan of a loan: "annuity" (equal payments) or "declining" (equal principal, interest on the ' +
      'remaining balance, common at Vietnamese banks). Returns totals and the schedule.',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Loan amount.' },
        annual_rate_percent: { type: 'number', description: 'Yearly interest rate in percent, e.g. 9.5.' },
        months: { type: 'integer', minimum: 1, maximum: 600 },
        method: { type: 'string', enum: ['annuity', 'declining'], description: 'Default declining.' },
        include_schedule: { type: 'boolean', description: 'Include every month. Default true.' },
      },
      required: ['amount', 'annual_rate_percent', 'months'],
    },
    run(a) {
      const amount = number(a, 'amount', undefined, 0, 1e15)
      const rate = number(a, 'annual_rate_percent', undefined, 0, 200)
      const months = Math.round(number(a, 'months', undefined, 1, 600))
      const rows = loanSchedule(amount, rate, months, oneOf(a, 'method', ['annuity', 'declining'], 'declining'))
      const interest = rows.reduce((s, r) => s + r.interest, 0)
      return {
        first_payment: round(rows[0].payment),
        last_payment: round(rows[rows.length - 1].payment),
        total_interest: round(interest),
        total_paid: round(amount + interest),
        schedule:
          a.include_schedule === false
            ? undefined
            : rows.map((r) => ({ month: r.period, payment: round(r.payment), principal: round(r.principal), interest: round(r.interest), balance: round(r.balance) })),
      }
    },
  },
  {
    name: 'lunar_calendar',
    title: 'Vietnamese lunar ↔ solar calendar',
    description:
      'Convert between the Gregorian calendar and the Vietnamese lunar calendar (UTC+7), with the can-chi names of the ' +
      'day, month and year. Use for Tết, giỗ (death anniversaries), rằm, mùng 1…',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'YYYY-MM-DD. A solar date, or a lunar date when direction is lunar_to_solar.' },
        direction: { type: 'string', enum: ['solar_to_lunar', 'lunar_to_solar'], description: 'Default solar_to_lunar.' },
        leap_month: { type: 'boolean', description: 'For lunar_to_solar: the date is in the leap (nhuận) month.' },
      },
      required: ['date'],
    },
    run(a) {
      const d = ymd(text(a, 'date', true, 20), 'date')
      let solar = d
      if (oneOf(a, 'direction', ['solar_to_lunar', 'lunar_to_solar'], 'solar_to_lunar') === 'lunar_to_solar') {
        const s = lunarToSolar({ day: d.d, month: d.m, year: d.y, leap: a.leap_month === true })
        if (!s) throw new InputError('That lunar date does not exist (check the day, or whether that year has this leap month).')
        solar = { y: s.y, m: s.m, d: s.d }
      }
      const l = solarToLunar(solar.d, solar.m, solar.y)
      const jd = jdFromDate(solar.d, solar.m, solar.y)
      return {
        solar: iso(solar.y, solar.m, solar.d),
        weekday: new Date(Date.UTC(solar.y, solar.m - 1, solar.d)).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }),
        lunar: { day: l.day, month: l.month, year: l.year, leap_month: l.leap, text: `${l.day}/${l.month}${l.leap ? ' (nhuận)' : ''}/${l.year}` },
        can_chi: { day: dayCanChi(jd), month: monthCanChi(l.month, l.year), year: yearCanChi(l.year) },
        leap_month_of_year: leapMonthOf(l.year) || null,
      }
    },
  },
  {
    name: 'number_to_words',
    title: 'Number → words (Vietnamese / English)',
    description:
      'Spell a number out in Vietnamese ("Một triệu hai trăm nghìn đồng") or English, e.g. for invoices and cheques. ' +
      'Accepts "1.234.567", "1,234,567.5", "12,5"; up to 33 integer digits.',
    inputSchema: {
      type: 'object',
      properties: {
        number: { type: 'string', description: 'The number as text.' },
        language: { type: 'string', enum: ['vi', 'en'], description: 'Default vi.' },
        currency: { type: 'string', enum: ['none', 'dong', 'dong-chan'], description: 'Append "đồng" / "đồng chẵn". Default none.' },
        southern: { type: 'boolean', description: 'Southern style: "lẻ" instead of "linh", "ngàn" instead of "nghìn".' },
      },
      required: ['number'],
    },
    run(a) {
      const raw = typeof a.number === 'number' ? String(a.number) : text(a, 'number', true, 100)
      const p = parseNumberText(raw)
      if (p === null || p === 'invalid') throw new InputError('Not a number.')
      if (p === 'too-long') throw new InputError('Too many digits.')
      const suffix = oneOf<MoneySuffix>(a, 'currency', ['none', 'dong', 'dong-chan'], 'none')
      const opts = a.southern === true ? { ...DEFAULT_VN, zeroTens: 'lẻ' as const, thousand: 'ngàn' as const } : DEFAULT_VN
      return { words: oneOf(a, 'language', ['vi', 'en'], 'vi') === 'en' ? toEnglishWords(p, suffix) : toVietnameseWords(p, opts, suffix) }
    },
  },
  {
    name: 'vietqr',
    title: 'VietQR bank-transfer payload',
    description:
      'Build the VietQR (NAPAS EMVCo) string for a Vietnamese bank transfer. Any QR generator turns it into a code that ' +
      'every Vietnamese banking app can scan. Bank can be a name, short code or 6-digit BIN (Vietcombank, VCB, 970436…).',
    inputSchema: {
      type: 'object',
      properties: {
        bank: { type: 'string', description: 'Bank name, code or BIN.' },
        account: { type: 'string', description: 'Account number (or card number with service=card).' },
        amount: { type: 'integer', minimum: 1, description: 'Amount in VND; omit for a reusable code.' },
        message: { type: 'string', description: `Transfer note (diacritics removed, max ${MESSAGE_MAX} characters).` },
        service: { type: 'string', enum: ['account', 'card'], description: 'Default account.' },
      },
      required: ['bank', 'account'],
    },
    run(a) {
      const q = fold(text(a, 'bank', true, 100)).trim()
      const bank =
        BANKS.find((b) => b.bin === q || fold(b.code) === q || fold(b.short) === q) ??
        BANKS.find((b) => fold(`${b.short} ${b.code} ${b.name}`).includes(q))
      if (!bank) throw new InputError('Unknown bank. Use its short name, code or 6-digit BIN.')
      const service = oneOf(a, 'service', ['account', 'card'], 'account')
      const account = cleanAccount(text(a, 'account', true, 40))
      const bad = validateAccount(account, service)
      if (bad) throw new InputError(`Invalid account number (${bad}).`)
      const message = cleanMessage(text(a, 'message', false, 200)).trim().slice(0, MESSAGE_MAX)
      const amount = a.amount == null ? null : Math.round(number(a, 'amount', undefined, 1, 1e13))
      return {
        bank: { name: bank.short, bin: bank.bin, full_name: bank.name },
        account,
        amount,
        message: message || null,
        payload: buildVietQr({ bin: bank.bin, account, service, amount, message }),
      }
    },
  },
  {
    name: 'vietnamese_text',
    title: 'Vietnamese text utilities',
    description:
      'Fix old Vietnamese encodings (TCVN3/ABC, VNI, VIQR → Unicode, auto-detected), remove diacritics ' +
      '("Tiếng Việt" → "Tieng Viet"), or make a URL slug ("tieng-viet").',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        action: { type: 'string', enum: ['to_unicode', 'remove_diacritics', 'slug'] },
        from: { type: 'string', enum: ['auto', 'tcvn3', 'vni', 'viqr'], description: 'For to_unicode. Default auto.' },
      },
      required: ['text', 'action'],
    },
    run(a) {
      const input = text(a, 'text')
      const action = oneOf(a, 'action', ['to_unicode', 'remove_diacritics', 'slug'], 'to_unicode')
      if (action === 'remove_diacritics') return { text: removeDiacritics(input) }
      if (action === 'slug') return { text: slugify(input, '-', true, 0) }
      const from = oneOf(a, 'from', ['auto', 'tcvn3', 'vni', 'viqr'], 'auto')
      const charset: Charset | null = from === 'auto' ? detectCharset(input) : from
      if (!charset) return { text: input, detected: null, note: 'No legacy encoding detected; the text looks like Unicode already.' }
      return { text: toUnicode(input, charset), detected: charset }
    },
  },
  {
    name: 'hash',
    title: 'Hash / HMAC',
    description: `Hash UTF-8 text with ${HASH_ALGOS.join(', ')}; give a key to get an HMAC. Returns hex and base64.`,
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        algorithm: { type: 'string', enum: HASH_ALGOS, description: 'Default SHA-256.' },
        hmac_key: { type: 'string', description: 'Optional HMAC key (UTF-8).' },
      },
      required: ['text'],
    },
    async run(a) {
      const algo = oneOf<HashAlgo>(a, 'algorithm', HASH_ALGOS, 'SHA-256')
      const enc = new TextEncoder()
      const key = typeof a.hmac_key === 'string' ? enc.encode(text(a, 'hmac_key', false, 1000)) : undefined
      if (typeof a.text !== 'string') throw new InputError('"text" must be a string.')
      const out = await digest(algo, enc.encode(text(a, 'text', false)), key)
      return { algorithm: key ? `HMAC-${algo}` : algo, hex: toHex(out), base64: toBase64(out) }
    },
  },
  {
    name: 'generate_ids',
    title: 'Generate UUID / ULID / NanoID',
    description: 'Generate random identifiers: UUID v4, UUID v7 (time-ordered), ULID or NanoID.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['uuid4', 'uuid7', 'ulid', 'nanoid'], description: 'Default uuid4.' },
        count: { type: 'integer', minimum: 1, maximum: 100, description: 'Default 1.' },
        size: { type: 'integer', minimum: 2, maximum: 64, description: 'NanoID length. Default 21.' },
      },
    },
    run(a) {
      const kind = oneOf(a, 'kind', ['uuid4', 'uuid7', 'ulid', 'nanoid'], 'uuid4')
      const count = Math.round(number(a, 'count', 1, 1, 100))
      const size = Math.round(number(a, 'size', 21, 2, 64))
      const alphabet = uniqueChars(NANOID_DEFAULT)
      const make = { uuid4: uuidV4, uuid7: uuidV7, ulid: () => ulid(), nanoid: () => nanoid(alphabet, size) }[kind]
      return { kind, ids: Array.from({ length: count }, make) }
    },
  },
  {
    name: 'dns_lookup',
    title: 'DNS lookup',
    description: 'Look up DNS records of a domain through Cloudflare DNS-over-HTTPS (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA).',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'e.g. example.com' },
        type: { type: 'string', enum: ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'], description: 'Default A.' },
      },
      required: ['domain'],
    },
    async run(a) {
      let domain = text(a, 'domain', true, 300).trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/:?#].*$/, '').replace(/\.$/, '')
      try {
        domain = new URL(`http://${domain}`).hostname
      } catch {
        throw new InputError('Not a valid domain name.')
      }
      if (domain.length > 253 || !/^([a-z0-9_]([a-z0-9-_]{0,61}[a-z0-9_])?\.)+[a-z0-9-]{2,63}$/.test(domain)) throw new InputError('Not a valid domain name.')
      const type = oneOf(a, 'type', ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'], 'A')
      const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`DNS resolver answered HTTP ${res.status}.`)
      const data = (await res.json()) as { Status: number; Answer?: { name: string; type: number; TTL: number; data: string }[] }
      const STATUS = ['NOERROR', 'FORMERR', 'SERVFAIL', 'NXDOMAIN', 'NOTIMP', 'REFUSED']
      return {
        domain,
        type,
        status: STATUS[data.Status] ?? String(data.Status),
        answers: (data.Answer ?? []).map((x) => ({ name: x.name, ttl: x.TTL, data: x.data })),
      }
    },
  },
]

// ───────────────────────── JSON-RPC ─────────────────────────

async function handle(msg: unknown, ctx: Ctx): Promise<object | null> {
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return rpcError(null, -32600, 'Invalid request')
  const { id, method, params } = msg as { id?: unknown; method?: unknown; params?: Record<string, unknown> }
  if (typeof method !== 'string') return id === undefined ? null : rpcError(id, -32600, 'Invalid request') // phản hồi từ client: bỏ qua
  const isNotification = id === undefined
  const ok = (result: object) => (isNotification ? null : { jsonrpc: '2.0', id, result })

  switch (method) {
    case 'initialize': {
      const asked = params?.protocolVersion
      return ok({
        protocolVersion: typeof asked === 'string' && PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          'Tools from Internet Stuff (a free, privacy-first web toolbox). For anything that involves the user\'s own files ' +
          '(PDF, images, audio/video, documents), call find_tools and give the user the link: those tools run entirely in ' +
          'their browser and the file never leaves their machine.',
      })
    }
    case 'ping':
      return ok({})
    case 'tools/list':
      return ok({ tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: name === 'dns_lookup' } })) })
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params?.name)
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${String(params?.name)}`)
      const args = (params?.arguments ?? {}) as Args
      if (typeof args !== 'object' || Array.isArray(args)) return rpcError(id, -32602, 'arguments must be an object')
      try {
        const result = await tool.run(args, ctx)
        return ok({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result })
      } catch (e) {
        const message = e instanceof InputError ? e.message : `Tool failed: ${e instanceof Error ? e.message : String(e)}`
        return ok({ content: [{ type: 'text', text: message }], isError: true })
      }
    }
    default:
      if (method.startsWith('notifications/')) return null
      return isNotification ? null : rpcError(id, -32601, `Method not found: ${method}`)
  }
}

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request } = ctx
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (request.method !== 'POST') {
    return new Response('This MCP endpoint only accepts POST (Streamable HTTP, no SSE stream).\n', {
      status: 405,
      headers: { ...CORS, allow: 'POST, OPTIONS', 'content-type': 'text/plain; charset=utf-8' },
    })
  }
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return reply(415, rpcError(null, -32700, 'Content-Type must be application/json'))
  const raw = await request.text()
  if (raw.length > MAX_BODY) return reply(413, rpcError(null, -32600, 'Request too large'))
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return reply(400, rpcError(null, -32700, 'Parse error'))
  }
  // Bản 2025-03-26 cho phép gửi theo lô; các bản sau bỏ, nhưng nhận cả hai cũng không hại gì
  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return reply(400, rpcError(null, -32600, 'Invalid batch'))
    const out = (await Promise.all(body.map((m) => handle(m, ctx)))).filter(Boolean)
    return out.length ? reply(200, out) : new Response(null, { status: 202, headers: CORS })
  }
  const out = await handle(body, ctx)
  return out ? reply(200, out) : new Response(null, { status: 202, headers: CORS })
}
