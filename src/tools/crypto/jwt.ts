import { t } from '../../i18n/index.ts'
import { parsePemKey, type KeyKind } from './asn1.ts'
import { decodeInput, fromBase64, toBase64Url, toPem, utf8, type KeyEncoding } from './bytes.ts'

/** Ký và xác minh JWS dạng rút gọn (JWT) bằng Web Crypto: HS*, RS*, PS*, ES*, EdDSA. */

export const JWT_ALGS = [
  'HS256',
  'HS384',
  'HS512',
  'RS256',
  'RS384',
  'RS512',
  'PS256',
  'PS384',
  'PS512',
  'ES256',
  'ES384',
  'ES512',
  'EdDSA',
] as const
export type JwtAlg = (typeof JWT_ALGS)[number]

export const isHmac = (alg: JwtAlg) => alg.startsWith('HS')

const hashOf = (alg: JwtAlg) => (alg === 'EdDSA' ? 'SHA-512' : `SHA-${alg.slice(2)}`)
const CURVE_OF: Record<string, 'P-256' | 'P-384' | 'P-521'> = { ES256: 'P-256', ES384: 'P-384', ES512: 'P-521' }

function importParams(alg: JwtAlg): RsaHashedImportParams | EcKeyImportParams | HmacImportParams | Algorithm {
  const hash = hashOf(alg)
  if (alg.startsWith('HS')) return { name: 'HMAC', hash }
  if (alg.startsWith('RS')) return { name: 'RSASSA-PKCS1-v1_5', hash }
  if (alg.startsWith('PS')) return { name: 'RSA-PSS', hash }
  if (alg.startsWith('ES')) return { name: 'ECDSA', namedCurve: CURVE_OF[alg] }
  return { name: 'Ed25519' }
}

function signParams(alg: JwtAlg): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  if (alg.startsWith('HS')) return 'HMAC'
  if (alg.startsWith('RS')) return 'RSASSA-PKCS1-v1_5'
  if (alg.startsWith('PS')) return { name: 'RSA-PSS', saltLength: Number(alg.slice(2)) / 8 }
  if (alg.startsWith('ES')) return { name: 'ECDSA', hash: hashOf(alg) }
  return 'Ed25519'
}

/** Loại khoá mà thuật toán cần — để báo lỗi rõ ràng thay vì lỗi chung chung của Web Crypto. */
function checkKind(alg: JwtAlg, kind: KeyKind) {
  const ok =
    alg.startsWith('RS') || alg.startsWith('PS')
      ? kind.type === 'RSA'
      : alg.startsWith('ES')
        ? kind.type === 'EC' && kind.curve === CURVE_OF[alg]
        : kind.type === 'Ed25519'
  if (!ok) {
    const have = kind.type === 'EC' ? `EC ${kind.curve}` : kind.type
    const need = alg.startsWith('ES') ? `EC ${CURVE_OF[alg]}` : alg === 'EdDSA' ? 'Ed25519' : 'RSA'
    throw new Error(t('Khoá là {have} nhưng {alg} cần khoá {need}.', { have, alg, need }))
  }
}

function jwkKind(jwk: JsonWebKey): KeyKind {
  if (jwk.kty === 'RSA') return { type: 'RSA' }
  if (jwk.kty === 'EC' && (jwk.crv === 'P-256' || jwk.crv === 'P-384' || jwk.crv === 'P-521')) return { type: 'EC', curve: jwk.crv }
  if (jwk.kty === 'OKP' && jwk.crv === 'Ed25519') return { type: 'Ed25519' }
  throw new Error(t('JWK có kty/crv không được hỗ trợ.'))
}

const PRIVATE_FIELDS = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth', 'k'] as const

/**
 * Nhập khoá cho thuật toán đã chọn.
 * - HS*: `text` là khoá bí mật (văn bản / hex / Base64).
 * - Còn lại: PEM (PKCS#8, SPKI, PKCS#1, SEC1, chứng chỉ) hoặc JWK. Khi cần khoá công khai mà người dùng
 *   đưa khoá riêng, khoá công khai được suy ra từ khoá riêng.
 */
