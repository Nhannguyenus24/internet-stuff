import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadBlob, downloadText } from '../../lib/download.ts'
import ColorInput from '../color/ColorInput.tsx'
import { contrastRatio, luminance, parseHex } from '../color/colorMath.ts'
import { buildPayload, EMPTY_FIELDS, type QrFields, type QrType } from './qrPayload.ts'

const TYPES: { id: QrType; label: string }[] = [
  { id: 'text', label: t('Văn bản / URL') },
  { id: 'wifi', label: t('Wi-Fi') },
  { id: 'vcard', label: t('Danh thiếp') },
  { id: 'email', label: t('Email') },
  { id: 'sms', label: t('SMS') },
  { id: 'phone', label: t('Điện thoại') },
]

type Level = 'L' | 'M' | 'Q' | 'H'
const LEVELS: { id: Level; label: string }[] = [
  { id: 'L', label: 'L · 7%' },
  { id: 'M', label: 'M · 15%' },
  { id: 'Q', label: 'Q · 25%' },
  { id: 'H', label: 'H · 30%' },
]

export default function QrGeneratorPage() {
  const [type, setType] = useState<QrType>('text')
  const [fields, setFields] = useState<QrFields>({ ...EMPTY_FIELDS, text: 'https://example.com' })
  const [level, setLevel] = useState<Level>('M')
  const [size, setSize] = useState(512)
  const [margin, setMargin] = useState(4)
  const [dark, setDark] = useState('#000000')
  const [light, setLight] = useState('#ffffff')
  const [preview, setPreview] = useState<{ url: string; payload: string } | null>(null)
  const [error, setError] = useState('')

  const set = <K extends keyof QrFields>(key: K, value: QrFields[K]) => setFields((f) => ({ ...f, [key]: value }))
  const { payload, missing } = buildPayload(type, fields)

  useEffect(() => {
    if (!payload) return
    let alive = true
    QRCode.toDataURL(payload, {
      errorCorrectionLevel: level,
      margin,
      width: size,
      color: { dark, light },
    }).then(
      (url) => {
        if (!alive) return
        setPreview({ url, payload })
        setError('')
      },
      (e: unknown) => {
        if (!alive) return
        const msg = e instanceof Error ? e.message : String(e)
        setError(
          /too big|amount of data/i.test(msg)
            ? t('Nội dung quá dài so với sức chứa của mã QR ở mức sửa lỗi này — hãy rút gọn hoặc giảm mức sửa lỗi.')
            : t('Không tạo được mã QR: {message}', { message: msg }),
        )
      },
    )
    return () => {
      alive = false
    }
  }, [payload, level, margin, size, dark, light])

  const darkC = parseHex(dark)
  const lightC = parseHex(light)
  const ratio = darkC && lightC ? contrastRatio(darkC, lightC) : 21
  const inverted = darkC && lightC ? luminance(darkC) > luminance(lightC) : false
  const shown = payload && !error && preview?.payload === payload ? preview : null

  const downloadPng = async () => {
    if (!shown) return
    downloadBlob(await (await fetch(shown.url)).blob(), 'qr.png')
  }
  const downloadSvg = async () => {
    const svg = await QRCode.toString(payload, {
      type: 'svg',
      errorCorrectionLevel: level,
      margin,
      width: size,
      color: { dark, light },
    })
    downloadText(svg, 'qr.svg', 'image/svg+xml')
  }

  const text = (key: keyof QrFields, label: string, extra: { type?: string; multiline?: boolean; placeholder?: string } = {}) => (
    <TextField
      key={key}
      label={label}
      fullWidth
      size="small"
      type={extra.type}
      multiline={extra.multiline}
      minRows={extra.multiline ? 3 : undefined}
      maxRows={extra.multiline ? 10 : undefined}
      placeholder={extra.placeholder}
      value={fields[key] as string}
      onChange={(e) => set(key, e.target.value as never)}
      slotProps={{ htmlInput: { 'data-field': key } }}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo mã QR')}
        description={t('Tạo mã QR cho đường dẫn, văn bản, Wi-Fi, danh thiếp, email, SMS, số điện thoại — tải PNG hoặc SVG.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 360px' }, alignItems: 'start' }}>
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <TextField
                select
                label={t('Loại nội dung')}
                size="small"
                value={type}
                onChange={(e) => setType(e.target.value as QrType)}
                slotProps={{ htmlInput: { 'data-field': 'type' } }}
              >
                {TYPES.map((opt) => (
                  <MenuItem key={opt.id} value={opt.id}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>

              {type === 'text' && text('text', t('Văn bản hoặc đường dẫn'), { multiline: true, placeholder: 'https://…' })}

              {type === 'wifi' && (
                <>
                  {text('wifiSsid', t('Tên mạng (SSID)'))}
                  <TextField
                    select
                    label={t('Bảo mật')}
                    size="small"
                    value={fields.wifiSecurity}
                    onChange={(e) => set('wifiSecurity', e.target.value as QrFields['wifiSecurity'])}
                  >
                    <MenuItem value="WPA">WPA / WPA2 / WPA3</MenuItem>
                    <MenuItem value="WEP">WEP</MenuItem>
                    <MenuItem value="nopass">{t('Không mật khẩu')}</MenuItem>
                  </TextField>
                  {fields.wifiSecurity !== 'nopass' && text('wifiPassword', t('Mật khẩu'))}
                  <FormControlLabel
                    control={<Switch checked={fields.wifiHidden} onChange={(e) => set('wifiHidden', e.target.checked)} />}
                    label={t('Mạng ẩn')}
                  />
                </>
              )}

              {type === 'vcard' && (
                <>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
                    {text('vLastName', t('Họ'))}
                    {text('vFirstName', t('Tên'))}
                    {text('vOrg', t('Công ty'))}
                    {text('vTitle', t('Chức danh'))}
                    {text('vPhone', t('Điện thoại'), { type: 'tel' })}
                    {text('vEmail', t('Email'), { type: 'email' })}
                  </Box>
                  {text('vUrl', t('Website'), { type: 'url' })}
                  {text('vAddress', t('Địa chỉ'))}
                </>
              )}

              {type === 'email' && (
                <>
                  {text('emailTo', t('Gửi tới'), { type: 'email' })}
                  {text('emailSubject', t('Tiêu đề'))}
                  {text('emailBody', t('Nội dung'), { multiline: true })}
                </>
              )}

              {type === 'sms' && (
                <>
                  {text('smsNumber', t('Số điện thoại'), { type: 'tel' })}
                  {text('smsMessage', t('Tin nhắn'), { multiline: true })}
                </>
              )}

              {type === 'phone' && text('phone', t('Số điện thoại'), { type: 'tel' })}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('Mức sửa lỗi (phần mã bị che/hỏng vẫn đọc được)')}
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  value={level}
                  onChange={(_, v: Level | null) => v && setLevel(v)}
                  aria-label={t('Mức sửa lỗi')}
                >
                  {LEVELS.map((l) => (
                    <ToggleButton key={l.id} value={l.id}>
                      {l.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
              <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
                <Box>
                  <Typography variant="body2" id="qr-size">
                    {tRich('Kích thước ảnh: <b>{size} px</b>', { b: (c) => <b>{c}</b>, size })}
                  </Typography>
                  <Slider aria-labelledby="qr-size" min={128} max={2048} step={32} value={size} onChange={(_, v) => setSize(v as number)} />
                </Box>
                <Box>
                  <Typography variant="body2" id="qr-margin">
                    {tRich('Lề trắng: <b>{margin} ô</b>', { b: (c) => <b>{c}</b>, margin })}
                  </Typography>
                  <Slider aria-labelledby="qr-margin" min={0} max={10} value={margin} onChange={(_, v) => setMargin(v as number)} />
                </Box>
              </Box>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
                <ColorInput label={t('Màu mã')} value={dark} onChange={setDark} />
                <ColorInput label={t('Màu nền')} value={light} onChange={setLight} />
              </Box>
              {inverted ? (
                <Alert severity="warning">
                  {t('Mã sáng trên nền tối (đảo màu) — nhiều ứng dụng quét không đọc được. Nên để mã tối trên nền sáng.')}
                </Alert>
              ) : (
                ratio < 4 && (
                  <Alert severity="warning">
                    {t('Màu mã và màu nền quá gần nhau (tương phản {ratio}:1) — máy quét có thể không đọc được.', { ratio: ratio.toFixed(1) })}
                  </Alert>
                )
              )}
              {margin < 2 && <Alert severity="info">{t('Lề dưới 2 ô có thể làm mã khó quét khi in sát mép hoặc đặt trên nền tối.')}</Alert>}
            </Stack>
          </Paper>
        </Stack>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, position: { md: 'sticky' }, top: { md: 88 } }}>
          <Stack spacing={2} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                width: '100%',
                maxWidth: 320,
                aspectRatio: '1',
                display: 'grid',
                placeItems: 'center',
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                overflow: 'hidden',
                bgcolor: shown ? light : 'action.hover',
              }}
            >
              {shown ? (
                <Box component="img" src={shown.url} alt={t('Mã QR')} data-testid="qr-image" sx={{ width: '100%', height: '100%', imageRendering: 'pixelated' }} />
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                  {error ? t('Chưa tạo được mã') : (missing ?? t('Đang tạo…'))}
                </Typography>
              )}
            </Box>
            {error && (
              <Alert severity="error" sx={{ width: '100%' }}>
                {error}
              </Alert>
            )}
            <Stack direction="row" spacing={1.5}>
              <Button variant="contained" startIcon={<DownloadIcon />} disabled={!shown} onClick={downloadPng}>
                PNG
              </Button>
              <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!shown} onClick={downloadSvg}>
                SVG
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>

      {type !== 'text' && payload && <CodeField label={t('Nội dung được mã hoá')} value={payload} minRows={2} maxRows={10} />}
    </Stack>
  )
}
