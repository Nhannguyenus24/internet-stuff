import { useEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { language, locale, t } from '../../i18n/index.ts'
import { chunkText, wordLengthAt } from './speech.ts'

const SAMPLE =
  'Xin chào! Đây là công cụ đọc văn bản thành giọng nói. Bạn có thể chọn giọng đọc, chỉnh tốc độ và cao độ, rồi bấm “Đọc” để nghe thử.'

type Status = 'idle' | 'speaking' | 'paused'

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

const langOf = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').split('-')[0].toLowerCase()

function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (supported ? speechSynthesis.getVoices() : []))
  useEffect(() => {
    if (!supported) return
    const update = () => setVoices(speechSynthesis.getVoices())
    update()
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  return voices
}

export default function TextToSpeechPage() {
  const voices = useVoices()
  const uiLang = language().code
  const [text, setText] = useState(uiLang === 'vi' ? SAMPLE : '')
  const [langFilter, setLangFilter] = useState<string>('')
  const [voiceUri, setVoiceUri] = useState('')
  const [rate, setRate] = useState(1)
  const [pitch, setPitch] = useState(1)
  const [volume, setVolume] = useState(1)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  /** Đoạn (câu) đang đọc và từ đang đọc — vị trí trong văn bản gốc */
  const [sentence, setSentence] = useState<[number, number] | null>(null)
  const [word, setWord] = useState<[number, number] | null>(null)
  const runId = useRef(0)

  const names = useMemo(() => {
    try {
      return new Intl.DisplayNames([locale()], { type: 'language' })
    } catch {
      return null
    }
  }, [])
  const langName = (code: string) => names?.of(code) ?? code

  // Danh sách ngôn ngữ có giọng: ngôn ngữ giao diện lên đầu, rồi tiếng Việt, rồi theo tên
  const langs = useMemo(() => {
    const set = [...new Set(voices.map(langOf))]
    const rank = (c: string) => (c === uiLang ? 0 : c === 'vi' ? 1 : 2)
    return set.sort((x, y) => rank(x) - rank(y) || langName(x).localeCompare(langName(y)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voices, uiLang])

  const activeFilter = langFilter || (langs.includes(uiLang) ? uiLang : (langs[0] ?? ''))
  const shown = useMemo(
    () =>
      voices
        .filter((v) => activeFilter === '*' || langOf(v) === activeFilter)
        .sort((x, y) => Number(y.default) - Number(x.default) || Number(y.localService) - Number(x.localService)),
    [voices, activeFilter],
  )
  const voice = shown.find((v) => v.voiceURI === voiceUri) ?? shown[0]

  // Dừng đọc khi rời trang
  useEffect(
    () => () => {
      runId.current++
      if (supported) speechSynthesis.cancel()
    },
    [],
  )

  const stop = () => {
    runId.current++
    speechSynthesis.cancel()
    setStatus('idle')
    setSentence(null)
    setWord(null)
  }

  const play = () => {
    if (status === 'paused') {
      speechSynthesis.resume()
      setStatus('speaking')
      return
    }
    const chunks = chunkText(text)
    if (!chunks.length) return
    speechSynthesis.cancel()
    const id = ++runId.current
    setError('')
    setStatus('speaking')
    const speak = (i: number) => {
      if (id !== runId.current) return
      if (i >= chunks.length) {
        setStatus('idle')
        setSentence(null)
        setWord(null)
        return
      }
      const c = chunks[i]
      const u = new SpeechSynthesisUtterance(c.text)
      if (voice) {
        u.voice = voice
        u.lang = voice.lang
      }
      u.rate = rate
      u.pitch = pitch
      u.volume = volume
      u.onstart = () => {
        if (id !== runId.current) return
        setSentence([c.start, c.start + c.text.length])
        setWord(null)
      }
      u.onboundary = (e) => {
        if (id !== runId.current || e.name === 'sentence') return
        const len = e.charLength || wordLengthAt(c.text, e.charIndex)
        if (len) setWord([c.start + e.charIndex, c.start + e.charIndex + len])
      }
      u.onend = () => speak(i + 1)
      u.onerror = (e) => {
        if (id !== runId.current || e.error === 'interrupted' || e.error === 'canceled') return
        runId.current++
        setStatus('idle')
        setSentence(null)
        setWord(null)
        setError(t('Không đọc được: {error}. Hãy thử chọn giọng khác.', { error: e.error }))
      }
      speechSynthesis.speak(u)
    }
    speak(0)
  }

  const pause = () => {
    speechSynthesis.pause()
    setStatus('paused')
  }

  const reading = status !== 'idle'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đọc văn bản thành giọng nói')}
        description={t('Dán văn bản rồi bấm Đọc — chọn giọng, tốc độ, cao độ; từ đang đọc được tô sáng để dễ theo dõi.')}
        note={t(
          'Dùng giọng đọc có sẵn trong trình duyệt và hệ điều hành. Giọng có nhãn “trực tuyến” (ví dụ giọng Google trong Chrome) gửi văn bản tới máy chủ của nhà cung cấp giọng để đọc.',
        )}
      />
      {!supported && (
        <Alert severity="error">
          {t('Trình duyệt này không hỗ trợ đọc văn bản. Hãy dùng Chrome, Edge, Safari hoặc Firefox bản mới.')}
        </Alert>
      )}
      <Section title={t('Văn bản')}>
        {reading ? (
          <Box
            aria-live="off"
            sx={{
              p: 1.5,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              minHeight: '10rem',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              fontSize: '1.125rem',
              lineHeight: 1.7,
            }}
          >
            <Highlighted text={text} sentence={sentence} word={word} />
          </Box>
        ) : (
          <TextField
            fullWidth
            multiline
            minRows={6}
            maxRows={20}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Gõ hoặc dán văn bản vào đây…')}
            slotProps={{ htmlInput: { 'aria-label': t('Văn bản'), dir: 'auto', style: { fontSize: '1.125rem', lineHeight: 1.7 } } }}
          />
        )}
        <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          {status === 'speaking' ? (
            <Button variant="contained" size="large" startIcon={<PauseIcon />} onClick={pause}>
              {t('Tạm dừng')}
            </Button>
          ) : (
            <Button
              variant="contained"
              size="large"
              startIcon={<PlayArrowIcon />}
              onClick={play}
              disabled={!supported || !text.trim()}
            >
              {status === 'paused' ? t('Đọc tiếp') : t('Đọc')}
            </Button>
          )}
          <Button size="large" startIcon={<StopIcon />} onClick={stop} disabled={!reading}>
            {t('Dừng')}
          </Button>
          <Button onClick={() => setText('')} disabled={reading || !text}>
            {t('Xoá')}
          </Button>
          <Typography variant="body2" color="text.secondary">
            {t('{count} ký tự', { count: text.length.toLocaleString(locale()) })}
          </Typography>
        </Stack>
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </Section>
      <Section title={t('Giọng đọc')}>
        {supported && voices.length === 0 ? (
          <Alert severity="info">
            {t('Chưa tìm thấy giọng đọc nào. Trình duyệt có thể đang tải danh sách giọng — đợi vài giây, hoặc cài thêm giọng đọc trong cài đặt hệ điều hành.')}
          </Alert>
        ) : (
          <Stack spacing={2.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                label={t('Ngôn ngữ')}
                value={activeFilter}
                onChange={(e) => {
                  setLangFilter(e.target.value)
                  setVoiceUri('')
                }}
                disabled={reading}
                sx={{ minWidth: 200 }}
              >
                {langs.map((c) => (
                  <MenuItem key={c} value={c}>
                    {langName(c)}
                  </MenuItem>
                ))}
                <MenuItem value="*">{t('Tất cả ngôn ngữ')}</MenuItem>
              </TextField>
              <TextField
                select
                label={t('Giọng ({count})', { count: shown.length })}
                value={voice?.voiceURI ?? ''}
                onChange={(e) => setVoiceUri(e.target.value)}
                disabled={reading || !shown.length}
                sx={{ flexGrow: 1, minWidth: 0 }}
              >
                {shown.map((v) => (
                  <MenuItem key={v.voiceURI} value={v.voiceURI}>
                    {v.name} · {v.lang}
                    {!v.localService && ` · ${t('trực tuyến')}`}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            {uiLang === 'vi' && voices.length > 0 && !langs.includes('vi') && (
              <Alert severity="info">
                {t(
                  'Máy này chưa có giọng tiếng Việt. Trên Windows: Cài đặt → Thời gian & ngôn ngữ → Giọng nói → Thêm giọng. Trên macOS/iPhone: Trợ năng → Nội dung được đọc → Giọng nói. Chrome trên Android thường có sẵn giọng Google tiếng Việt.',
                )}
              </Alert>
            )}
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, px: 1 }}>
              <LabeledSlider label={t('Tốc độ')} value={rate} min={0.5} max={2} step={0.1} onChange={setRate} disabled={reading} />
              <LabeledSlider label={t('Cao độ')} value={pitch} min={0} max={2} step={0.1} onChange={setPitch} disabled={reading} />
              <LabeledSlider
                label={t('Âm lượng')}
                value={volume}
                min={0}
                max={1}
                step={0.05}
                onChange={setVolume}
                disabled={reading}
                percent
              />
            </Box>
          </Stack>
        )}
      </Section>
      <Alert severity="info">
        {t(
          'Không tải được file âm thanh: trình duyệt chỉ phát giọng đọc ra loa, không cho trang web ghi lại thành file. Nếu cần file MP3, hãy dùng tính năng ghi âm màn hình của máy hoặc một dịch vụ chuyển văn bản thành giọng nói trực tuyến.',
        )}
      </Alert>
    </Stack>
  )
}

function Highlighted({ text, sentence, word }: { text: string; sentence: [number, number] | null; word: [number, number] | null }) {
  if (!sentence) return <>{text}</>
  const [s0, s1] = sentence
  const [w0, w1] = word && word[0] >= s0 && word[1] <= s1 ? word : [s0, s0]
  return (
    <>
      {text.slice(0, s0)}
      <Box component="span" sx={{ bgcolor: 'action.selected', borderRadius: 0.5 }}>
        {text.slice(s0, w0)}
        {w1 > w0 && (
          <Box component="mark" data-current-word sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 0.5, px: 0.25 }}>
            {text.slice(w0, w1)}
          </Box>
        )}
        {text.slice(w1, s1)}
      </Box>
      {text.slice(s1)}
    </>
  )
}

function LabeledSlider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  disabled?: boolean
  percent?: boolean
}) {
  const shownValue = props.percent ? `${Math.round(props.value * 100)}%` : `${props.value.toFixed(1)}×`
  return (
    <Box>
      <Typography gutterBottom>
        {props.label}: <b>{shownValue}</b>
      </Typography>
      <Slider
        value={props.value}
        min={props.min}
        max={props.max}
        step={props.step}
        disabled={props.disabled}
        onChange={(_, v) => props.onChange(v as number)}
        aria-label={props.label}
        valueLabelDisplay="auto"
      />
    </Box>
  )
}
