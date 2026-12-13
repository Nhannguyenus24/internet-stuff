/**
 * POST /api/feedback — nhận góp ý từ hộp thoại "Góp ý" và ghi vào D1 (binding DB, xem wrangler.toml).
 *
 * Chống lạm dụng (gói miễn phí: 100k request/ngày, 100k dòng ghi D1/ngày):
 *  - chỉ JSON, thân ≤ 8 KB, Origin phải cùng gốc;
 *  - ô bẫy `website` (người thật không thấy): có chữ thì giả vờ nhận rồi bỏ;
 *  - tối đa RATE_PER_HOUR lần / giờ / IP (IP chỉ lưu dạng băm kèm ngày) và DAILY_CAP lần / ngày toàn site;
 *  - Cloudflare Turnstile nếu đặt secret TURNSTILE_SECRET (kèm VITE_TURNSTILE_SITE_KEY lúc build).
 */

interface D1Statement {
  bind(...values: unknown[]): D1Statement
  first<T>(): Promise<T | null>
  run(): Promise<unknown>
}
interface Env {
  DB: { prepare(sql: string): D1Statement }
  TURNSTILE_SECRET?: string
}
interface Ctx {
  request: Request
  env: Env
}

const MAX_BODY = 8 * 1024
const RATE_PER_HOUR = 5
const DAILY_CAP = 2000

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

/** Chuỗi tuỳ chọn, cắt khoảng trắng; sai kiểu hoặc quá dài thì ném lỗi. */
function str(v: unknown, max: number, pattern?: RegExp): string | null {
  if (v == null || v === '') return null
  if (typeof v !== 'string') throw new Error('type')
  const s = v.trim()
  if (!s) return null
  if (s.length > max || (pattern && !pattern.test(s))) throw new Error('format')
  return s
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function turnstileOk(secret: string, token: unknown, ip: string | null): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const form = new FormData()
  form.append('secret', secret)
  form.append('response', token)
  if (ip) form.append('remoteip', ip)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
  const data = (await res.json().catch(() => null)) as { success?: boolean } | null
  return data?.success === true
}

export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || new URL(origin).host !== new URL(request.url).host) return json(403, { error: 'origin' })
  if (!request.headers.get('content-type')?.includes('application/json')) return json(415, { error: 'content-type' })
  const raw = await request.text()
  if (raw.length > MAX_BODY) return json(413, { error: 'too-large' })

  let body: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape')
    body = parsed as Record<string, unknown>
  } catch {
    return json(400, { error: 'json' })
  }
  // Bot điền ô bẫy: trả "đã nhận" để nó không thử cách khác
  if (body.website) return json(200, { ok: true })

  let row
  try {
    const rating = body.rating == null ? null : body.rating === 1 || body.rating === -1 ? body.rating : NaN
    if (Number.isNaN(rating)) throw new Error('rating')
    row = {
      rating,
      message: str(body.message, 2000),
      email: str(body.email, 200, /^[^\s@]+@[^\s@]+\.[^\s@]+$/),
      tool: str(body.tool, 80, /^[a-z0-9-]+$/),
      path: str(body.path, 200, /^\/[^\s]*$/),
      lang: str(body.lang, 10, /^[a-z]{2,3}(-[A-Za-z0-9]+)?$/),
      version: str(body.version, 30, /^[0-9A-Za-z.+-]+$/),
    }
  } catch {
    return json(400, { error: 'invalid' })
  }
  if (row.rating == null && !row.message) return json(400, { error: 'empty' })

  const ip = request.headers.get('cf-connecting-ip')
  if (env.TURNSTILE_SECRET && !(await turnstileOk(env.TURNSTILE_SECRET, body.turnstileToken, ip))) {
    return json(403, { error: 'captcha' })
  }

  const day = new Date().toISOString().slice(0, 10)
  const ipHash = ip ? await sha256(`${ip}|${day}|internet-stuff-feedback`) : null
  const counts = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM feedback WHERE ip_hash = ?1 AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 hour')) AS mine,
       (SELECT COUNT(*) FROM feedback WHERE created_at >= ?2) AS today`,
  )
    .bind(ipHash, `${day}T00:00:00Z`)
    .first<{ mine: number; today: number }>()
  if (counts && ipHash && counts.mine >= RATE_PER_HOUR) return json(429, { error: 'rate' })
  if (counts && counts.today >= DAILY_CAP) return json(503, { error: 'busy' })

  const ua = (request.headers.get('user-agent') ?? '').slice(0, 300) || null
  await env.DB.prepare(
    'INSERT INTO feedback (tool, path, lang, version, rating, message, email, ua, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)',
  )
    .bind(row.tool, row.path, row.lang, row.version, row.rating, row.message, row.email, ua, ipHash)
    .run()
  return json(200, { ok: true })
}
