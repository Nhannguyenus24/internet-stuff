/** Bộ tạo dữ liệu giả: RNG có hạt giống (cùng hạt giống → cùng dữ liệu), các kiểu trường và bộ xuất JSON/CSV/SQL. */
import * as P from './mockPools.ts'

// ───────────────────────── RNG có hạt giống ─────────────────────────

/** Băm chuỗi thành 4 số 32 bit (cyrb128) để khởi tạo sfc32. */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703
  let h2 = 3144134277
  let h3 = 1013904242
  let h4 = 2773480762
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213)
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067)
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213)
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
  h1 ^= h2 ^ h3 ^ h4
  h2 ^= h1
  h3 ^= h1
  h4 ^= h1
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0]
}

export interface Rng {
  /** Số thực trong [0, 1) */
  next(): number
  /** Số nguyên trong [min, max] */
  int(min: number, max: number): number
  pick<T>(arr: readonly T[]): T
  weighted<T>(arr: readonly T[], weights: readonly number[]): T
  chance(p: number): boolean
}

/** sfc32 — nhanh, chu kỳ dài, đủ tốt cho dữ liệu thử (KHÔNG dùng cho mật mã). */
export function createRng(seed: string): Rng {
  let [a, b, c, d] = cyrb128(seed)
  const next = () => {
    a >>>= 0
    b >>>= 0
    c >>>= 0
    d >>>= 0
    let t = (a + b) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    d = (d + 1) | 0
    t = (t + d) | 0
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
  for (let i = 0; i < 12; i++) next()
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    weighted: (arr, weights) => {
      const total = weights.reduce((s, w) => s + w, 0)
      let r = next() * total
      for (let i = 0; i < arr.length; i++) {
        r -= weights[i]
        if (r < 0) return arr[i]
      }
      return arr[arr.length - 1]
    },
    chance: (p) => next() < p,
  }
  return rng
}

