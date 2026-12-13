import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { detectCharset, fromUnicode, toUnicode, toUnicodeForm, type Charset, type UnicodeForm } from './vnfont.ts'

const nf = new Intl.NumberFormat(locale())

type Mode = 'decode' | 'encode' | 'normalize'

const CHARSET_LABEL: Record<Charset, string> = {
  tcvn3: t('TCVN3 (ABC) — font .VnTime, .VnArial…'),
  vni: t('VNI-Windows — font VNI-Times, VNI-Helve…'),
  viqr: t('VIQR — gõ dấu bằng ký tự (Vie^.t Nam)'),
}

const FORM_LABEL: Record<UnicodeForm, string> = {
  nfc: t('Unicode dựng sẵn (NFC) — khuyên dùng'),
  tohop: t('Unicode tổ hợp (kiểu Unikey / Windows-1258)'),
  nfd: t('Tách hết dấu (NFD)'),
}

// "Cộng hoà xã hội chủ nghĩa Việt Nam — Độc lập, Tự do, Hạnh phúc" ở hai bảng mã cũ
const SAMPLES: Record<'tcvn3' | 'vni', string> = {
  tcvn3: 'Céng hoµ x· héi chñ nghÜa ViÖt Nam\n§éc lËp – Tù do – H¹nh phóc',
  vni: 'Coäng hoaø xaõ hoäi chuû nghóa Vieät Nam\nÑoäc laäp – Töï do – Haïnh phuùc',
}

function formOf(text: string): string {
  if (!text) return ''
  if (text === text.normalize('NFC')) return t('dựng sẵn (NFC)')
  if (text === text.normalize('NFD')) return t('tách hết dấu (NFD)')
  return t('tổ hợp / lẫn lộn')
}

