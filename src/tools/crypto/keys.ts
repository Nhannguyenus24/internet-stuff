import { md5 } from '../encode/hash.ts'
import { pkcs8ToPkcs1, spkiToPkcs1 } from './asn1.ts'
import { concat, fromBase64, toBase64, toPem, utf8, type Bytes } from './bytes.ts'

/** Sinh cặp khoá bằng Web Crypto và xuất ra PEM (PKCS#8 / SPKI / PKCS#1), OpenSSH và JWK. */

export type KeyAlgo = 'RSA-2048' | 'RSA-3072' | 'RSA-4096' | 'P-256' | 'P-384' | 'P-521' | 'Ed25519'

export const KEY_ALGOS: KeyAlgo[] = ['RSA-2048', 'RSA-3072', 'RSA-4096', 'P-256', 'P-384', 'P-521', 'Ed25519']

const SSH_CURVE = { 'P-256': 'nistp256', 'P-384': 'nistp384', 'P-521': 'nistp521' } as const

export function webAlgo(algo: KeyAlgo): RsaHashedKeyGenParams | EcKeyGenParams | Algorithm {
  if (algo.startsWith('RSA-')) {
    return {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: Number(algo.slice(4)),
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    }
  }
  if (algo === 'Ed25519') return { name: 'Ed25519' }
  return { name: 'ECDSA', namedCurve: algo }
}

let ed25519Support: Promise<boolean> | undefined
/** Trình duyệt có hỗ trợ Ed25519 trong Web Crypto không (Chrome 113+, Firefox 129+, Safari 17+). */
export function supportsEd25519(): Promise<boolean> {
  ed25519Support ??= crypto.subtle
    .generateKey({ name: 'Ed25519' }, false, ['sign', 'verify'])
    .then(
      () => true,
      () => false,
    )
  return ed25519Support
}

/* ---------- Mã hoá kiểu SSH (RFC 4251) ---------- */

