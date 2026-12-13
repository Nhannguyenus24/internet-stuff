import { t } from '../../i18n/index.ts'
import { concat, fromBase64, fromHex, toHex, type Bytes } from './bytes.ts'

/**
 * Đọc/ghi DER tối thiểu để chuyển giữa các định dạng khoá: PKCS#1, SEC1, PKCS#8, SPKI, chứng chỉ X.509.
 * Web Crypto chỉ nhận PKCS#8 (khoá riêng) và SPKI (khoá công khai), nên các dạng khác được bọc lại.
 */

export interface Tlv {
  tag: number
  /** Vị trí byte tag */
  pos: number
  /** Vị trí bắt đầu phần nội dung */
  start: number
  /** Vị trí ngay sau phần nội dung */
  end: number
}

export function readTlv(der: Uint8Array, pos: number): Tlv {
  if (pos + 2 > der.length) throw new Error(t('Dữ liệu DER bị cắt cụt.'))
  const tag = der[pos]
  let len = der[pos + 1]
  let start = pos + 2
  if (len & 0x80) {
    const n = len & 0x7f
    if (n === 0 || n > 4) throw new Error(t('Độ dài DER không hợp lệ.'))
    len = 0
    for (let i = 0; i < n; i++) len = len * 256 + der[start + i]
    start += n
  }
  if (start + len > der.length) throw new Error(t('Dữ liệu DER bị cắt cụt.'))
  return { tag, pos, start, end: start + len }
}

/** Các phần tử con trực tiếp của một SEQUENCE / SET / thẻ ngữ cảnh. */
export function children(der: Uint8Array, parent: Tlv): Tlv[] {
  const out: Tlv[] = []
  for (let p = parent.start; p < parent.end; ) {
    const c = readTlv(der, p)
    out.push(c)
    p = c.end
  }
  return out
}

const content = (der: Uint8Array, x: Tlv) => der.subarray(x.start, x.end)

function encLen(n: number): Uint8Array {
  if (n < 0x80) return Uint8Array.of(n)
  const bytes: number[] = []
  for (let v = n; v > 0; v = Math.floor(v / 256)) bytes.unshift(v & 0xff)
  return Uint8Array.of(0x80 | bytes.length, ...bytes)
}

export const tlv = (tag: number, ...parts: Uint8Array[]): Bytes => {
  const body = concat(...parts)
  return concat(Uint8Array.of(tag), encLen(body.length), body)
}

export const OID = {
  rsa: '2a864886f70d010101',
  rsaPss: '2a864886f70d01010a',
  ec: '2a8648ce3d0201',
  p256: '2a8648ce3d030107',
  p384: '2b81040022',
  p521: '2b81040023',
  ed25519: '2b6570',
} as const

const oid = (hex: string) => tlv(0x06, fromHex(hex))
const NULL = Uint8Array.of(0x05, 0x00)

export type KeyKind =
  | { type: 'RSA' }
  | { type: 'EC'; curve: 'P-256' | 'P-384' | 'P-521' }
  | { type: 'Ed25519' }

const CURVES: Record<string, 'P-256' | 'P-384' | 'P-521'> = { [OID.p256]: 'P-256', [OID.p384]: 'P-384', [OID.p521]: 'P-521' }

/** Đọc AlgorithmIdentifier → loại khoá. */
function kindOf(der: Uint8Array, algId: Tlv): KeyKind {
  const [alg, param] = children(der, algId)
  const a = toHex(content(der, alg))
  if (a === OID.rsa || a === OID.rsaPss) return { type: 'RSA' }
  if (a === OID.ed25519) return { type: 'Ed25519' }
  if (a === OID.ec && param) {
    const curve = CURVES[toHex(content(der, param))]
    if (curve) return { type: 'EC', curve }
    throw new Error(t('Đường cong elliptic này không được hỗ trợ (chỉ P-256, P-384, P-521).'))
  }
  throw new Error(t('Loại khoá không được hỗ trợ (chỉ RSA, EC, Ed25519).'))
}

export interface ParsedKey {
  kind: KeyKind
  /** 'pkcs8' = khoá riêng, 'spki' = khoá công khai — đúng định dạng Web Crypto cần */
  format: 'pkcs8' | 'spki'
  der: Bytes
}

/** PKCS#1 RSAPrivateKey → PKCS#8 */
const wrapRsaPrivate = (pkcs1: Uint8Array) =>
  tlv(0x30, Uint8Array.of(0x02, 0x01, 0x00), tlv(0x30, oid(OID.rsa), NULL), tlv(0x04, pkcs1))

/** PKCS#1 RSAPublicKey → SPKI */
const wrapRsaPublic = (pkcs1: Uint8Array) => tlv(0x30, tlv(0x30, oid(OID.rsa), NULL), tlv(0x03, Uint8Array.of(0), pkcs1))