/** Hạt giống ngẫu nhiên dễ đọc, vd "k3v9-q2xm". */
export function randomSeed(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  const buf = new Uint32Array(8)
  crypto.getRandomValues(buf)
  const s = [...buf].map((x) => chars[x % chars.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4)}`
}

// ───────────────────────── Trường ─────────────────────────

export const FIELD_TYPES = [
  'id', 'uuid', 'fullName', 'firstName', 'lastName', 'gender', 'email', 'username', 'phone', 'address', 'city', 'company',
  'job', 'date', 'integer', 'decimal', 'boolean', 'enum', 'lorem', 'url', 'ipv4', 'color',
] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export type DateFormat = 'date' | 'sql' | 'iso' | 'vn' | 'unix'
export type PhoneFormat = 'plain' | 'spaced' | 'intl'
export type Locale = 'vi' | 'en' | 'mixed'

export interface Field {
  id: number
  name: string
  type: FieldType
  /** Số / độ dài nhỏ nhất (integer, decimal, lorem, id = số bắt đầu) */
  min: number
  max: number
  decimals: number
  /** YYYY-MM-DD */
  from: string
  to: string
  dateFormat: DateFormat
  phoneFormat: PhoneFormat
  /** Danh sách giá trị, cách nhau bằng dấu phẩy (enum) */
  values: string
  /** % giá trị true (boolean) */
  truePct: number
  /** % ô để trống (null) */
  nullPct: number
}

export const FIELD_DEFAULTS: Record<FieldType, Partial<Field>> = {
  id: { min: 1 },
  uuid: {},
  fullName: {},
  firstName: {},
  lastName: {},
  gender: {},
  email: {},
  username: {},
  phone: { phoneFormat: 'plain' },
  address: {},
  city: {},
  company: {},
  job: {},
  date: { from: '2020-01-01', to: '2025-12-31', dateFormat: 'date' },
  integer: { min: 1, max: 100 },
  decimal: { min: 0, max: 1000, decimals: 2 },
  boolean: { truePct: 50 },
  enum: { values: 'new, processing, done' },
  lorem: { min: 5, max: 12 },
  url: {},
  ipv4: {},
  color: {},
}

let nextId = 1
export function makeField(name: string, type: FieldType, extra: Partial<Field> = {}): Field {
  return {
    id: nextId++,
    name,
    type,
    min: 1,
    max: 100,
    decimals: 2,
    from: '2020-01-01',
    to: '2025-12-31',
    dateFormat: 'date',
    phoneFormat: 'plain',
    values: '',
    truePct: 50,
    nullPct: 0,
    ...FIELD_DEFAULTS[type],
    ...extra,
  }
}

export type Value = string | number | boolean | null

interface Person {
  lang: 'vi' | 'en'
  male: boolean
  first: string
  last: string
  full: string
}

const ascii = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

function makePerson(rng: Rng, locale: Locale): Person {
  const lang = locale === 'mixed' ? (rng.chance(0.5) ? 'vi' : 'en') : locale
  const male = rng.chance(0.5)
  if (lang === 'vi') {
    const last = rng.weighted(
      P.VI_LAST.map((x) => x[0]),
      P.VI_LAST.map((x) => x[1]),
    )
    const middle = rng.pick(male ? P.VI_MIDDLE_M : P.VI_MIDDLE_F)
    let first = rng.pick(male ? P.VI_FIRST_M : P.VI_FIRST_F)
    if (first === middle) first = rng.pick(male ? P.VI_FIRST_M : P.VI_FIRST_F)
    return { lang, male, first, last, full: `${last} ${middle} ${first}` }
  }
  const first = rng.pick(male ? P.EN_FIRST_M : P.EN_FIRST_F)
  const last = rng.pick(P.EN_LAST)
  return { lang, male, first, last, full: `${first} ${last}` }
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

function dateValue(rng: Rng, f: Field): Value {
  let a = Date.parse(`${f.from}T00:00:00Z`)
  let b = Date.parse(`${f.to}T23:59:59Z`)
  if (Number.isNaN(a)) a = Date.UTC(2020, 0, 1)
  if (Number.isNaN(b)) b = Date.UTC(2025, 11, 31, 23, 59, 59)
  if (b < a) [a, b] = [b, a]
  const ms = a + Math.floor(rng.next() * (b - a + 1))
  const d = new Date(Math.floor(ms / 1000) * 1000)
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  switch (f.dateFormat) {
    case 'date':
      return date
    case 'sql':
      return `${date} ${time}`
    case 'iso':
      return `${date}T${time}Z`
    case 'vn':
      return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
    case 'unix':
      return Math.floor(ms / 1000)
  }
}

function phone(rng: Rng, f: Field, lang: 'vi' | 'en'): string {
  if (lang === 'en') {
    const area = rng.int(201, 989)
    const mid = rng.int(200, 999)
    const end = pad(rng.int(0, 9999), 4)
    return f.phoneFormat === 'intl' ? `+1 ${area} ${mid} ${end}` : f.phoneFormat === 'spaced' ? `(${area}) ${mid}-${end}` : `${area}${mid}${end}`
  }
  const prefix = rng.pick(P.VI_MOBILE_PREFIXES)
  const rest = pad(rng.int(0, 9_999_999), 7)
  if (f.phoneFormat === 'intl') return `+84 ${prefix.slice(1)} ${rest.slice(0, 3)} ${rest.slice(3)}`
  if (f.phoneFormat === 'spaced') return `${prefix}${rest[0]} ${rest.slice(1, 4)} ${rest.slice(4)}`
  return prefix + rest
}

function words(rng: Rng, n: number, lang: 'vi' | 'en'): string {
  const pool = lang === 'vi' ? P.VI_LOREM : P.LOREM
  const out = Array.from({ length: n }, () => rng.pick(pool))
  const s = out.join(' ')
  return s.charAt(0).toLocaleUpperCase() + s.slice(1) + '.'
}

function uuid(rng: Rng): string {
  const b = Array.from({ length: 16 }, () => rng.int(0, 255))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function fieldValue(rng: Rng, f: Field, row: number, person: () => Person, locale: Locale): Value {
  const lang = () => person().lang
  switch (f.type) {
    case 'id':
      return (Number.isFinite(f.min) ? f.min : 1) + row
    case 'uuid':
      return uuid(rng)
    case 'fullName':
      return person().full
    case 'firstName':
      return person().first
    case 'lastName':
      return person().last
    case 'gender':
      return person().lang === 'vi' ? (person().male ? 'Nam' : 'Nữ') : person().male ? 'male' : 'female'
    case 'email': {
      const p = person()
      const first = ascii(p.first)
      const last = ascii(p.last)
      const n = rng.int(1, 99)
      const local = rng.pick([`${first}.${last}`, `${first}${last}${n}`, `${first[0]}${last}`, `${last}.${first}${n}`, `${first}_${last}`, `${first}${pad(n)}`])
      return `${local}@${rng.pick(p.lang === 'vi' ? P.VI_EMAIL_DOMAINS : P.EMAIL_DOMAINS)}`
    }
    case 'username': {
      const p = person()
      return rng.pick([`${ascii(p.first)}${ascii(p.last)}`, `${ascii(p.first)}_${ascii(p.last)}`, `${ascii(p.last)}${ascii(p.first)}`]) + rng.int(1, 999)
    }
    case 'phone':
      return phone(rng, f, locale === 'mixed' ? lang() : locale)
    case 'address': {
      if ((locale === 'mixed' ? lang() : locale) === 'en') {
        const i = rng.int(0, P.EN_CITIES.length - 1)
        return `${rng.int(1, 9999)} ${rng.pick(P.EN_STREETS)}, ${P.EN_CITIES[i]}, ${P.EN_STATES[i]} ${pad(rng.int(10000, 99999), 5)}`
      }
      const num = rng.chance(0.25) ? `${rng.int(1, 300)}/${rng.int(1, 40)}` : `${rng.int(1, 500)}${rng.chance(0.1) ? 'A' : ''}`
      const unit = rng.chance(0.75) ? 'Phường' : 'Xã'
      const province = rng.weighted(P.VI_PROVINCES, P.VI_PROVINCE_WEIGHTS)
      return `${num} ${rng.pick(P.VI_STREETS)}, ${unit} ${rng.pick(P.VI_WARDS)}, ${province}`
    }
    case 'city':
      return (locale === 'mixed' ? lang() : locale) === 'en' ? rng.pick(P.EN_CITIES) : rng.weighted(P.VI_PROVINCES, P.VI_PROVINCE_WEIGHTS)
    case 'company':
      return (locale === 'mixed' ? lang() : locale) === 'en'
        ? `${rng.pick(P.EN_COMPANY_WORDS)} ${rng.pick(P.EN_COMPANY_FIELDS)} ${rng.pick(P.EN_COMPANY_SUFFIX)}`
        : `${rng.pick(P.VI_COMPANY_TYPES)} ${rng.pick(P.VI_COMPANY_FIELDS)} ${rng.pick(P.VI_COMPANY_WORDS)}`
    case 'job':
      return (locale === 'mixed' ? lang() : locale) === 'en' ? rng.pick(P.EN_JOBS) : rng.pick(P.VI_JOBS)
    case 'date':
      return dateValue(rng, f)
    case 'integer': {
      const lo = Math.ceil(Math.min(f.min, f.max))
      const hi = Math.floor(Math.max(f.min, f.max))
      return hi < lo ? lo : rng.int(lo, hi)
    }
    case 'decimal': {
      const lo = Math.min(f.min, f.max)
      const hi = Math.max(f.min, f.max)
      const d = Math.max(0, Math.min(10, Math.round(f.decimals)))
      return Number((lo + rng.next() * (hi - lo)).toFixed(d))
    }
    case 'boolean':
      return rng.chance(f.truePct / 100)
    case 'enum': {
      const list = f.values
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      return list.length ? rng.pick(list) : null
    }
    case 'lorem': {
      const lo = Math.max(1, Math.round(Math.min(f.min, f.max)))
      const hi = Math.min(500, Math.max(lo, Math.round(Math.max(f.min, f.max))))
      return words(rng, rng.int(lo, hi), locale === 'mixed' ? lang() : locale)
    }
    case 'url':
      return `https://${rng.chance(0.5) ? 'www.' : ''}${rng.pick(P.URL_WORDS)}${rng.pick(P.URL_WORDS)}.${rng.pick(P.TLDS)}${rng.chance(0.5) ? `/${rng.pick(P.URL_WORDS)}/${rng.int(1, 9999)}` : ''}`
    case 'ipv4': {
      let first = rng.int(1, 223)
      while (first === 10 || first === 127) first = rng.int(1, 223)
      return `${first}.${rng.int(0, 255)}.${rng.int(0, 255)}.${rng.int(1, 254)}`
    }
    case 'color':
      return '#' + rng.int(0, 0xffffff).toString(16).padStart(6, '0')
  }
}

