import { useEffect, useState, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Link from '@mui/material/Link'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CasinoIcon from '@mui/icons-material/Casino'
import KeyIcon from '@mui/icons-material/Key'
import CodeField from '../../components/CodeField.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { toBase64Url, type KeyEncoding } from './bytes.ts'
import { importKey, isHmac, JWT_ALGS, sampleKeyPair, signJwt, splitJwt, verifyJwt, type JwtAlg, type SplitToken } from './jwt.ts'

const GROUPS: { label: string; algs: JwtAlg[] }[] = [
  { label: t('HMAC — khoá bí mật dùng chung'), algs: ['HS256', 'HS384', 'HS512'] },
  { label: 'RSA PKCS#1 v1.5', algs: ['RS256', 'RS384', 'RS512'] },
  { label: 'RSA-PSS', algs: ['PS256', 'PS384', 'PS512'] },
  { label: 'ECDSA', algs: ['ES256', 'ES384', 'ES512'] },
  { label: 'EdDSA', algs: ['EdDSA'] },
]

const KEY_HINT: Record<string, string> = {
  RS: t('Khoá RSA'),
  PS: t('Khoá RSA'),
  ES256: t('Khoá EC P-256'),
  ES384: t('Khoá EC P-384'),
  ES512: t('Khoá EC P-521'),
  EdDSA: t('Khoá Ed25519'),
}
const keyHint = (alg: JwtAlg) => KEY_HINT[alg] ?? KEY_HINT[alg.slice(0, 2)] ?? ''

const nowSec = () => Math.floor(Date.now() / 1000)

function samplePayload() {
  const now = nowSec()
  return JSON.stringify({ sub: '1234567890', name: 'Nguyễn Văn A', role: 'admin', iat: now, exp: now + 3600 }, null, 2)
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

function EncodingToggle({ value, onChange }: { value: KeyEncoding; onChange: (v: KeyEncoding) => void }) {
  return (
    <ToggleButtonGroup exclusive size="small" value={value} onChange={(_, v: KeyEncoding | null) => v && onChange(v)}>
      <ToggleButton value="text">{t('Văn bản')}</ToggleButton>
      <ToggleButton value="hex">Hex</ToggleButton>
      <ToggleButton value="base64">Base64</ToggleButton>
    </ToggleButtonGroup>
  )
}

/** Ô nhập khoá: HMAC → một dòng + cách mã hoá; bất đối xứng → ô PEM/JWK nhiều dòng. */
function KeyInput(props: {
  alg: JwtAlg
  value: string
  onChange: (v: string) => void
  encoding: KeyEncoding
  onEncoding: (v: KeyEncoding) => void
  label: string
  placeholder: string
  actions?: ReactNode
}) {
  const { alg, value, onChange, encoding, onEncoding, label, placeholder, actions } = props
  if (isHmac(alg)) {
    return (
      <Box>
        <FieldHeader label={label}>
          <EncodingToggle value={encoding} onChange={onEncoding} />
          {actions}
        </FieldHeader>
        <TextField
          fullWidth
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', 'aria-label': label, style: { fontFamily: MONO } } }}
        />
      </Box>
    )
  }
  return <CodeField label={label} value={value} onChange={onChange} placeholder={placeholder} minRows={5} maxRows={12} noWrap actions={actions} />
}

function TimeChip({ payload }: { payload: Record<string, unknown> | null }) {
  const exp = typeof payload?.exp === 'number' ? payload.exp : null
  const nbf = typeof payload?.nbf === 'number' ? payload.nbf : null
  const now = nowSec()
  if (nbf !== null && now < nbf) return <Chip color="warning" label={t('Chưa có hiệu lực (nbf)')} />
  if (exp === null) return <Chip label={t('Không có hạn (thiếu exp)')} />
  return now >= exp ? <Chip color="error" label={t('Đã hết hạn (exp)')} /> : <Chip color="success" label={t('Còn hạn')} />
}

export default function JwtSignPage() {
  const [alg, setAlg] = useState<JwtAlg>('HS256')
  const [header, setHeader] = useState('{\n  "alg": "HS256",\n  "typ": "JWT"\n}')
  const [payload, setPayload] = useState(samplePayload)
  const [signKey, setSignKey] = useState('')
  const [signEnc, setSignEnc] = useState<KeyEncoding>('text')
  /** Kết quả ký gắn với đúng bộ dữ liệu đã ký — đổi dữ liệu thì kết quả cũ tự bị bỏ qua */
  const [signed, setSigned] = useState<{ input: string; token: string; error: string } | null>(null)
  const [actionError, setActionError] = useState('')
  const [making, setMaking] = useState(false)

  const [vToken, setVToken] = useState('')
  const [vKey, setVKey] = useState('')
  const [vEnc, setVEnc] = useState<KeyEncoding>('text')
  const [checked, setChecked] = useState<{ input: string; verdict: { ok: boolean; tok: SplitToken } | null; error: string } | null>(null)

  // Đổi thuật toán → cập nhật "alg" trong header (nếu header đang là JSON hợp lệ)
  const changeAlg = (next: JwtAlg) => {
    if (isHmac(next) !== isHmac(alg) || keyHint(next) !== keyHint(alg)) {
      setSignKey('')
      setVKey('')
    }
    setAlg(next)
    try {
      const h = JSON.parse(header) as Record<string, unknown>
      setHeader(JSON.stringify({ ...h, alg: next }, null, 2))
    } catch {
      // header đang sai cú pháp — để người dùng tự sửa
    }
  }

  // Ký lại mỗi khi dữ liệu đổi
  const signInput = JSON.stringify([alg, header, payload, signKey, signEnc])
  useEffect(() => {
    let alive = true
    if (!signKey.trim()) return
    void (async () => {
      let token = ''
      let error = ''
      try {
        token = await signJwt(alg, header, payload, await importKey(alg, signKey, 'sign', signEnc))
      } catch (e) {
        error = errText(e)
      }
      if (alive) setSigned({ input: signInput, token, error })
    })()
    return () => {
      alive = false
    }
  }, [alg, header, payload, signKey, signEnc, signInput])
  const current = signKey.trim() && signed?.input === signInput ? signed : null
  const token = current?.token ?? ''
  const signError = actionError || (current?.error ?? '')

  // Xác minh mỗi khi token / khoá đổi
  const verifyInput = JSON.stringify([vToken, vKey, vEnc])
  useEffect(() => {
    let alive = true
    if (!vToken.trim()) return
    void (async () => {
      let verdict: { ok: boolean; tok: SplitToken } | null = null
      let error = ''
      try {
        const tok = splitJwt(vToken)
        if (tok.alg.toLowerCase() === 'none') throw new Error(t('Token dùng alg “none” — không có chữ ký, tuyệt đối không được chấp nhận.'))
        if (!(JWT_ALGS as readonly string[]).includes(tok.alg)) throw new Error(t('Thuật toán “{alg}” trong header không được hỗ trợ.', { alg: tok.alg }))
        if (vKey.trim()) verdict = { ok: await verifyJwt(tok, await importKey(tok.alg as JwtAlg, vKey, 'verify', vEnc)), tok }
      } catch (e) {
        error = errText(e)
      }
      if (alive) setChecked({ input: verifyInput, verdict, error })
    })()
    return () => {
      alive = false
    }
  }, [vToken, vKey, vEnc, verifyInput])
  const vResult = vToken.trim() && checked?.input === verifyInput ? checked : null
  const verdict = vResult?.verdict ?? null
  const vError = vResult?.error ?? ''

  const patchPayload = (patch: Record<string, number>) => {
    try {
      const p = JSON.parse(payload) as Record<string, unknown>
      setPayload(JSON.stringify({ ...p, ...patch }, null, 2))
      setActionError('')
    } catch {
      setActionError(t('Payload đang không phải JSON hợp lệ — sửa lại trước khi thêm mốc thời gian.'))
    }
  }

  const makeKeys = async () => {
    setMaking(true)
    setActionError('')
    try {
      if (isHmac(alg)) {
        const secret = toBase64Url(crypto.getRandomValues(new Uint8Array(Number(alg.slice(2)) / 8)))
        setSignKey(secret)
        setSignEnc('text')
        setVKey(secret)
        setVEnc('text')
      } else {
        const { privatePem, publicPem } = await sampleKeyPair(alg)
        setSignKey(privatePem)
        setVKey(publicPem)
      }
    } catch (e) {
      setActionError(errText(e))
    } finally {
      setMaking(false)
    }
  }

  const vAlg = (() => {
    try {
      const a = splitJwt(vToken).alg
      return (JWT_ALGS as readonly string[]).includes(a) ? (a as JwtAlg) : alg
    } catch {
      return alg
    }
  })()

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo & ký JWT')}
        description={t('Soạn header và payload, ký JSON Web Token bằng HS256/384/512, RS256, PS256, ES256, EdDSA — và xác minh chữ ký của một token có sẵn.')}
        note={t('Ký và xác minh ngay trong trình duyệt — khoá và token không được gửi đi đâu cả.')}
      />

      <Section
        title={t('Tạo token')}
        action={
          <TextField select size="small" label={t('Thuật toán')} value={alg} onChange={(e) => changeAlg(e.target.value as JwtAlg)} sx={{ minWidth: 150 }}>
            {GROUPS.flatMap((g) => [
              <ListSubheader key={g.label}>{g.label}</ListSubheader>,
              ...g.algs.map((a) => (
                <MenuItem key={a} value={a}>
                  {a}
                </MenuItem>
              )),
            ])}
          </TextField>
        }
      >
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2fr) minmax(0, 3fr)' } }}>
            <CodeField label="Header" value={header} onChange={setHeader} minRows={6} maxRows={14} />
            <CodeField
              label="Payload"
              value={payload}
              onChange={(v) => {
                setPayload(v)
                setActionError('')
              }}
              minRows={6}
              maxRows={14}
              actions={
                <Button size="small" onClick={() => setPayload(samplePayload())}>
                  {t('Mẫu')}
                </Button>
              }
            />
          </Box>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
              {t('Mốc thời gian:')}
            </Typography>
            <Button size="small" variant="outlined" onClick={() => patchPayload({ iat: nowSec() })}>
              {t('iat = bây giờ')}
            </Button>
            <Button size="small" variant="outlined" onClick={() => patchPayload({ nbf: nowSec() })}>
              {t('nbf = bây giờ')}
            </Button>
            {[
              { label: t('exp +15 phút'), s: 900 },
              { label: t('exp +1 giờ'), s: 3600 },
              { label: t('exp +1 ngày'), s: 86400 },
              { label: t('exp +7 ngày'), s: 604800 },
              { label: t('exp +30 ngày'), s: 2592000 },
            ].map((x) => (
              <Button key={x.s} size="small" variant="outlined" onClick={() => patchPayload({ exp: nowSec() + x.s })}>
                {x.label}
              </Button>
            ))}
          </Stack>
          <KeyInput
            alg={alg}
            value={signKey}
            onChange={setSignKey}
            encoding={signEnc}
            onEncoding={setSignEnc}
            label={isHmac(alg) ? t('Khoá bí mật') : t('{kind} riêng — PEM (PKCS#8, PKCS#1, SEC1) hoặc JWK', { kind: keyHint(alg) })}
            placeholder={isHmac(alg) ? t('Nhập khoá bí mật…') : '-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----'}
            actions={
              <Button
                size="small"
                startIcon={making ? <CircularProgress size={14} /> : isHmac(alg) ? <CasinoIcon fontSize="small" /> : <KeyIcon fontSize="small" />}
                disabled={making}
                onClick={makeKeys}
              >
                {isHmac(alg) ? t('Khoá ngẫu nhiên') : t('Tạo cặp khoá mẫu')}
              </Button>
            }
          />
          {signError && <Alert severity="error">{signError}</Alert>}
          <CodeField
            label={t('Token (JWT)')}
            value={token}
            minRows={3}
            maxRows={8}
            placeholder={t('Nhập khoá để tạo token…')}
            actions={
              <Button size="small" disabled={!token} onClick={() => setVToken(token)}>
                {t('Đem đi xác minh')}
              </Button>
            }
          />
          {isHmac(alg) && (
            <Typography variant="caption" color="text.secondary">
              {t('Khoá HMAC nên dài ít nhất bằng độ dài hàm băm (32 byte cho HS256) và sinh ngẫu nhiên — đừng dùng mật khẩu dễ đoán.')}
            </Typography>
          )}
        </Stack>
      </Section>

      <Section title={t('Xác minh chữ ký')}>
        <Stack spacing={2}>
          <CodeField label={t('Token cần xác minh')} value={vToken} onChange={setVToken} minRows={3} maxRows={8} placeholder="eyJhbGciOi…" />
          <KeyInput
            alg={vAlg}
            value={vKey}
            onChange={setVKey}
            encoding={vEnc}
            onEncoding={setVEnc}
            label={isHmac(vAlg) ? t('Khoá bí mật') : t('{kind} công khai — PEM (SPKI, PKCS#1, chứng chỉ) hoặc JWK', { kind: keyHint(vAlg) })}
            placeholder={isHmac(vAlg) ? t('Nhập khoá bí mật…') : '-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----'}
          />
          {vError && <Alert severity="error">{vError}</Alert>}
          {verdict && (
            <Stack spacing={1.5}>
              {verdict.ok ? (
                <Alert severity="success">{t('Chữ ký hợp lệ — token được ký bằng khoá này ({alg}).', { alg: verdict.tok.alg })}</Alert>
              ) : (
                <Alert severity="error">{t('Chữ ký KHÔNG hợp lệ — sai khoá, hoặc token đã bị sửa.')}</Alert>
              )}
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Chip variant="outlined" label={t('Thuật toán: {alg}', { alg: verdict.tok.alg })} />
                <TimeChip payload={verdict.tok.payload} />
              </Stack>
              {verdict.tok.payload && <CodeField label="Payload" value={JSON.stringify(verdict.tok.payload, null, 2)} minRows={3} maxRows={12} />}
            </Stack>
          )}
          <Typography variant="body2" color="text.secondary">
            {tRich('Chỉ cần xem nội dung token mà không cần khoá? Dùng <a>JWT Decoder</a>.', {
              a: (c) => (
                <Link component={RouterLink} to="/encode/jwt">
                  {c}
                </Link>
              ),
            })}
          </Typography>
        </Stack>
      </Section>
    </Stack>
  )
}
