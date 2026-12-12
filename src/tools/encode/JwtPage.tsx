import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { base64ToBytes, encodeBase64Text, utf8Decode } from './codec.ts'
import { locale, t, tRich } from '../../i18n/index.ts'

interface Decoded {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  signature: string
}

function decodePart(part: string, what: string): Record<string, unknown> {
  let text: string
  try {
    text = utf8Decode(base64ToBytes(part), what)
  } catch (e) {
    throw new Error(
      t('{what} không phải Base64URL hợp lệ. {detail}', { what, detail: e instanceof Error ? e.message : '' }).trim(),
      { cause: e },
    )
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (e) {
    throw new Error(t('{what} không phải JSON hợp lệ.', { what }), { cause: e })
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(t('{what} phải là một đối tượng JSON.', { what }))
  }
  return value as Record<string, unknown>
}

function decodeJwt(raw: string): Decoded {
  const token = raw.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '')
  const parts = token.split('.')
  if (parts.length === 5) {
    throw new Error(t('Đây là JWE (token được mã hoá, 5 phần) — không thể đọc nội dung nếu không có khoá.'))
  }
  if (parts.length !== 3) {
    throw new Error(
      t('JWT phải có 3 phần ngăn bởi dấu chấm (header.payload.signature) — chuỗi này có {count} phần.', { count: parts.length }),
    )
  }
  if (!parts[0] || !parts[1]) throw new Error(t('Phần header hoặc payload đang trống.'))
  return {
    header: decodePart(parts[0], 'Header'),
    payload: decodePart(parts[1], 'Payload'),
    signature: parts[2],
  }
}

function sampleToken(): string {
  const now = Math.floor(Date.now() / 1000)
  const part = (o: object) => encodeBase64Text(JSON.stringify(o), true)
  return [
    part({ alg: 'HS256', typ: 'JWT' }),
    part({ sub: '1234567890', name: 'Nguyễn Văn A', role: 'admin', iat: now - 600, nbf: now - 600, exp: now + 3600 }),
    'c2lnbmF0dXJlLW1hdS1raG9uZy1ob3AtbGU',
  ].join('.')
}

const TIME_CLAIMS = [
  { key: 'iat', label: t('Phát hành lúc (iat)') },
  { key: 'nbf', label: t('Có hiệu lực từ (nbf)') },
  { key: 'exp', label: t('Hết hạn lúc (exp)') },
] as const

function duration(seconds: number): string {
  const s = Math.abs(Math.round(seconds))
  // Intl tự viết tên đơn vị (giây/phút/giờ/ngày/năm) theo ngôn ngữ đang dùng
  const unit = (value: number, name: 'second' | 'minute' | 'hour' | 'day' | 'year') =>
    new Intl.NumberFormat(locale(), { style: 'unit', unit: name, unitDisplay: 'long' }).format(value)
  if (s < 60) return unit(s, 'second')
  if (s < 3600) return unit(Math.round(s / 60), 'minute')
  if (s < 86400 * 2) return unit(Math.round(s / 3600), 'hour')
  if (s < 86400 * 730) return unit(Math.round(s / 86400), 'day')
  return unit(Math.round(s / 86400 / 365), 'year')
}

function formatTime(seconds: number): string {
  const d = new Date(seconds * 1000)
  if (Number.isNaN(d.getTime())) return t('không hợp lệ')
  return d.toLocaleString(locale(), { dateStyle: 'full', timeStyle: 'long' })
}

function Status({ payload, now }: { payload: Record<string, unknown>; now: number }) {
  const exp = typeof payload.exp === 'number' ? payload.exp : null
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : null
  if (nbf !== null && now < nbf) {
    return <Chip color="warning" label={t('Chưa có hiệu lực — còn {duration} nữa', { duration: duration(nbf - now) })} />
  }
  if (exp === null) return <Chip label={t('Không có hạn (thiếu exp)')} />
  return now >= exp ? (
    <Chip color="error" label={t('Đã hết hạn {duration} trước', { duration: duration(now - exp) })} />
  ) : (
    <Chip color="success" label={t('Còn hạn — hết hạn sau {duration}', { duration: duration(exp - now) })} />
  )
}

export default function JwtPage() {
  const [token, setToken] = useState('')
  // Mốc "bây giờ" lấy lại mỗi lần token đổi (không gọi Date.now() trong lúc render)
  const [now, setNow] = useState(() => Date.now() / 1000)

  const change = (value: string) => {
    setToken(value)
    setNow(Date.now() / 1000)
  }

  let decoded: Decoded | null = null
  let error = ''
  if (token.trim()) {
    try {
      decoded = decodeJwt(token)
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }
  const times = decoded
    ? TIME_CLAIMS.filter((c) => typeof decoded.payload[c.key] === 'number')
    : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('JWT Decoder')}
        description={t('Dán một JSON Web Token để xem header, payload và thời hạn của nó.')}
        note={t('Giải mã ngay trên máy bạn — token không được gửi đi đâu cả.')}
      />

      <CodeField
        label="Token (JWT)"
        value={token}
        onChange={change}
        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.…"
        minRows={4}
        maxRows={8}
        error={Boolean(error)}
        actions={
          <Button size="small" onClick={() => change(sampleToken())}>
            {t('Mẫu')}
          </Button>
        }
      />

      {error && <Alert severity="error">{error}</Alert>}

      {decoded && (
        <>
          <Alert severity="warning" variant="outlined">
            {tRich(
              'Chữ ký <b>không được xác minh</b> — công cụ này chỉ đọc nội dung. Ai cũng có thể tạo token với nội dung tuỳ ý, nên đừng tin token chỉ vì nó giải mã được.',
              { b: (c) => <b>{c}</b> },
            )}
          </Alert>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Status payload={decoded.payload} now={now} />
                {typeof decoded.header.alg === 'string' && (
                  <Chip variant="outlined" label={t('Thuật toán: {alg}', { alg: decoded.header.alg })} />
                )}
              </Stack>
              {times.map((c) => (
                <Box key={c.key}>
                  <Typography variant="body2" color="text.secondary">
                    {c.label}
                  </Typography>
                  <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatTime(decoded.payload[c.key] as number)}
                  </Typography>
                </Box>
              ))}
              {times.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {t('Token không có các mốc thời gian iat / nbf / exp.')}
                </Typography>
              )}
            </Stack>
          </Paper>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <CodeField label="Header" value={JSON.stringify(decoded.header, null, 2)} minRows={5} />
            <CodeField label="Payload" value={JSON.stringify(decoded.payload, null, 2)} minRows={5} />
          </Box>
          <CodeField label={t('Chữ ký (Base64URL, chưa xác minh)')} value={decoded.signature} minRows={2} maxRows={6} />
        </>
      )}
    </Stack>
  )
}