export async function importKey(alg: JwtAlg, text: string, usage: 'sign' | 'verify', encoding: KeyEncoding = 'text'): Promise<CryptoKey> {
  const params = importParams(alg)
  if (isHmac(alg)) {
    const raw = decodeInput(text, encoding)
    if (raw.length === 0) throw new Error(t('Khoá bí mật đang trống.'))
    return crypto.subtle.importKey('raw', raw, params, false, [usage])
  }
  const s = text.trim()
  if (!s) throw new Error(t('Chưa có khoá.'))
  let jwk: JsonWebKey | null = null
  let isPrivate: boolean
  let der: Uint8Array<ArrayBuffer> | null = null
  let format: 'pkcs8' | 'spki' = 'spki'
  if (s.startsWith('{')) {
    try {
      jwk = JSON.parse(s) as JsonWebKey
    } catch {
      throw new Error(t('JWK không phải JSON hợp lệ.'))
    }
    checkKind(alg, jwkKind(jwk))
    isPrivate = typeof jwk.d === 'string'
    // Bỏ alg/key_ops/use có sẵn trong JWK để Web Crypto không từ chối vì khác thuật toán
    const { alg: _alg, key_ops: _ops, use: _use, ...rest } = jwk
    jwk = rest
  } else {
    const parsed = parsePemKey(s)
    checkKind(alg, parsed.kind)
    isPrivate = parsed.format === 'pkcs8'
    der = parsed.der
    format = parsed.format
  }
  if (usage === 'sign') {
    if (!isPrivate) throw new Error(t('Cần khoá RIÊNG để ký — khoá này là khoá công khai.'))
    return jwk
      ? crypto.subtle.importKey('jwk', jwk, params, false, ['sign'])
      : crypto.subtle.importKey('pkcs8', der!, params, false, ['sign'])
  }
  if (isPrivate) {
    // Suy ra khoá công khai: nhập khoá riêng (cho phép xuất), xuất JWK rồi bỏ các trường bí mật
    const priv = jwk
      ? await crypto.subtle.importKey('jwk', jwk, params, true, ['sign'])
      : await crypto.subtle.importKey('pkcs8', der!, params, true, ['sign'])
    const full = await crypto.subtle.exportKey('jwk', priv)
    for (const f of PRIVATE_FIELDS) delete (full as Record<string, unknown>)[f]
    delete full.key_ops
    delete full.alg
    return crypto.subtle.importKey('jwk', full, params, false, ['verify'])
  }
  return jwk
    ? crypto.subtle.importKey('jwk', jwk, params, false, ['verify'])
    : crypto.subtle.importKey(format, der!, params, false, ['verify'])
}

function parseObject(text: string, what: string): Record<string, unknown> {
  let v: unknown
  try {
    v = JSON.parse(text)
  } catch (e) {
    throw new Error(t('{what} không phải JSON hợp lệ: {message}', { what, message: e instanceof Error ? e.message : String(e) }), { cause: e })
  }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(t('{what} phải là một đối tượng JSON.', { what }))
  return v as Record<string, unknown>
}

export async function signJwt(alg: JwtAlg, headerText: string, payloadText: string, key: CryptoKey): Promise<string> {
  const header = { ...parseObject(headerText, 'Header'), alg }
  const payload = parseObject(payloadText, 'Payload')
  const input = `${toBase64Url(utf8(JSON.stringify(header)))}.${toBase64Url(utf8(JSON.stringify(payload)))}`
  const sig = new Uint8Array(await crypto.subtle.sign(signParams(alg), key, utf8(input)))
  return `${input}.${toBase64Url(sig)}`
}

export interface SplitToken {
  header: Record<string, unknown>
  payload: Record<string, unknown> | null
  alg: string
  signingInput: string
  signature: Uint8Array<ArrayBuffer>
}

export function splitJwt(raw: string): SplitToken {
  const token = raw.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '')
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error(t('JWT phải có 3 phần ngăn bởi dấu chấm — chuỗi này có {count} phần.', { count: parts.length }))
  const dec = (s: string, what: string) => {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(fromBase64(s))
    } catch {
      throw new Error(t('{what} không phải Base64URL hợp lệ.', { what }))
    }
  }
  const header = parseObject(dec(parts[0], 'Header'), 'Header')
  let payload: Record<string, unknown> | null = null
  try {
    payload = parseObject(dec(parts[1], 'Payload'), 'Payload')
  } catch {
    payload = null // payload không bắt buộc là JSON trong JWS
  }
  let signature: Uint8Array<ArrayBuffer>
  try {
    signature = fromBase64(parts[2])
  } catch {
    throw new Error(t('Chữ ký không phải Base64URL hợp lệ.'))
  }
  return { header, payload, alg: String(header.alg ?? ''), signingInput: `${parts[0]}.${parts[1]}`, signature }
}

export async function verifyJwt(tok: SplitToken, key: CryptoKey): Promise<boolean> {
  const alg = tok.alg as JwtAlg
  return crypto.subtle.verify(signParams(alg), key, tok.signature, utf8(tok.signingInput))
}

/** Tạo cặp khoá mẫu cho thuật toán bất đối xứng — trả về PEM khoá riêng + khoá công khai. */
export async function sampleKeyPair(alg: JwtAlg): Promise<{ privatePem: string; publicPem: string }> {
  const params = importParams(alg)
  const gen =
    'namedCurve' in params || params.name === 'Ed25519'
      ? params
      : { ...params, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
  const pair = (await crypto.subtle.generateKey(gen as RsaHashedKeyGenParams, true, ['sign', 'verify'])) as CryptoKeyPair
  const [p8, spki] = await Promise.all([crypto.subtle.exportKey('pkcs8', pair.privateKey), crypto.subtle.exportKey('spki', pair.publicKey)])
  return { privatePem: toPem(new Uint8Array(p8), 'PRIVATE KEY'), publicPem: toPem(new Uint8Array(spki), 'PUBLIC KEY') }
}
