import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Alert from '@mui/material/Alert'
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { downloadBlob } from '../../lib/download.ts'
import { NumField } from '../finance/parts.tsx'
import { formatMoney, num } from '../finance/money.ts'
import { BANKS, bankSearchText, fold, type Bank } from './banks.ts'
import {
  ACCOUNT_MAX,
  buildVietQr,
  cleanAccount,
  cleanMessage,
  MESSAGE_MAX,
  validateAccount,
  type VietQrService,
} from './vietqr.ts'

const STORE_KEY = 'vietqr.recipient'
const MAX_AMOUNT = 9_999_999_999_999 // trường 54 tối đa 13 ký tự

interface Saved {
  bin: string
  account: string
  name: string
  service: VietQrService
}

function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}

const filterBanks = createFilterOptions<Bank>({ stringify: bankSearchText })

/** Tên chủ tài khoản: in hoa, không dấu — như cách ngân hàng hiển thị. */
const cleanName = (s: string) => fold(s).toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trimStart()

/** Ảnh PNG gồm mã QR và chú thích (ngân hàng, số tài khoản, số tiền, nội dung) bên dưới. */
async function renderCard(payload: string, lines: { text: string; bold?: boolean; color?: string }[]): Promise<Blob> {
  const W = 720
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, payload, { errorCorrectionLevel: 'M', margin: 2, width: 600 })
  const lineH = 40
  const H = 60 + 600 + 24 + lines.length * lineH + 40
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.drawImage(qr, (W - 600) / 2, 60)
  ctx.fillStyle = '#0a5ba8'
  ctx.font = '700 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('VietQR', W / 2, 44)
  let y = 60 + 600 + 24 + 28
  for (const l of lines) {
    ctx.fillStyle = l.color ?? '#1f2937'
    ctx.font = `${l.bold ? 700 : 400} 26px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
    let text = l.text
    while (ctx.measureText(text).width > W - 40 && text.length > 4) text = text.slice(0, -2) + '…'
    ctx.fillText(text, W / 2, y)
    y += lineH
  }
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'))
}

export default function VietQrPage() {
  const [saved] = useState(loadSaved)
  const [bank, setBank] = useState<Bank | null>(
    BANKS.find((b) => b.bin === saved?.bin) ?? BANKS[0],
  )
  const [service, setService] = useState<VietQrService>(saved?.service ?? 'account')
  const [account, setAccount] = useState(saved?.account ?? '')
  const [name, setName] = useState(saved?.name ?? '')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [image, setImage] = useState<{ url: string; payload: string } | null>(null)

  const acc = cleanAccount(account)
  const accError = account.trim() ? validateAccount(acc, service) : null
  const A = num(amount)
  const amountOk = amount.trim() === '' || (Number.isInteger(A) && A > 0 && A <= MAX_AMOUNT)
  const msg = message.slice(0, MESSAGE_MAX).trim()
  const ready = !!bank && !!acc && !accError && amountOk
  const amountValue = amount.trim() && amountOk ? A : null

  const payload = ready ? buildVietQr({ bin: bank.bin, account: acc, service, amount: amountValue, message: msg }) : ''

  useEffect(() => {
    if (!payload) return
    let alive = true
    QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 2, width: 512 }).then((url) => {
      if (alive) setImage({ url, payload })
    })
    return () => {
      alive = false
    }
  }, [payload])

  // Nhớ người nhận cho lần sau
  useEffect(() => {
    if (!bank || !acc || accError) return
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ bin: bank.bin, account: acc, name, service } satisfies Saved))
    } catch {
      /* bỏ qua */
    }
  }, [bank, acc, accError, name, service])

  const shown = payload && image?.payload === payload ? image : null

  const accErrorText =
    accError === 'chars'
      ? service === 'card'
        ? t('Số thẻ chỉ gồm chữ số')
        : t('Số tài khoản chỉ gồm chữ và số')
      : accError === 'length'
        ? t('Số tài khoản tối đa {n} ký tự', { n: ACCOUNT_MAX })
        : accError === 'card'
          ? t('Số thẻ gồm 16–19 chữ số')
          : null

  const downloadPng = async () => {
    if (!shown || !bank) return
    const lines = [
      { text: bank.short, bold: true },
      { text: acc, bold: true },
      ...(name.trim() ? [{ text: name.trim() }] : []),
      ...(amountValue ? [{ text: formatMoney(amountValue, 'VND'), bold: true, color: '#c2410c' }] : []),
      ...(msg ? [{ text: msg, color: '#4b5563' }] : []),
    ]
    downloadBlob(await renderCard(payload, lines), `vietqr-${bank.short.replace(/\s+/g, '')}-${acc}.png`)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo mã VietQR chuyển khoản')}
        description={t(
          'Tạo mã QR nhận tiền chuẩn NAPAS VietQR — quét được bằng mọi app ngân hàng Việt Nam, có sẵn số tiền và nội dung chuyển khoản.',
        )}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 360px' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
          <Stack spacing={2.5}>
            <Autocomplete
              options={BANKS}
              value={bank}
              onChange={(_, v) => setBank(v)}
              filterOptions={filterBanks}
              getOptionLabel={(b) => `${b.short} (${b.code})`}
              isOptionEqualToValue={(a, b) => a.bin === b.bin}
              renderOption={(props, b) => {
                const { key, ...rest } = props
                return (
                  <Box component="li" key={key} {...rest}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600 }}>
                        {b.short}{' '}
                        <Typography component="span" variant="body2" color="text.secondary">
                          · {b.code} · {b.bin}
                        </Typography>
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {b.name}
                      </Typography>
                    </Box>
                  </Box>
                )
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={t('Ngân hàng')}
                  placeholder={t('Gõ để tìm: tên, mã viết tắt hoặc BIN')}
                  helperText={bank ? `${bank.name} · BIN ${bank.bin}` : undefined}
                />
              )}
            />

            <ToggleButtonGroup exclusive size="small" value={service} onChange={(_, v: VietQrService | null) => v && setService(v)}>
              <ToggleButton value="account">{t('Số tài khoản')}</ToggleButton>
              <ToggleButton value="card">{t('Số thẻ')}</ToggleButton>
            </ToggleButtonGroup>

            <TextField
              label={service === 'card' ? t('Số thẻ người nhận') : t('Số tài khoản người nhận')}
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder={service === 'card' ? '9704 3612 3456 7890' : '0011001234567'}
              error={!!accErrorText}
              helperText={accErrorText ?? undefined}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: service === 'card' ? 'numeric' : 'text', autoComplete: 'off' } }}
            />

            <TextField
              label={t('Tên chủ tài khoản (tuỳ chọn)')}
              value={name}
              onChange={(e) => setName(cleanName(e.target.value))}
              placeholder="NGUYEN VAN A"
              helperText={t('Chỉ in dưới mã để người chuyển đối chiếu — app ngân hàng tự hiện tên thật khi quét.')}
              slotProps={{ inputLabel: { shrink: true } }}
            />

            <NumField
              label={t('Số tiền (tuỳ chọn)')}
              value={amount}
              onChange={setAmount}
              currency="VND"
              unit="đ"
              placeholder="150000"
              max={MAX_AMOUNT}
              helper={t('Bỏ trống để người chuyển tự nhập số tiền.')}
            />
            {!amountOk && Number.isFinite(A) && !Number.isInteger(A) && (
              <Alert severity="warning">{t('Số tiền VND phải là số nguyên.')}</Alert>
            )}

            <TextField
              label={t('Nội dung chuyển khoản (tuỳ chọn)')}
              value={message}
              onChange={(e) => setMessage(cleanMessage(e.target.value).slice(0, MESSAGE_MAX))}
              placeholder="Tien nha thang 12"
              helperText={t('Tự bỏ dấu và ký tự đặc biệt; tối đa {n} ký tự ({used}/{n}).', { n: MESSAGE_MAX, used: message.length })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, position: { md: 'sticky' }, top: { md: 88 } }}>
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: '100%',
                maxWidth: 300,
                aspectRatio: '1',
                display: 'grid',
                placeItems: 'center',
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                overflow: 'hidden',
                bgcolor: shown ? '#fff' : 'action.hover',
              }}
            >
              {shown ? (
                <Box component="img" src={shown.url} alt={t('Mã VietQR')} data-testid="vietqr-image" sx={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                  {!bank ? t('Chọn ngân hàng') : !acc ? t('Nhập số tài khoản để tạo mã') : t('Kiểm tra lại thông tin')}
                </Typography>
              )}
            </Box>
            {shown && bank && (
              <Box sx={{ textAlign: 'center', width: '100%', minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{bank.short}</Typography>
                <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{acc}</Typography>
                {name.trim() && <Typography variant="body2">{name.trim()}</Typography>}
                {amountValue && (
                  <Typography sx={{ fontWeight: 700, color: 'warning.dark' }} data-amount>
                    {formatMoney(amountValue, 'VND')}
                  </Typography>
                )}
                {msg && (
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {msg}
                  </Typography>
                )}
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {amountValue ? t('Mã động — đã điền sẵn số tiền') : t('Mã tĩnh — người chuyển tự nhập số tiền')}
                </Typography>
              </Box>
            )}
            <Stack direction="row" spacing={1.5}>
              <Button variant="contained" startIcon={<DownloadIcon />} disabled={!shown} onClick={downloadPng}>
                PNG
              </Button>
              <CopyButton text={shown ? payload : ''} label={t('Chép chuỗi QR')} size="medium" />
            </Stack>
          </Stack>
        </Paper>
      </Box>

      {payload && <CodeField label={t('Chuỗi dữ liệu VietQR (EMVCo)')} value={payload} minRows={2} maxRows={6} />}

      <Alert severity="info">
        {t(
          'Mã được tạo ngay trên trình duyệt theo chuẩn NAPAS, không qua máy chủ nào. Hãy quét thử bằng app ngân hàng và kiểm tra tên người nhận trước khi gửi cho người khác.',
        )}
      </Alert>
    </Stack>
  )
}
