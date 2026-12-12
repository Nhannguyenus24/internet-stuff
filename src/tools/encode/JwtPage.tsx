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
    throw new Error(`${what} không phải Base64URL hợp lệ. ${e instanceof Error ? e.message : ''}`.trim(), { cause: e })
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (e) {
    throw new Error(`${what} không phải JSON hợp lệ.`, { cause: e })
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} phải là một đối tượng JSON.`)
  }
  return value as Record<string, unknown>
}

function decodeJwt(raw: string): Decoded {
  const token = raw.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '')
  const parts = token.split('.')
  if (parts.length === 5) {
    throw new Error('Đây là JWE (token được mã hoá, 5 phần) — không thể đọc nội dung nếu không có khoá.')
  }
  if (parts.length !== 3) {
    throw new Error(`JWT phải có 3 phần ngăn bởi dấu chấm (header.payload.signature) — chuỗi này có ${parts.length} phần.`)
  }
  if (!parts[0] || !parts[1]) throw new Error('Phần header hoặc payload đang trống.')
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
  { key: 'iat', label: 'Phát hành lúc (iat)' },
  { key: 'nbf', label: 'Có hiệu lực từ (nbf)' },
  { key: 'exp', label: 'Hết hạn lúc (exp)' },
] as const

function duration(seconds: number): string {
  const s = Math.abs(Math.round(seconds))
  if (s < 60) return `${s} giây`
  if (s < 3600) return `${Math.round(s / 60)} phút`
  if (s < 86400 * 2) return `${Math.round(s / 3600)} giờ`
  if (s < 86400 * 730) return `${Math.round(s / 86400)} ngày`
  return `${Math.round(s / 86400 / 365)} năm`
}

function formatTime(seconds: number): string {
  const d = new Date(seconds * 1000)
  if (Number.isNaN(d.getTime())) return 'không hợp lệ'
  return d.toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'long' })
}

function Status({ payload, now }: { payload: Record<string, unknown>; now: number }) {
  const exp = typeof payload.exp === 'number' ? payload.exp : null
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : null
  if (nbf !== null && now < nbf) {
    return <Chip color="warning" label={`Chưa có hiệu lực — còn ${duration(nbf - now)} nữa`} />
  }
  if (exp === null) return <Chip label="Không có hạn (thiếu exp)" />
  return now >= exp ? (
    <Chip color="error" label={`Đã hết hạn ${duration(now - exp)} trước`} />
  ) : (
    <Chip color="success" label={`Còn hạn — hết hạn sau ${duration(exp - now)}`} />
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
        title="JWT Decoder"
        description="Dán một JSON Web Token để xem header, payload và thời hạn của nó."
        note="Giải mã ngay trên máy bạn — token không được gửi đi đâu cả."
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
            Mẫu
          </Button>
        }
      />

      {error && <Alert severity="error">{error}</Alert>}

      {decoded && (
        <>
          <Alert severity="warning" variant="outlined">
            Chữ ký <b>không được xác minh</b> — công cụ này chỉ đọc nội dung. Ai cũng có thể tạo token với nội dung
            tuỳ ý, nên đừng tin token chỉ vì nó giải mã được.
          </Alert>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Status payload={decoded.payload} now={now} />
                {typeof decoded.header.alg === 'string' && (
                  <Chip variant="outlined" label={`Thuật toán: ${decoded.header.alg}`} />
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
                  Token không có các mốc thời gian iat / nbf / exp.
                </Typography>
              )}
            </Stack>
          </Paper>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <CodeField label="Header" value={JSON.stringify(decoded.header, null, 2)} minRows={5} />
            <CodeField label="Payload" value={JSON.stringify(decoded.payload, null, 2)} minRows={5} />
          </Box>
          <CodeField label="Chữ ký (Base64URL, chưa xác minh)" value={decoded.signature} minRows={2} maxRows={6} />
        </>
      )}
    </Stack>
  )
}