/** SEC1 ECPrivateKey (có tham số đường cong trong [0]) → PKCS#8 */
function wrapEcPrivate(sec1: Uint8Array): Bytes {
  const root = readTlv(sec1, 0)
  const params = children(sec1, root).find((c) => c.tag === 0xa0)
  if (!params) throw new Error(t('Khoá EC thiếu thông tin đường cong — hãy xuất lại ở dạng PKCS#8 (BEGIN PRIVATE KEY).'))
  const curveOid = readTlv(sec1, params.start)
  return tlv(
    0x30,
    Uint8Array.of(0x02, 0x01, 0x00),
    tlv(0x30, oid(OID.ec), sec1.subarray(curveOid.pos, curveOid.end)),
    tlv(0x04, sec1),
  )
}

/** Lấy SubjectPublicKeyInfo từ chứng chỉ X.509. */
function spkiFromCert(cert: Uint8Array): Bytes {
  const root = readTlv(cert, 0)
  const tbs = children(cert, root)[0]
  const fields = children(cert, tbs)
  // [0] version (tuỳ chọn), serial, signature, issuer, validity, subject, subjectPublicKeyInfo
  const i = fields[0].tag === 0xa0 ? 6 : 5
  const spki = fields[i]
  if (!spki) throw new Error(t('Không đọc được khoá công khai trong chứng chỉ.'))
  return cert.slice(spki.pos, spki.end)
}

/** Đọc PKCS#8 / SPKI DER và xác định loại khoá. */
export function inspect(der: Bytes, format: 'pkcs8' | 'spki'): ParsedKey {
  const root = readTlv(der, 0)
  const items = children(der, root)
  const algId = format === 'pkcs8' ? items[1] : items[0]
  if (!algId || algId.tag !== 0x30) throw new Error(t('Cấu trúc khoá không hợp lệ.'))
  return { kind: kindOf(der, algId), format, der }
}

/** Phần thân PEM đầu tiên trong văn bản (bỏ qua dòng Proc-Type…). */
export function readPem(text: string): { label: string; der: Bytes } | null {
  const m = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(text)
  if (!m) return null
  if (/Proc-Type:\s*4,ENCRYPTED/i.test(m[2]) || m[1] === 'ENCRYPTED PRIVATE KEY') {
    throw new Error(t('Khoá đang được mã hoá bằng mật khẩu — hãy giải mã trước (vd: openssl pkcs8 -topk8 -nocrypt).'))
  }
  const body = m[2].replace(/^[\w-]+:.*$/gm, '')
  return { label: m[1], der: fromBase64(body) }
}

/** Nhận khoá PEM ở mọi dạng hay gặp và trả về PKCS#8 hoặc SPKI kèm loại khoá. */
export function parsePemKey(text: string): ParsedKey {
  const pem = readPem(text)
  if (!pem) throw new Error(t('Không tìm thấy khối PEM (-----BEGIN … -----).'))
  switch (pem.label) {
    case 'PRIVATE KEY':
      return inspect(pem.der, 'pkcs8')
    case 'PUBLIC KEY':
      return inspect(pem.der, 'spki')
    case 'RSA PRIVATE KEY':
      return inspect(wrapRsaPrivate(pem.der), 'pkcs8')
    case 'RSA PUBLIC KEY':
      return inspect(wrapRsaPublic(pem.der), 'spki')
    case 'EC PRIVATE KEY':
      return inspect(wrapEcPrivate(pem.der), 'pkcs8')
    case 'CERTIFICATE':
      return inspect(spkiFromCert(pem.der), 'spki')
    case 'OPENSSH PRIVATE KEY':
      throw new Error(t('Khoá định dạng OpenSSH chưa được hỗ trợ ở đây — hãy dùng PEM PKCS#8 (ssh-keygen -p -m PKCS8 -f khoá).'))
    default:
      throw new Error(t('Loại PEM “{label}” không được hỗ trợ.', { label: pem.label }))
  }
}

/** PKCS#8 RSA → PKCS#1 (BEGIN RSA PRIVATE KEY) */
export function pkcs8ToPkcs1(pkcs8: Uint8Array): Bytes {
  const items = children(pkcs8, readTlv(pkcs8, 0))
  return pkcs8.slice(items[2].start, items[2].end)
}

/** SPKI RSA → PKCS#1 (BEGIN RSA PUBLIC KEY) */
export function spkiToPkcs1(spki: Uint8Array): Bytes {
  const items = children(spki, readTlv(spki, 0))
  return spki.slice(items[1].start + 1, items[1].end) // bỏ byte "số bit thừa"
}