const u32 = (n: number) => Uint8Array.of(n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
const sshString = (b: Uint8Array | string) => {
  const bytes = typeof b === 'string' ? utf8(b) : b
  return concat(u32(bytes.length), bytes)
}
/** mpint: số nguyên dương big-endian, bỏ số 0 thừa, thêm 0x00 nếu bit cao nhất là 1 */
function mpint(b: Uint8Array): Bytes {
  let i = 0
  while (i < b.length - 1 && b[i] === 0) i++
  const v = b.subarray(i)
  return sshString(v[0] & 0x80 ? concat(Uint8Array.of(0), v) : v)
}

const b64u = (s: string | undefined) => fromBase64(s ?? '')

export interface KeyPairOut {
  algo: KeyAlgo
  privatePkcs8: string
  publicSpki: string
  /** Chỉ có với RSA */
  privatePkcs1?: string
  publicPkcs1?: string
  opensshPublic: string
  opensshPrivate: string
  privateJwk: JsonWebKey
  publicJwk: JsonWebKey
  fingerprintSha256: string
  fingerprintMd5: string
}

function sshKeyType(algo: KeyAlgo): string {
  if (algo.startsWith('RSA-')) return 'ssh-rsa'
  if (algo === 'Ed25519') return 'ssh-ed25519'
  return `ecdsa-sha2-${SSH_CURVE[algo as keyof typeof SSH_CURVE]}`
}

/** Khối khoá công khai SSH (phần Base64 trong authorized_keys). */
function sshPublicBlob(algo: KeyAlgo, jwk: JsonWebKey): Bytes {
  const type = sshKeyType(algo)
  if (algo.startsWith('RSA-')) return concat(sshString(type), mpint(b64u(jwk.e)), mpint(b64u(jwk.n)))
  if (algo === 'Ed25519') return concat(sshString(type), sshString(b64u(jwk.x)))
  const point = concat(Uint8Array.of(4), b64u(jwk.x), b64u(jwk.y))
  return concat(sshString(type), sshString(SSH_CURVE[algo as keyof typeof SSH_CURVE]), sshString(point))
}

/** Phần riêng tư trong định dạng "openssh-key-v1" (không mã hoá). */
function sshPrivateFields(algo: KeyAlgo, jwk: JsonWebKey): Bytes {
  const type = sshString(sshKeyType(algo))
  if (algo.startsWith('RSA-')) {
    return concat(type, mpint(b64u(jwk.n)), mpint(b64u(jwk.e)), mpint(b64u(jwk.d)), mpint(b64u(jwk.qi)), mpint(b64u(jwk.p)), mpint(b64u(jwk.q)))
  }
  if (algo === 'Ed25519') {
    const pub = b64u(jwk.x)
    return concat(type, sshString(pub), sshString(concat(b64u(jwk.d), pub)))
  }
  const point = concat(Uint8Array.of(4), b64u(jwk.x), b64u(jwk.y))
  return concat(type, sshString(SSH_CURVE[algo as keyof typeof SSH_CURVE]), sshString(point), mpint(b64u(jwk.d)))
}

/** Khoá riêng định dạng OpenSSH (BEGIN OPENSSH PRIVATE KEY), không đặt mật khẩu — giống ssh-keygen -N "". */
export function opensshPrivateKey(algo: KeyAlgo, privateJwk: JsonWebKey, comment: string): string {
  const pubBlob = sshPublicBlob(algo, privateJwk)
  const check = crypto.getRandomValues(new Uint8Array(4))
  let priv = concat(check, check, sshPrivateFields(algo, privateJwk), sshString(comment))
  const pad = (8 - (priv.length % 8)) % 8
  priv = concat(priv, Uint8Array.from({ length: pad }, (_, i) => i + 1))
  const body = concat(
    utf8('openssh-key-v1\0'),
    sshString('none'),
    sshString('none'),
    sshString(new Uint8Array(0)),
    u32(1),
    sshString(pubBlob),
    sshString(priv),
  )
  return `-----BEGIN OPENSSH PRIVATE KEY-----\n${toBase64(body).replace(/.{1,70}/g, '$&\n')}-----END OPENSSH PRIVATE KEY-----\n`
}

export function opensshPublicKey(algo: KeyAlgo, jwk: JsonWebKey, comment: string): string {
  const line = `${sshKeyType(algo)} ${toBase64(sshPublicBlob(algo, jwk))}`
  return comment.trim() ? `${line} ${comment.trim()}` : line
}

/** Vân tay như `ssh-keygen -l`: SHA256:… (Base64 không đệm) và MD5 kiểu cũ aa:bb:… */
export async function fingerprints(algo: KeyAlgo, jwk: JsonWebKey): Promise<{ sha256: string; md5: string }> {
  const blob = sshPublicBlob(algo, jwk)
  const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', blob))
  const m = Array.from(md5(blob), (b) => b.toString(16).padStart(2, '0')).join(':')
  return { sha256: `SHA256:${toBase64(sha).replace(/=+$/, '')}`, md5: `MD5:${m}` }
}

const publicOnly = (jwk: JsonWebKey): JsonWebKey => {
  const { kty, crv, n, e, x, y } = jwk
  return Object.fromEntries(Object.entries({ kty, crv, n, e, x, y }).filter(([, v]) => v !== undefined)) as JsonWebKey
}

export async function generateKeyPair(algo: KeyAlgo, comment: string): Promise<KeyPairOut> {
  const pair = (await crypto.subtle.generateKey(webAlgo(algo), true, ['sign', 'verify'])) as CryptoKeyPair
  const [pkcs8, spki, jwk] = await Promise.all([
    crypto.subtle.exportKey('pkcs8', pair.privateKey),
    crypto.subtle.exportKey('spki', pair.publicKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ])
  const p8 = new Uint8Array(pkcs8)
  const sp = new Uint8Array(spki)
  const isRsa = algo.startsWith('RSA-')
  // JWK do Web Crypto xuất có thêm alg/key_ops/ext — giữ lại các trường chuẩn của khoá
  const { key_ops: _ops, ext: _ext, ...privateJwk } = jwk
  const fp = await fingerprints(algo, jwk)
  return {
    algo,
    privatePkcs8: toPem(p8, 'PRIVATE KEY'),
    publicSpki: toPem(sp, 'PUBLIC KEY'),
    privatePkcs1: isRsa ? toPem(pkcs8ToPkcs1(p8), 'RSA PRIVATE KEY') : undefined,
    publicPkcs1: isRsa ? toPem(spkiToPkcs1(sp), 'RSA PUBLIC KEY') : undefined,
    opensshPublic: opensshPublicKey(algo, jwk, comment),
    opensshPrivate: opensshPrivateKey(algo, jwk, comment),
    privateJwk,
    publicJwk: { ...publicOnly(jwk), ...(privateJwk.alg ? { alg: privateJwk.alg } : null) },
    fingerprintSha256: fp.sha256,
    fingerprintMd5: fp.md5,
  }
}
