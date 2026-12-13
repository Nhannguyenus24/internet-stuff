import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CasinoIcon from '@mui/icons-material/Casino'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { digest, HASH_ALGOS, type HashAlgo } from '../encode/hash.ts'
import { decodeInput, equalBytes, fromBase64, fromHex, toBase64, toBase64Url, toHex, type KeyEncoding } from './bytes.ts'
import { t } from '../../i18n/index.ts'

type Output = 'hex' | 'HEX' | 'base64' | 'base64url'

const SAMPLE = { message: 'The quick brown fox jumps over the lazy dog', key: 'key' }

function EncodingToggle({ value, onChange }: { value: KeyEncoding; onChange: (v: KeyEncoding) => void }) {
  return (
    <ToggleButtonGroup exclusive size="small" value={value} onChange={(_, v: KeyEncoding | null) => v && onChange(v)}>
      <ToggleButton value="text">{t('Văn bản')}</ToggleButton>
      <ToggleButton value="hex">Hex</ToggleButton>
      <ToggleButton value="base64">Base64</ToggleButton>
    </ToggleButtonGroup>
  )
}

/** Đọc mã HMAC người dùng dán vào: thử hex trước (nếu toàn chữ số hex), rồi Base64 / Base64URL. */
function parseMac(input: string): Uint8Array[] {
  const s = input
    .trim()
    .replace(/\s+/g, '')
    .replace(/^(?:hmac-?)?(?:sha-?\d+|md5)=/i, '')
  if (!s) return []
  const out: Uint8Array[] = []
  if (/^(0x)?[0-9a-f]+$/i.test(s) && s.replace(/^0x/i, '').length % 2 === 0) out.push(fromHex(s))
  try {
    out.push(fromBase64(s))
  } catch {
    // không phải Base64
  }
  return out
}