export default function VnFontPage() {
  const [mode, setMode] = useState<Mode>('decode')
  const [input, setInput] = useState('')
  const [from, setFrom] = useState<Charset | 'auto'>('auto')
  const [to, setTo] = useState<Charset>('tcvn3')
  const [form, setForm] = useState<UnicodeForm>('nfc')

  const detected = useMemo(() => (mode === 'decode' && from === 'auto' && input ? detectCharset(input) : null), [mode, from, input])
  const source: Charset | null = from === 'auto' ? detected : from
  const output = useMemo(() => {
    if (!input) return ''
    if (mode === 'decode') return source ? toUnicode(input, source) : input
    if (mode === 'encode') return fromUnicode(input, to)
    return toUnicodeForm(input, form)
  }, [input, mode, source, to, form])

  const hasUpperToned = mode === 'encode' && to === 'tcvn3' && /[ÀÁẢÃẠẰẮẲẴẶẦẤẨẪẬÈÉẺẼẸỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌỒỐỔỖỘỜỚỞỠỢÙÚỦŨỤỪỨỬỮỰỲÝỶỸỴ]/.test(input.normalize('NFC'))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Sửa lỗi font tiếng Việt')}
        description={t('Chữ bị lỗi kiểu "ViÖt Nam", "Vieät Nam"? Đổi văn bản TCVN3 (ABC), VNI, VIQR sang Unicode và ngược lại, hoặc đổi Unicode dựng sẵn ↔ tổ hợp.')}
      />
      <Section>
        <Stack spacing={2}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={mode}
            onChange={(_, v: Mode | null) => v && setMode(v)}
            aria-label={t('Chế độ')}
            sx={{ flexWrap: 'wrap' }}
          >
            <ToggleButton value="decode">{t('Bảng mã cũ → Unicode')}</ToggleButton>
            <ToggleButton value="encode">{t('Unicode → bảng mã cũ')}</ToggleButton>
            <ToggleButton value="normalize">{t('Dựng sẵn ↔ tổ hợp')}</ToggleButton>
          </ToggleButtonGroup>
          {mode === 'decode' && (
            <TextField select label={t('Bảng mã của văn bản gốc')} value={from} onChange={(e) => setFrom(e.target.value as Charset | 'auto')} sx={{ maxWidth: 480 }}>
              <MenuItem value="auto">{t('Tự nhận diện')}</MenuItem>
              {(Object.keys(CHARSET_LABEL) as Charset[]).map((c) => (
                <MenuItem key={c} value={c}>
                  {CHARSET_LABEL[c]}
                </MenuItem>
              ))}
            </TextField>
          )}
          {mode === 'encode' && (
            <TextField select label={t('Đổi sang bảng mã')} value={to} onChange={(e) => setTo(e.target.value as Charset)} sx={{ maxWidth: 480 }}>
              {(Object.keys(CHARSET_LABEL) as Charset[]).map((c) => (
                <MenuItem key={c} value={c}>
                  {CHARSET_LABEL[c]}
                </MenuItem>
              ))}
            </TextField>
          )}
          {mode === 'normalize' && (
            <TextField select label={t('Đổi sang dạng')} value={form} onChange={(e) => setForm(e.target.value as UnicodeForm)} sx={{ maxWidth: 480 }}>
              {(Object.keys(FORM_LABEL) as UnicodeForm[]).map((f) => (
                <MenuItem key={f} value={f}>
                  {FORM_LABEL[f]}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>
      </Section>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={mode === 'decode' ? t('Văn bản bị lỗi font') : t('Văn bản Unicode')}
          value={input}
          onChange={setInput}
          minRows={12}
          placeholder={mode === 'decode' ? t('Dán văn bản bị lỗi font vào đây…') : t('Gõ hoặc dán văn bản tiếng Việt vào đây…')}
          actions={
            <>
              {mode === 'decode' && (
                <>
                  <Button size="small" onClick={() => setInput(SAMPLES.tcvn3)}>
                    {t('Mẫu TCVN3')}
                  </Button>
                  <Button size="small" onClick={() => setInput(SAMPLES.vni)}>
                    {t('Mẫu VNI')}
                  </Button>
                </>
              )}
              <Button size="small" disabled={!input} onClick={() => setInput('')}>
                {t('Xoá')}
              </Button>
            </>
          }
        />
        <CodeField
          label={t('Kết quả')}
          value={output}
          minRows={12}
          actions={
            <>
              <Button
                size="small"
                startIcon={<SwapVertIcon fontSize="small" />}
                disabled={!output}
                onClick={() => {
                  if (mode === 'decode' && source) {
                    setTo(source)
                    setMode('encode')
                  } else if (mode === 'encode') {
                    setFrom(to)
                    setMode('decode')
                  }
                  setInput(output)
                }}
              >
                {t('Dùng làm đầu vào')}
              </Button>
              <Button
                size="small"
                startIcon={<DownloadIcon fontSize="small" />}
                disabled={!output}
                onClick={() => downloadText(output, 'tieng-viet.txt')}
              >
                {t('Tải về')}
              </Button>
            </>
          }
        />
      </Box>
      {mode === 'decode' && input && (
        <Alert severity={source ? 'success' : 'info'} role="status">
          {source
            ? from === 'auto'
              ? t('Nhận diện là {charset}.', { charset: CHARSET_LABEL[source] })
              : t('Đã đổi từ {charset}.', { charset: CHARSET_LABEL[source] })
            : t('Văn bản có vẻ đã là Unicode — không cần đổi. Nếu vẫn lỗi, hãy chọn bảng mã bằng tay.')}
        </Alert>
      )}
      {hasUpperToned && (
        <Alert severity="info">
          {t('TCVN3 không có chữ HOA mang dấu thanh: các chữ này được ghi bằng mã chữ thường và chỉ hiện thành chữ hoa khi dùng font HOA (.VnTimeH, .VnArialH…).')}
        </Alert>
      )}
      {mode === 'encode' && to !== 'viqr' && input && (
        <Typography variant="body2" color="text.secondary">
          {to === 'tcvn3'
            ? t('Dán kết quả vào Word/Excel rồi chọn font TCVN3 (.VnTime, .VnArial…) để hiển thị đúng.')
            : t('Dán kết quả vào Word/Excel rồi chọn font VNI (VNI-Times, VNI-Helve…) để hiển thị đúng.')}
        </Typography>
      )}
      {mode === 'normalize' && input && (
        <Typography variant="body2" color="text.secondary">
          {t('Văn bản gốc: {form}, {points} mã ký tự. Kết quả: {outPoints} mã ký tự.', {
            form: formOf(input),
            points: nf.format([...input].length),
            outPoints: nf.format([...output].length),
          })}
        </Typography>
      )}
      <Typography variant="caption" color="text.secondary">
        {t('Mẹo: Văn bản cũ soạn bằng font .VnTime hay VNI-Times khi mở trên máy không có font sẽ hiện ra ký tự lạ — dán nguyên đoạn đó vào đây để đổi sang Unicode. TCVN3 không phân biệt chữ hoa có dấu nên kết quả có thể cần chỉnh lại chữ hoa.')}
      </Typography>
    </Stack>
  )
}
