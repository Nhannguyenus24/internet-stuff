import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import ToolHeader from '../../components/ToolHeader.tsx'
import { escapeText, unescapeText, type EscapeLang } from './escape.ts'
import { IoPanel } from './parts.tsx'
import { t } from '../../i18n/index.ts'

const SAMPLE_TEXT = `Tên: "Nguyễn Văn A" & <b>O'Brien</b>\nĐường dẫn: C:\\tmp\\a.txt\tGiá: 5 > 3 😀`

const LANGS: { id: EscapeLang; label: string; note: string; canNonAscii: boolean }[] = [
  { id: 'html', label: 'HTML', note: t('Thoát & < > " \' thành thực thể. Khi giải mã, hiểu cả thực thể có tên (&nbsp; &eacute;…) và dạng số (&#233; &#xE9;).'), canNonAscii: true },
  { id: 'xml', label: 'XML', note: t('Thoát năm ký tự đặc biệt của XML: &amp; &lt; &gt; &quot; &apos;. Khi giải mã chỉ nhận năm thực thể này và dạng số.'), canNonAscii: true },
  { id: 'javascript', label: 'JavaScript', note: t('Cho chuỗi JS: \\n \\t \\" \\\' \\\\ \\xNN \\uXXXX. Khi giải mã hiểu thêm \\u{1F600} và nối dòng.'), canNonAscii: true },
  { id: 'java', label: 'Java', note: t('Cho chuỗi Java: \\n \\t \\" \\\\ và \\uXXXX (emoji thành một cặp thay thế). Khi giải mã hiểu thêm bát phân \\101 và \\s.'), canNonAscii: true },
  { id: 'csharp', label: 'C# / .NET', note: t('Cho chuỗi C# thường (không phải @"…"): \\n \\t \\0 \\a \\" \\\\ \\uXXXX. Khi giải mã hiểu thêm \\xH…, \\UXXXXXXXX.'), canNonAscii: true },
  { id: 'json', label: 'JSON', note: t('Nội dung bên trong cặp nháy của một chuỗi JSON: \\" \\\\ \\n \\uXXXX. Khi giải mã có thể dán kèm cả cặp nháy.'), canNonAscii: true },
  { id: 'csv', label: 'CSV', note: t('Coi toàn bộ văn bản là MỘT ô: bọc trong nháy kép nếu có dấu phẩy, nháy kép hoặc xuống dòng; nháy kép bên trong viết đôi.'), canNonAscii: false },
  { id: 'sql', label: 'SQL', note: t("Viết đôi dấu nháy đơn (' → '') theo chuẩn SQL."), canNonAscii: false },
]

type Direction = 'escape' | 'unescape'

export default function EscapePage() {
  const [langId, setLangId] = useState<EscapeLang>('html')
  const [direction, setDirection] = useState<Direction>('escape')
  const [nonAscii, setNonAscii] = useState(false)
  const [input, setInput] = useState('')
  const lang = LANGS.find((l) => l.id === langId) ?? LANGS[0]

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' }
    try {
      return {
        output: direction === 'escape' ? escapeText(input, langId, { nonAscii }) : unescapeText(input, langId),
        error: '',
      }
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [input, langId, direction, nonAscii])

  const sample = direction === 'escape' ? SAMPLE_TEXT : escapeText(SAMPLE_TEXT, langId, { nonAscii: false })

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Escape / Unescape')}
        description={t('Thoát và giải thoát ký tự đặc biệt cho HTML, XML, JavaScript, Java, C#, JSON, CSV và SQL.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={1.5}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={langId}
            aria-label={t('Ngôn ngữ')}
            onChange={(_, v: EscapeLang | null) => v && setLangId(v)}
            sx={{ flexWrap: 'wrap' }}
          >
            {LANGS.map((l) => (
              <ToggleButton key={l.id} value={l.id} sx={{ px: 2 }}>
                {l.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup
              exclusive
              color="primary"
              size="small"
              value={direction}
              aria-label={t('Chiều chuyển đổi')}
              onChange={(_, v: Direction | null) => v && setDirection(v)}
            >
              <ToggleButton value="escape" sx={{ px: 2 }}>{t('Escape')}</ToggleButton>
              <ToggleButton value="unescape" sx={{ px: 2 }}>{t('Unescape')}</ToggleButton>
            </ToggleButtonGroup>
            <Button
              size="small"
              startIcon={<SwapHorizIcon />}
              disabled={!output}
              onClick={() => {
                setInput(output)
                setDirection(direction === 'escape' ? 'unescape' : 'escape')
              }}
            >
              {t('Đảo chiều với kết quả')}
            </Button>
            {lang.canNonAscii && direction === 'escape' && (
              <FormControlLabel
                control={<Switch checked={nonAscii} onChange={(e) => setNonAscii(e.target.checked)} />}
                label={t('Thoát cả ký tự có dấu / emoji')}
              />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {lang.note}
          </Typography>
          {langId === 'sql' && (
            <Alert severity="warning">
              {t('Viết đôi dấu nháy chỉ là cách viết chuỗi, không phải cách chống SQL injection. Trong ứng dụng thật hãy dùng truy vấn có tham số (prepared statement) — đừng tự ghép chuỗi vào câu SQL.')}
            </Alert>
          )}
        </Stack>
      </Paper>

      <IoPanel
        input={input}
        onInput={setInput}
        output={output}
        inputLabel={direction === 'escape' ? t('Văn bản gốc') : t('Chuỗi {lang} đã thoát', { lang: lang.label })}
        outputLabel={direction === 'escape' ? t('Đã thoát cho {lang}', { lang: lang.label }) : t('Văn bản gốc')}
        placeholder={t('Nhập hoặc dán văn bản…')}
        sample={sample}
        rows={10}
        error={error || undefined}
      />
    </Stack>
  )
}
