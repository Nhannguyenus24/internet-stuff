import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { minifyCode, MinifyError, type MinifyLang, type MinifyOptions } from './minify.ts'
import { IoPanel } from './parts.tsx'
import { byteLength } from './util.ts'
import { t, tRich } from '../../i18n/index.ts'

const LANGS: { id: MinifyLang; label: string; ext: string; note: string; sample: string }[] = [
  {
    id: 'javascript',
    label: 'JavaScript',
    ext: 'min.js',
    note: t('Dùng Terser: bỏ khoảng trắng và chú thích, rút gọn biểu thức, đổi tên biến cục bộ (tắt được).'),
    sample: `// Tính tổng các số chẵn\nfunction tongChan(danhSach) {\n  let tong = 0;\n  for (const so of danhSach) {\n    if (so % 2 === 0) {\n      tong += so;\n    }\n  }\n  return tong;\n}\n\nconsole.log(tongChan([1, 2, 3, 4, 5, 6]));\n`,
  },
  {
    id: 'css',
    label: 'CSS',
    ext: 'min.css',
    note: t('Dùng CSSO: bỏ khoảng trắng, chú thích, gộp các khai báo và bộ chọn trùng nhau.'),
    sample: `/* Nút bấm */\n.nut {\n  color: #ffffff;\n  background-color: #1b5fa8;\n  margin: 0px 0px 0px 0px;\n}\n\n.nut:hover {\n  background-color: #134a86;\n}\n\n.the {\n  color: #ffffff;\n}\n`,
  },
  {
    id: 'html',
    label: 'HTML',
    ext: 'min.html',
    note: t('Rút gọn thận trọng: gộp khoảng trắng, bỏ khoảng trắng quanh thẻ khối và chú thích (giữ chú thích điều kiện). Nội dung <script>, <style>, <pre>, <textarea> giữ nguyên từng ký tự.'),
    sample: `<!doctype html>\n<html lang="vi">\n  <head>\n    <meta charset="utf-8">\n    <title>Trang mẫu</title>\n    <!-- chú thích sẽ bị bỏ -->\n  </head>\n  <body>\n    <h1>  Xin   chào  </h1>\n    <p>\n      Một <b>đoạn</b> văn\n      có nhiều   khoảng trắng.\n    </p>\n    <pre>\n  giữ   nguyên\n    </pre>\n    <script>\n      if (1 < 2) { document.title = "a  b"; }\n    </script>\n  </body>\n</html>\n`,
  },
  {
    id: 'xml',
    label: 'XML',
    ext: 'min.xml',
    note: t('Bỏ khoảng trắng giữa các thẻ và chú thích; văn bản có nội dung và CDATA giữ nguyên. XML sai cú pháp sẽ bị từ chối.'),
    sample: `<?xml version="1.0" encoding="UTF-8"?>\n<!-- danh sách -->\n<thu-vien>\n  <sach id="1"   nam="2020">\n    <ten>Dế Mèn phiêu lưu ký</ten>\n    <mo-ta><![CDATA[  giữ <nguyên>  ]]></mo-ta>\n  </sach>\n  <sach id="2" />\n</thu-vien>\n`,
  },
  {
    id: 'json',
    label: 'JSON',
    ext: 'min.json',
    note: t('Bỏ mọi khoảng trắng ngoài chuỗi; các con số được giữ nguyên từng chữ số.'),
    sample: `{\n  "ten": "Nguyễn Văn A",\n  "so_lon": 12345678901234567890,\n  "gia": 1.50,\n  "tags": [ "a b", "c" ]\n}\n`,
  },
]

export default function MinifyPage() {
  const [langId, setLangId] = useState<MinifyLang>('javascript')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [options, setOptions] = useState<MinifyOptions>({ mangle: true, removeComments: true })
  const runRef = useRef(0)
  const lang = LANGS.find((l) => l.id === langId) ?? LANGS[0]

  useEffect(() => {
    const run = ++runRef.current
    const empty = !input.trim()
    const timer = setTimeout(() => {
      if (empty) {
        setOutput('')
        setError('')
        setBusy(false)
        return
      }
      setBusy(true)
      minifyCode(input, langId, options)
        .then((text) => {
          if (run !== runRef.current) return
          setOutput(text)
          setError('')
        })
        .catch((e: unknown) => {
          if (run !== runRef.current) return
          setOutput('')
          const message = e instanceof Error ? e.message : String(e)
          setError(
            e instanceof MinifyError && e.line
              ? e.column
                ? t('{message} (dòng {line}, cột {column})', { message, line: e.line, column: e.column })
                : t('{message} (dòng {line})', { message, line: e.line })
              : message,
          )
        })
        .finally(() => {
          if (run === runRef.current) setBusy(false)
        })
    }, empty ? 0 : 250)
    return () => clearTimeout(timer)
  }, [input, langId, options])

  const before = byteLength(input)
  const after = byteLength(output)
  const saved = before > 0 && output ? Math.round((1 - after / before) * 100) : 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Rút gọn mã (Minify)')}
        description={t('Thu nhỏ JavaScript, CSS, HTML, XML và JSON để tải nhanh hơn — xem ngay dung lượng trước và sau.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={1.5}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={langId}
            aria-label={t('Ngôn ngữ')}
            onChange={(_, v: MinifyLang | null) => v && setLangId(v)}
            sx={{ flexWrap: 'wrap' }}
          >
            {LANGS.map((l) => (
              <ToggleButton key={l.id} value={l.id} sx={{ px: 2 }}>
                {l.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Typography variant="body2" color="text.secondary">
            {lang.note}
          </Typography>
          {langId === 'javascript' && (
            <FormControlLabel
              control={<Switch checked={options.mangle} onChange={(e) => setOptions((o) => ({ ...o, mangle: e.target.checked }))} />}
              label={t('Đổi tên biến cho ngắn')}
            />
          )}
          {(langId === 'html' || langId === 'xml') && (
            <FormControlLabel
              control={
                <Switch
                  checked={options.removeComments}
                  onChange={(e) => setOptions((o) => ({ ...o, removeComments: e.target.checked }))}
                />
              }
              label={t('Bỏ chú thích')}
            />
          )}
        </Stack>
      </Paper>

      <Box sx={{ height: 4 }}>{busy && <LinearProgress />}</Box>

      <IoPanel
        input={input}
        onInput={setInput}
        output={output}
        inputLabel={t('Mã {lang}', { lang: lang.label })}
        outputLabel={t('Đã rút gọn')}
        placeholder={t('Dán mã {lang} vào đây…', { lang: lang.label })}
        sample={lang.sample}
        downloadName={`output.${lang.ext}`}
        error={error || undefined}
        footer={
          output
            ? saved > 0
              ? tRich('{before} → <b>{after}</b> · nhỏ hơn {saved}%', {
                  b: (c) => <b>{c}</b>,
                  before: formatBytes(before),
                  after: formatBytes(after),
                  saved,
                })
              : tRich('{before} → <b>{after}</b> · không nhỏ hơn được', {
                  b: (c) => <b>{c}</b>,
                  before: formatBytes(before),
                  after: formatBytes(after),
                })
            : undefined
        }
      />
    </Stack>
  )
}