export default function HmacPage() {
  const [message, setMessage] = useState('')
  const [msgEnc, setMsgEnc] = useState<KeyEncoding>('text')
  const [key, setKey] = useState('')
  const [keyEnc, setKeyEnc] = useState<KeyEncoding>('text')
  const [output, setOutput] = useState<Output>('hex')
  const [verify, setVerify] = useState('')
  const [macs, setMacs] = useState<Partial<Record<HashAlgo, Uint8Array>>>({})

  let error = ''
  let msgBytes: Uint8Array | null = null
  let keyBytes: Uint8Array | null = null
  try {
    msgBytes = decodeInput(message, msgEnc)
  } catch (e) {
    error = t('Thông điệp: {message}', { message: e instanceof Error ? e.message : String(e) })
  }
  try {
    keyBytes = decodeInput(key, keyEnc)
  } catch (e) {
    error ||= t('Khoá: {message}', { message: e instanceof Error ? e.message : String(e) })
  }

  const msgHex = msgBytes ? toHex(msgBytes) : null
  const keyHex = keyBytes ? toHex(keyBytes) : null
  useEffect(() => {
    let alive = true
    if (msgHex === null || keyHex === null) return
    const m = fromHex(msgHex)
    const k = fromHex(keyHex)
    void Promise.all(HASH_ALGOS.map(async (a) => [a, await digest(a, m, k)] as const)).then((list) => {
      if (alive) setMacs(Object.fromEntries(list))
    })
    return () => {
      alive = false
    }
  }, [msgHex, keyHex])

  const valid = msgBytes !== null && keyBytes !== null
  const format = (b: Uint8Array) =>
    output === 'base64' ? toBase64(b) : output === 'base64url' ? toBase64Url(b) : output === 'HEX' ? toHex(b).toUpperCase() : toHex(b)

  let candidates: Uint8Array[] = []
  try {
    candidates = parseMac(verify)
  } catch {
    candidates = []
  }
  const isHit = (b: Uint8Array | undefined) => Boolean(b) && candidates.some((c) => equalBytes(c, b!))
  const matched = valid ? HASH_ALGOS.find((a) => isHit(macs[a])) : undefined

  const randomKey = () => {
    setKey(toHex(crypto.getRandomValues(new Uint8Array(32))))
    setKeyEnc('hex')
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo HMAC')}
        description={t('Tính mã xác thực thông điệp HMAC-SHA256, SHA-1, SHA-384, SHA-512 và MD5 với khoá dạng văn bản, hex hoặc Base64 — và kiểm tra một chữ ký HMAC có sẵn.')}
      />
      <Section title={t('Dữ liệu')}>
        <Stack spacing={2}>
          <CodeField
            label={t('Thông điệp')}
            value={message}
            onChange={setMessage}
            placeholder={t('Nhập nội dung cần ký, vd body của webhook…')}
            minRows={5}
            error={Boolean(message) && msgBytes === null}
            actions={
              <>
                <EncodingToggle value={msgEnc} onChange={setMsgEnc} />
                <Button
                  size="small"
                  onClick={() => {
                    setMessage(SAMPLE.message)
                    setMsgEnc('text')
                    setKey(SAMPLE.key)
                    setKeyEnc('text')
                  }}
                >
                  {t('Mẫu')}
                </Button>
              </>
            }
          />
          <Box>
            <FieldHeader label={t('Khoá bí mật')}>
              <EncodingToggle value={keyEnc} onChange={setKeyEnc} />
              <Button size="small" startIcon={<CasinoIcon fontSize="small" />} onClick={randomKey}>
                {t('Khoá ngẫu nhiên')}
              </Button>
            </FieldHeader>
            <TextField
              fullWidth
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={keyEnc === 'hex' ? '0123456789abcdef…' : keyEnc === 'base64' ? 'c2VjcmV0…' : t('Nhập khoá bí mật…')}
              error={Boolean(key) && keyBytes === null}
              helperText={keyBytes ? t('{n} byte', { n: keyBytes.length }) : ' '}
              slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', 'aria-label': t('Khoá bí mật'), style: { fontFamily: MONO } } }}
            />
          </Box>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </Section>

      <Section
        title={t('Kết quả HMAC')}
        action={
          <ToggleButtonGroup exclusive size="small" value={output} onChange={(_, v: Output | null) => v && setOutput(v)}>
            <ToggleButton value="hex">hex</ToggleButton>
            <ToggleButton value="HEX">HEX</ToggleButton>
            <ToggleButton value="base64">Base64</ToggleButton>
            <ToggleButton value="base64url">Base64URL</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          <Box>
            {HASH_ALGOS.map((a) => {
              const b = macs[a]
              const value = valid && b ? format(b) : ''
              const hit = value !== '' && isHit(b)
              return (
                <Stack
                  key={a}
                  direction="row"
                  spacing={1}
                  sx={{
                    alignItems: 'center',
                    py: 0.75,
                    px: 1,
                    borderRadius: 1,
                    borderBottom: 1,
                    borderColor: 'divider',
                    bgcolor: hit ? 'success.main' : undefined,
                    color: hit ? 'success.contrastText' : undefined,
                  }}
                >
                  <Typography variant="body2" sx={{ width: { xs: '6rem', sm: '7.5rem' }, flexShrink: 0, fontWeight: 600 }}>
                    HMAC-{a}
                  </Typography>
                  <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere', fontFamily: MONO, fontSize: '0.9375rem' }}>
                    {value || '—'}
                  </Typography>
                  {hit && <CheckCircleIcon fontSize="small" />}
                  <CopyButton text={value} />
                </Stack>
              )
            })}
          </Box>
          <TextField
            label={t('Kiểm tra chữ ký HMAC')}
            value={verify}
            onChange={(e) => setVerify(e.target.value)}
            placeholder={t('Dán chữ ký nhận được (hex, Base64 hoặc Base64URL), vd từ header X-Hub-Signature-256…')}
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
            helperText={t('Dán nguyên dạng “sha256=…” như GitHub webhook cũng được — tiền tố tên thuật toán sẽ được bỏ qua.')}
          />
          {verify.trim() !== '' &&
            valid &&
            (matched ? (
              <Alert severity="success">{t('Chữ ký hợp lệ — khớp với HMAC-{algo}.', { algo: matched })}</Alert>
            ) : (
              <Alert severity="error">{t('Chữ ký KHÔNG khớp với thuật toán nào. Kiểm tra lại khoá, thông điệp (kể cả khoảng trắng, xuống dòng) và cách mã hoá.')}</Alert>
            ))}
          <Typography variant="caption" color="text.secondary">
            {t('HMAC-MD5 và HMAC-SHA1 vẫn an toàn để xác thực thông điệp nhưng nên dùng HMAC-SHA256 trở lên cho hệ thống mới. Khoá nên dài ít nhất bằng độ dài đầu ra của hàm băm (32 byte với SHA-256).')}
          </Typography>
        </Stack>
      </Section>
    </Stack>
  )
}