export const MAX_ROWS = 10_000

/** Sinh `count` dòng. Mỗi dòng có một "người" riêng nên họ tên, email, tên đăng nhập khớp nhau. */
export function generateRows(fields: Field[], count: number, seed: string, locale: Locale): Value[][] {
  const rng = createRng(seed)
  const n = Math.max(0, Math.min(MAX_ROWS, Math.floor(count)))
  const rows: Value[][] = []
  for (let r = 0; r < n; r++) {
    let p: Person | null = null
    const person = () => (p ??= makePerson(rng, locale))
    rows.push(
      fields.map((f) => {
        // Luôn rút số cho phần null để thay đổi % null không làm xáo trộn các cột khác
        const isNull = rng.next() * 100 < f.nullPct && f.type !== 'id'
        const v = fieldValue(rng, f, r, person, locale)
        return isNull ? null : v
      }),
    )
  }
  return rows
}

// ───────────────────────── Xuất ─────────────────────────

/** Tên cột không trùng, không rỗng. */
export function columnNames(fields: Field[]): string[] {
  const seen = new Map<string, number>()
  return fields.map((f, i) => {
    const base = f.name.trim() || `col${i + 1}`
    const k = seen.get(base) ?? 0
    seen.set(base, k + 1)
    return k ? `${base}_${k + 1}` : base
  })
}

