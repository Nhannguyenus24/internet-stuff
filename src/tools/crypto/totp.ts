import { t } from '../../i18n/index.ts'
import { fromBase32, toBase32, type Bytes } from './bytes.ts'

/** HOTP (RFC 4226) / TOTP (RFC 6238) và địa chỉ otpauth:// (định dạng Google Authenticator). */

export type OtpAlgo = 'SHA1' | 'SHA256' | 'SHA512'
export const OTP_ALGOS: OtpAlgo[] = ['SHA1', 'SHA256', 'SHA512']

const WEB_ALGO: Record<OtpAlgo, string> = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }

export async function hotp(secret: Bytes, counter: number, digits = 6, algo: OtpAlgo = 'SHA1'): Promise<string> {
  const msg = new Uint8Array(8)
  const view = new DataView(msg.buffer)
  view.setUint32(0, Math.floor(counter / 2 ** 32))
  view.setUint32(4, counter >>> 0)
  // Web Crypto không nhận khoá HMAC rỗng → một byte 0 tương đương theo định nghĩa HMAC
  const raw = secret.length ? secret : new Uint8Array(1)
  const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: WEB_ALGO[algo] }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg))
  const off = mac[mac.length - 1] & 0x0f
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3]
  return String(bin % 10 ** digits).padStart(digits, '0')
}

export const counterAt = (unixSeconds: number, period: number) => Math.floor(unixSeconds / period)

export const totp = (secret: Bytes, unixSeconds: number, digits = 6, algo: OtpAlgo = 'SHA1', period = 30) =>
  hotp(secret, counterAt(unixSeconds, period), digits, algo)

export interface OtpConfig {
  secret: string
  issuer: string
  account: string
  algo: OtpAlgo
  digits: number
  period: number
  /** 'hotp' thì dùng counter thay vì thời gian */
  type: 'totp' | 'hotp'
  counter: number
}

export const DEFAULT_CONFIG: OtpConfig = {
  secret: '',
  issuer: '',
  account: '',
  algo: 'SHA1',
  digits: 6,
  period: 30,
  type: 'totp',
  counter: 0,
}

/** Khoá ngẫu nhiên 160 bit (độ dài RFC 4226 khuyên dùng) dạng Base32. */
export const randomSecret = (bytes = 20) => toBase32(crypto.getRandomValues(new Uint8Array(bytes)))

/** Chuẩn hoá khoá Base32 người dùng nhập; ném lỗi nếu sai. */
export function normalizeSecret(input: string): string {
  const bytes = fromBase32(input)
  if (bytes.length === 0) throw new Error(t('Khoá bí mật đang trống.'))
  return input.toUpperCase().replace(/[\s=-]+/g, '')
}

/** Đọc otpauth://totp/Issuer:account?secret=…&issuer=…&algorithm=…&digits=…&period=… */
export function parseOtpauth(uri: string): OtpConfig {
  let u: URL
  try {
    u = new URL(uri.trim())
  } catch {
    throw new Error(t('Không phải địa chỉ otpauth:// hợp lệ.'))
  }
  if (u.protocol === 'otpauth-migration:') {
    throw new Error(t('Đây là mã xuất hàng loạt của Google Authenticator (otpauth-migration://) — hãy xuất từng tài khoản hoặc dùng mã QR gốc của dịch vụ.'))
  }
  if (u.protocol !== 'otpauth:') throw new Error(t('Không phải địa chỉ otpauth:// hợp lệ.'))
  // URL không đặc biệt: host là "totp"/"hotp", pathname là "/Issuer:account"
  const type = (u.host || u.pathname.replace(/^\/\//, '').split('/')[0]).toLowerCase()
  if (type !== 'totp' && type !== 'hotp') throw new Error(t('Loại mã “{type}” không được hỗ trợ (chỉ totp hoặc hotp).', { type }))
  const label = decodeURIComponent((u.host ? u.pathname : u.pathname.replace(/^\/\/[^/]*/, '')).replace(/^\//, ''))
  const colon = label.indexOf(':')
  const labelIssuer = colon >= 0 ? label.slice(0, colon).trim() : ''
  const account = (colon >= 0 ? label.slice(colon + 1) : label).trim()
  const p = u.searchParams
  const secret = p.get('secret')
  if (!secret) throw new Error(t('Địa chỉ otpauth thiếu tham số secret.'))
  const algo = (p.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '') as OtpAlgo
  if (!OTP_ALGOS.includes(algo)) throw new Error(t('Thuật toán “{algo}” không được hỗ trợ.', { algo }))
  const digits = Number(p.get('digits') ?? 6)
  const period = Number(p.get('period') ?? 30)
  return {
    secret: normalizeSecret(secret),
    issuer: p.get('issuer') ?? labelIssuer,
    account,
    algo,
    digits: digits >= 6 && digits <= 10 ? Math.floor(digits) : 6,
    period: period > 0 ? Math.floor(period) : 30,
    type,
    counter: Math.max(0, Math.floor(Number(p.get('counter') ?? 0)) || 0),
  }
}

/** Dựng otpauth:// — chỉ ghi các tham số khác mặc định để mọi ứng dụng đều đọc được. */
export function buildOtpauth(c: OtpConfig): string {
  const label = c.issuer ? `${encodeURIComponent(c.issuer)}:${encodeURIComponent(c.account)}` : encodeURIComponent(c.account)
  const params = [`secret=${c.secret}`]
  if (c.issuer) params.push(`issuer=${encodeURIComponent(c.issuer)}`)
  if (c.algo !== 'SHA1') params.push(`algorithm=${c.algo}`)
  if (c.digits !== 6) params.push(`digits=${c.digits}`)
  if (c.type === 'totp' && c.period !== 30) params.push(`period=${c.period}`)
  if (c.type === 'hotp') params.push(`counter=${c.counter}`)
  return `otpauth://${c.type}/${label}?${params.join('&')}`
}
