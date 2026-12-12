import { useEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import MicIcon from '@mui/icons-material/Mic'
import StopIcon from '@mui/icons-material/Stop'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { language, locale, t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { getRecognitionCtor, tidySegment, type Recognition } from './speech.ts'

const LANGS = [
  'vi-VN', 'en-US', 'en-GB', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR', 'th-TH', 'id-ID', 'fr-FR', 'de-DE', 'es-ES',
  'it-IT', 'pt-BR', 'ru-RU', 'hi-IN', 'ar-SA',
]

const DEFAULT_FOR_UI: Record<string, string> = {
  vi: 'vi-VN', en: 'en-US', zh: 'zh-CN', ja: 'ja-JP', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', ru: 'ru-RU', hi: 'hi-IN', ar: 'ar-SA',
}

const ERRORS: Record<string, string> = {
  'not-allowed': t('Trình duyệt chưa được phép dùng micro. Bấm biểu tượng ổ khoá cạnh thanh địa chỉ, cho phép Micro rồi thử lại.'),
  'service-not-allowed': t('Trình duyệt không cho dùng dịch vụ nhận dạng giọng nói ở trang này.'),
  'audio-capture': t('Không tìm thấy micro. Hãy kiểm tra micro đã cắm và đang bật.'),
  network: t('Không kết nối được dịch vụ nhận dạng giọng nói. Hãy kiểm tra mạng Internet.'),
  'language-not-supported': t('Ngôn ngữ này chưa được hỗ trợ trên trình duyệt của bạn.'),
}

export default function SpeechToTextPage() {
  const Ctor = useMemo(() => (typeof window === 'undefined' ? undefined : getRecognitionCtor()), [])
  const [lang, setLang] = useState(DEFAULT_FOR_UI[language().code] ?? 'en-US')
  const [text, setText] = useState('')
  const [interim, setInterim] = useState('')
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const [capitalize, setCapitalize] = useState(true)
  const [period, setPeriod] = useState(true)
  const [newLine, setNewLine] = useState(false)
  const recRef = useRef<Recognition | null>(null)
  /** Người dùng còn muốn nghe tiếp không (Chrome tự dừng sau một lúc im lặng → khởi động lại) */
  const wantRef = useRef(false)
  const optsRef = useRef({ capitalize, period, newLine, lang })
  useEffect(() => {
    optsRef.current = { capitalize, period, newLine, lang }
  }, [capitalize, period, newLine, lang])

  const names = useMemo(() => {
    try {
      return new Intl.DisplayNames([locale()], { type: 'language' })
    } catch {
      return null
    }
  }, [])

  useEffect(
    () => () => {
      wantRef.current = false
      recRef.current?.abort()
    },
    [],
  )

  const append = (segment: string) => {
    const o = optsRef.current
    const s = tidySegment(segment, o, o.lang)
    if (!s) return
    setText((prev) => {
      if (!prev) return s
      const sep = o.newLine ? '\n' : /\s$/.test(prev) ? '' : ' '
      return prev + sep + s
    })
  }

  const startRec = () => {
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = optsRef.current.lang
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      let live = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) append(r[0].transcript)
        else live += r[0].transcript
      }
      setInterim(live)
    }
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      wantRef.current = false
      setError(ERRORS[e.error] ?? t('Lỗi nhận dạng giọng nói: {error}', { error: e.error }))
    }
    rec.onend = () => {
      setInterim('')
      if (wantRef.current) {
        try {
          rec.start()
          return
        } catch {
          // bỏ qua — rơi xuống dừng hẳn
        }
      }
      wantRef.current = false
      setListening(false)
    }
    recRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch (err) {
      wantRef.current = false
      setError(String(err))
    }
  }

  const start = () => {
    setError('')
    wantRef.current = true
    startRec()
  }

  const stop = () => {
    wantRef.current = false
    recRef.current?.stop()
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chuyển giọng nói thành văn bản')}
        description={t('Bấm “Bắt đầu nói” và nói vào micro — chữ hiện ra ngay khi bạn nói. Sửa lại, chép hoặc tải về file .txt.')}
        privacy="online"
        note={t(
          'Nhận dạng giọng nói do trình duyệt thực hiện: trong Chrome và Edge, âm thanh từ micro được gửi tới máy chủ nhận dạng của Google/Microsoft; Safari có thể xử lý trên máy hoặc gửi tới Apple. Trang này không lưu và không gửi âm thanh đi đâu khác.',
        )}
      />
      {!Ctor && (
        <Alert severity="warning">
          {t(
            'Trình duyệt này không hỗ trợ nhận dạng giọng nói (Firefox chưa có tính năng này). Hãy mở trang bằng Chrome, Edge hoặc Safari.',
          )}
        </Alert>
      )}
      <Section title={t('Ghi giọng nói')}>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              select
              label={t('Ngôn ngữ bạn nói')}
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              disabled={listening}
              sx={{ minWidth: 220 }}
            >
              {LANGS.map((l) => (
                <MenuItem key={l} value={l}>
                  {names?.of(l) ?? l} ({l})
                </MenuItem>
              ))}
            </TextField>
            {listening ? (
              <Button variant="contained" color="error" size="large" startIcon={<StopIcon />} onClick={stop}>
                {t('Dừng')}
              </Button>
            ) : (
              <Button variant="contained" size="large" startIcon={<MicIcon />} onClick={start} disabled={!Ctor}>
                {t('Bắt đầu nói')}
              </Button>
            )}
            {listening && (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="status">
                <Box
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    bgcolor: 'error.main',
                    animation: 'stt-pulse 1.2s ease-in-out infinite',
                    '@keyframes stt-pulse': { '50%': { opacity: 0.3 } },
                  }}
                />
                <Typography>{t('Đang nghe…')}</Typography>
              </Stack>
            )}
          </Stack>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 2 }}>
            <FormControlLabel
              control={<Checkbox checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} />}
              label={t('Viết hoa đầu câu')}
            />
            <FormControlLabel
              control={<Checkbox checked={period} onChange={(e) => setPeriod(e.target.checked)} />}
              label={t('Thêm dấu chấm khi ngắt lời')}
            />
            <FormControlLabel
              control={<Checkbox checked={newLine} onChange={(e) => setNewLine(e.target.checked)} />}
              label={t('Mỗi lần ngắt lời xuống dòng')}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t(
              'Trình duyệt không tự thêm dấu câu cho hầu hết ngôn ngữ, nên trang tự viết hoa và thêm dấu chấm mỗi khi bạn ngừng nói một chút. Nói chậm, rõ và ngắt hơi giữa các câu để kết quả tốt nhất.',
            )}
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </Section>
      <Section
        title={t('Văn bản')}
        action={
          <Stack direction="row" spacing={1}>
            <CopyButton text={text} label={t('Chép')} disabled={!text} />
            <Button size="small" disabled={!text} onClick={() => downloadText(text, 'speech-to-text.txt')}>
              {t('Tải .txt')}
            </Button>
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              {t('Xoá')}
            </Button>
          </Stack>
        }
      >
        <TextField
          fullWidth
          multiline
          minRows={8}
          maxRows={24}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('Chữ bạn nói sẽ hiện ở đây. Bạn có thể sửa trực tiếp.')}
          slotProps={{ htmlInput: { 'aria-label': t('Văn bản'), dir: 'auto', style: { fontSize: '1.125rem', lineHeight: 1.7 } } }}
        />
        {interim && (
          <Typography aria-live="polite" sx={{ mt: 1.5, color: 'text.secondary', fontStyle: 'italic', fontSize: '1.125rem' }}>
            {interim}
          </Typography>
        )}
      </Section>
    </Stack>
  )
}
