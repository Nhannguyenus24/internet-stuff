import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CasinoIcon from '@mui/icons-material/Casino'
import DownloadIcon from '@mui/icons-material/Download'
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { decodeFile } from '../qr/decode.ts'
import { fromBase32 } from './bytes.ts'
import {
  buildOtpauth,
  counterAt,
  DEFAULT_CONFIG,
  hotp,
  normalizeSecret,
  OTP_ALGOS,
  parseOtpauth,
  randomSecret,
  type OtpAlgo,
  type OtpConfig,
} from './totp.ts'

const PERIODS = [15, 30, 60, 90, 120]

/** "123456" → "123 456", "12345678" → "1234 5678" cho dễ đọc */
const group = (code: string) => (code.length % 2 === 0 && code.length > 6 ? code.replace(/^(\d{4})/, '$1 ') : code.replace(/^(\d{3})/, '$1 '))

interface Codes {
  prev: string
  current: string
  next: string
}

export default function TotpPage() {
  const [cfg, setCfg] = useState<OtpConfig>(DEFAULT_CONFIG)
  const [secretInput, setSecretInput] = useState('')
  const [inputError, setInputError] = useState('')
  const [scanning, setScanning] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [codes, setCodes] = useState<Codes | null>(null)
  const [qr, setQr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof OtpConfig>(key: K, value: OtpConfig[K]) => setCfg((c) => ({ ...c, [key]: value }))

  /** Nhận khoá Base32 hoặc cả địa chỉ otpauth:// */
  const applyInput = (value: string) => {
    setSecretInput(value)
    const v = value.trim()
    if (!v) {
      setInputError('')
      set('secret', '')
      return
    }
    try {
      if (/^otpauth(-migration)?:/i.test(v)) {
        const parsed = parseOtpauth(v)
        setCfg(parsed)
        setSecretInput(parsed.secret)
      } else {
        set('secret', normalizeSecret(v))
      }
      setInputError('')
    } catch (e) {
      setInputError(e instanceof Error ? e.message : String(e))
      set('secret', '')
    }
  }

  const scan = async (file: Blob) => {
    setScanning(true)
    setInputError('')
    try {
      const r = await decodeFile(file)
      if (!r) setInputError(t('Không tìm thấy mã QR nào trong ảnh. Hãy thử ảnh rõ hơn hoặc cắt sát vào mã.'))
      else if (!/^otpauth(-migration)?:/i.test(r.text)) setInputError(t('Mã QR này không chứa địa chỉ otpauth:// của ứng dụng 2FA.'))
      else applyInput(r.text)
    } catch (e) {
      setInputError(e instanceof Error ? e.message : String(e))
    } finally {
      setScanning(false)
    }
  }
  const scanRef = useRef(scan)
  useEffect(() => {
    scanRef.current = scan
  })

  // Dán ảnh mã QR (Ctrl/⌘+V) ở bất cứ đâu trên trang
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (!file) return
      e.preventDefault()
      void scanRef.current(file)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  // Đồng hồ đếm ngược
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [])

  const isTotp = cfg.type === 'totp'
  const counter = isTotp ? counterAt(now / 1000, cfg.period) : cfg.counter
  const remaining = cfg.period - ((now / 1000) % cfg.period)

  useEffect(() => {
    let alive = true
    if (!cfg.secret) return
    const key = fromBase32(cfg.secret)
    void Promise.all([counter - 1, counter, counter + 1].map((c) => (c >= 0 ? hotp(key, c, cfg.digits, cfg.algo) : Promise.resolve('')))).then(
      ([prev, current, next]) => {
        if (alive) setCodes({ prev, current, next })
      },
    )
    return () => {
      alive = false
    }
  }, [cfg.secret, cfg.digits, cfg.algo, counter])

  const uri = cfg.secret ? buildOtpauth(cfg) : ''
  useEffect(() => {
    let alive = true
    if (!uri) return
    QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 2, width: 240 }).then(
      (url) => alive && setQr(url),
      () => alive && setQr(''),
    )
    return () => {
      alive = false
    }
  }, [uri])

  const generate = () => {
    const secret = randomSecret()
    setCfg((c) => ({ ...c, secret, issuer: c.issuer || 'Internet Stuff', account: c.account || 'user@example.com' }))
    setSecretInput(secret)
    setInputError('')
  }

  const downloadQr = async () => {
    const blob = await (await fetch(qr)).blob()
    downloadBlob(blob, `${(cfg.issuer || cfg.account || 'totp').replace(/[^\w.-]+/g, '_')}-2fa.png`)
  }

  const current = cfg.secret && codes ? codes.current : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Mã 2FA (TOTP)')}
        description={t('Xem mã xác thực 2 lớp (như Google Authenticator) từ khoá Base32, địa chỉ otpauth:// hoặc ảnh mã QR — và tạo khoá 2FA mới kèm mã QR.')}
        note={t('Khoá bí mật chỉ nằm trong trình duyệt của bạn — không gửi đi đâu cả. Đừng dán khoá 2FA thật lên trang web bạn không tin tưởng.')}
      />

      <Section
        title={t('Khoá bí mật')}
        action={
          <Stack direction="row" spacing={1}>
            <Button
              startIcon={scanning ? <CircularProgress size={16} /> : <QrCodeScannerIcon />}
              disabled={scanning}
              onClick={() => fileRef.current?.click()}
            >
              {t('Quét ảnh QR')}
            </Button>
            <Button startIcon={<AddIcon />} onClick={generate}>
              {t('Tạo khoá mới')}
            </Button>
          </Stack>
        }
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void scan(f)
          }}
        />
        <Stack spacing={2}>
          <TextField
            fullWidth
            label={t('Khoá Base32 hoặc địa chỉ otpauth://')}
            value={secretInput}
            onChange={(e) => applyInput(e.target.value)}
            placeholder="JBSWY3DPEHPK3PXP"
            error={Boolean(inputError)}
            helperText={inputError || t('Có thể dán ảnh mã QR bằng Ctrl/⌘ + V.')}
            slotProps={{
              htmlInput: { spellCheck: false, autoComplete: 'off', style: { fontFamily: MONO } },
              input: {
                endAdornment: (
                  <Button size="small" startIcon={<CasinoIcon fontSize="small" />} onClick={generate} sx={{ flexShrink: 0 }}>
                    {t('Ngẫu nhiên')}
                  </Button>
                ),
              },
            }}
          />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <TextField size="small" label={t('Dịch vụ (issuer)')} value={cfg.issuer} onChange={(e) => set('issuer', e.target.value)} placeholder="GitHub" />
            <TextField
              size="small"
              label={t('Tài khoản')}
              value={cfg.account}
              onChange={(e) => set('account', e.target.value)}
              placeholder="user@example.com"
            />
          </Box>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup exclusive size="small" value={cfg.type} onChange={(_, v: OtpConfig['type'] | null) => v && set('type', v)}>
              <ToggleButton value="totp">{t('TOTP (theo thời gian)')}</ToggleButton>
              <ToggleButton value="hotp">{t('HOTP (bộ đếm)')}</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup exclusive size="small" value={cfg.algo} onChange={(_, v: OtpAlgo | null) => v && set('algo', v)}>
              {OTP_ALGOS.map((a) => (
                <ToggleButton key={a} value={a}>
                  {a}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <ToggleButtonGroup exclusive size="small" value={cfg.digits} onChange={(_, v: number | null) => v && set('digits', v)}>
              <ToggleButton value={6}>{t('6 số')}</ToggleButton>
              <ToggleButton value={8}>{t('8 số')}</ToggleButton>
            </ToggleButtonGroup>
            {isTotp ? (
              <TextField
                select
                size="small"
                label={t('Chu kỳ')}
                value={cfg.period}
                onChange={(e) => set('period', Number(e.target.value))}
                sx={{ minWidth: 110 }}
              >
                {[...new Set([...PERIODS, cfg.period])].sort((a, b) => a - b).map((p) => (
                  <MenuItem key={p} value={p}>
                    {t('{n} giây', { n: p })}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <TextField
                size="small"
                type="number"
                label={t('Bộ đếm')}
                value={cfg.counter}
                onChange={(e) => set('counter', Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                sx={{ width: 130 }}
                slotProps={{ htmlInput: { min: 0 } }}
              />
            )}
          </Stack>
        </Stack>
      </Section>

      {cfg.secret && codes && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
            {(cfg.issuer || cfg.account) && (
              <Typography color="text.secondary">{[cfg.issuer, cfg.account].filter(Boolean).join(' — ')}</Typography>
            )}
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography
                component="output"
                aria-live="polite"
                sx={{ fontFamily: MONO, fontWeight: 700, fontSize: { xs: '2.5rem', sm: '3.5rem' }, letterSpacing: '0.08em', lineHeight: 1.1 }}
              >
                {group(current)}
              </Typography>
              <CopyButton text={current} size="medium" />
            </Stack>
            {isTotp ? (
              <Box sx={{ width: '100%', maxWidth: 360 }}>
                <LinearProgress
                  variant="determinate"
                  value={(remaining / cfg.period) * 100}
                  color={remaining <= 5 ? 'error' : 'primary'}
                  sx={{ height: 8, borderRadius: 4 }}
                />
                <Typography variant="body2" color={remaining <= 5 ? 'error' : 'text.secondary'} sx={{ mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                  {t('Đổi mã sau {n} giây', { n: Math.ceil(remaining) })}
                </Typography>
              </Box>
            ) : (
              <Button variant="outlined" onClick={() => set('counter', cfg.counter + 1)}>
                {t('Mã tiếp theo (bộ đếm + 1)')}
              </Button>
            )}
            <Stack direction="row" spacing={3} sx={{ color: 'text.secondary' }}>
              {codes.prev && (
                <Typography variant="body2">
                  {t('Trước:')} <Box component="span" sx={{ fontFamily: MONO }}>{codes.prev}</Box>
                </Typography>
              )}
              <Typography variant="body2">
                {t('Sau:')} <Box component="span" sx={{ fontFamily: MONO }}>{codes.next}</Box>
              </Typography>
            </Stack>
            {isTotp && (
              <Typography variant="caption" color="text.secondary">
                {t('Mã TOTP dựa vào đồng hồ máy bạn — nếu mã bị từ chối, hãy kiểm tra giờ hệ thống đã đồng bộ chưa.')}
              </Typography>
            )}
          </Stack>
        </Paper>
      )}

      {uri && (
        <Section title={t('Mã QR & địa chỉ otpauth')}>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'auto minmax(0, 1fr)' }, alignItems: 'start' }}>
            {qr && (
              <Stack spacing={1} sx={{ alignItems: 'center' }}>
                <Box component="img" src={qr} alt={t('Mã QR để quét bằng ứng dụng 2FA')} sx={{ width: 240, height: 240, borderRadius: 1, bgcolor: '#fff' }} />
                <Button size="small" startIcon={<DownloadIcon fontSize="small" />} onClick={downloadQr}>
                  {t('Tải PNG')}
                </Button>
              </Stack>
            )}
            <Stack spacing={2}>
              <CodeField label={t('Địa chỉ otpauth://')} value={uri} minRows={3} maxRows={6} />
              <CodeField label={t('Khoá bí mật (Base32)')} value={cfg.secret} minRows={1} maxRows={3} />
              <Typography variant="body2" color="text.secondary">
                {t('Quét mã QR bằng Google Authenticator, Microsoft Authenticator, Authy, 1Password, Bitwarden… hoặc nhập khoá thủ công. Phần lớn ứng dụng chỉ hỗ trợ đủ SHA1, 6 số, 30 giây — đổi các tuỳ chọn khác có thể làm mã không khớp.')}
              </Typography>
            </Stack>
          </Box>
        </Section>
      )}

      {!cfg.secret && !inputError && (
        <Alert severity="info">{t('Nhập khoá Base32, dán địa chỉ otpauth://, quét ảnh mã QR — hoặc bấm “Tạo khoá mới” để tạo khoá 2FA cho ứng dụng của bạn.')}</Alert>
      )}
    </Stack>
  )
}