export function toJson(fields: Field[], rows: Value[][], lines = false): string {
  const names = columnNames(fields)
  const objs = rows.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i]])))
  return lines ? objs.map((o) => JSON.stringify(o)).join('\n') + (objs.length ? '\n' : '') : JSON.stringify(objs, null, 2) + '\n'
}

const csvCell = (v: Value, delimiter: string) => {
  const s = v === null ? '' : String(v)
  return s.includes(delimiter) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(fields: Field[], rows: Value[][], delimiter = ','): string {
  const lines = [columnNames(fields), ...rows].map((r) => r.map((v) => csvCell(v, delimiter)).join(delimiter))
  return lines.join('\r\n') + '\r\n'
}

export type QuoteStyle = 'auto' | 'ansi' | 'mysql' | 'tsql'

export function quoteIdent(name: string, style: QuoteStyle): string {
  switch (style) {
    case 'ansi':
      return `"${name.replace(/"/g, '""')}"`
    case 'mysql':
      return `\`${name.replace(/`/g, '``')}\``
    case 'tsql':
      return `[${name.replace(/]/g, ']]')}]`
    default:
      return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`
  }
}

function sqlValue(v: Value, style: QuoteStyle): string {
  if (v === null) return 'NULL'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return style === 'tsql' ? (v ? '1' : '0') : v ? 'TRUE' : 'FALSE'
  return `'${v.replace(/'/g, "''")}'`
}

function sqlType(f: Field, style: QuoteStyle): string {
  switch (f.type) {
    case 'id':
    case 'integer':
      return 'INTEGER'
    case 'decimal':
      return `DECIMAL(${Math.max(10, String(Math.trunc(Math.max(Math.abs(f.min), Math.abs(f.max)))).length + f.decimals)}, ${f.decimals})`
    case 'boolean':
      return style === 'tsql' ? 'BIT' : 'BOOLEAN'
    case 'date':
      return f.dateFormat === 'date' ? 'DATE' : f.dateFormat === 'unix' ? 'BIGINT' : f.dateFormat === 'vn' ? 'VARCHAR(10)' : style === 'tsql' ? 'DATETIME2' : 'TIMESTAMP'
    case 'uuid':
      return style === 'tsql' ? 'UNIQUEIDENTIFIER' : 'CHAR(36)'
    case 'lorem':
    case 'address':
      return style === 'tsql' ? 'NVARCHAR(MAX)' : 'TEXT'
    default:
      return style === 'tsql' ? 'NVARCHAR(255)' : 'VARCHAR(255)'
  }
}

export interface SqlOptions {
  table: string
  quote: QuoteStyle
  /** Số dòng mỗi câu INSERT */
  batch: number
  createTable: boolean
}

export function toSql(fields: Field[], rows: Value[][], o: SqlOptions): string {
  const table = quoteIdent(o.table.trim() || 'du_lieu', o.quote)
  const cols = columnNames(fields).map((n) => quoteIdent(n, o.quote))
  const out: string[] = []
  if (o.createTable) {
    const defs = fields.map((f, i) => `  ${cols[i]} ${sqlType(f, o.quote)}${f.type === 'id' ? ' PRIMARY KEY' : f.nullPct === 0 ? ' NOT NULL' : ''}`)
    out.push(`CREATE TABLE ${table} (\n${defs.join(',\n')}\n);\n`)
  }
  const head = `INSERT INTO ${table} (${cols.join(', ')}) VALUES`
  const batch = Math.max(1, o.batch)
  for (let i = 0; i < rows.length; i += batch) {
    const chunk = rows.slice(i, i + batch).map((r) => `(${r.map((v) => sqlValue(v, o.quote)).join(', ')})`)
    out.push(batch === 1 ? `${head} ${chunk[0]};` : `${head}\n  ${chunk.join(',\n  ')};`)
  }
  return out.join('\n') + '\n'
}
