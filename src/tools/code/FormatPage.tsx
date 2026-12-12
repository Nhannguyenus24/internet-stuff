import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import {
  formatCode,
  LANGUAGE_BY_ID,
  LANGUAGES,
  toFormatError,
  type FormatError,
  type FormatLanguage,
  type FormatOptions,
} from './languages.ts'
import { CodeBlock, IoPanel } from './parts.tsx'
import { byteLength } from './util.ts'
import { locale, t, tRich } from '../../i18n/index.ts'

/** Các đường dẫn tắt /code/format/<lang> đăng ký trong index.tsx */
const PATH_LANG = /^\/code\/format\/([a-z0-9-]+)$/

export default function FormatPage() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const fromPath = PATH_LANG.exec(pathname)?.[1]
  const requested = fromPath ?? params.get('lang') ?? ''
  const initial = LANGUAGE_BY_ID.has(requested) ? requested : 'javascript'
  // key: đổi route tắt (XML Formatter → CSS Formatter) thì dựng lại với ngôn ngữ mới
  return <Formatter key={`${pathname}|${initial}`} initialLang={initial} pinned={Boolean(fromPath)} />
}

function Formatter({ initialLang, pinned }: { initialLang: string; pinned: boolean }) {
  const navigate = useNavigate()
  const first = LANGUAGE_BY_ID.get(initialLang) ?? LANGUAGES[0]
  const [lang, setLang] = useState<FormatLanguage>(first)
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState<FormatError | null>(null)
  const [busy, setBusy] = useState(false)
  const [options, setOptions] = useState<FormatOptions>({
    tabWidth: 2,
    useTabs: false,
    printWidth: 80,
    singleQuote: false,
    semi: true,
    keepWhitespace: first.whitespace?.defaultStrict ?? false,
  })
  const runRef = useRef(0)

  useEffect(() => {
    const run = ++runRef.current
    const empty = !input.trim()
    const timer = setTimeout(() => {
      if (empty) {
        setOutput('')
        setError(null)
        setBusy(false)
        return
      }
      setBusy(true)
      formatCode(input, lang, options)
        .then((text) => {
          if (run !== runRef.current) return
          setOutput(text)
          setError(null)
        })
        .catch((e: unknown) => {
          if (run !== runRef.current) return
          setOutput('')
          setError(toFormatError(e))
        })
        .finally(() => {
          if (run === runRef.current) setBusy(false)
        })
    }, empty ? 0 : 250)
    return () => clearTimeout(timer)
  }, [input, lang, options])

  const set = (p: Partial<FormatOptions>) => setOptions((o) => ({ ...o, ...p }))
  const indent = options.useTabs ? 'tab' : String(options.tabWidth)
  const title = pinned ? t('{lang} Formatter', { lang: lang.label.replace(/ \(.*\)$/, '') }) : t('Code Formatter')
  const sorted = useMemo(() => [...LANGUAGES].sort((a, b) => a.group.localeCompare(b.group, locale())), [])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={title}
        description={t('Làm đẹp mã nguồn bằng Prettier: thụt lề, xuống dòng, dấu nháy thống nhất. Chọn ngôn ngữ, dán mã, kết quả hiện ngay.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Autocomplete
            disableClearable
            options={sorted}
            groupBy={(o) => o.group}
            getOptionLabel={(o) => o.label}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            value={lang}
            onChange={(_, v) => {
              setLang(v)
              set({ keepWhitespace: v.whitespace?.defaultStrict ?? false })
              // Đang ở route tắt mà đổi ngôn ngữ → về trang chung để tiêu đề không sai
              if (pinned) navigate(`/code/format?lang=${v.id}`, { replace: true })
            }}
            sx={{ width: { xs: '100%', sm: 280 } }}
            renderInput={(p) => <TextField {...p} label={t('Ngôn ngữ')} size="small" />}
          />
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {t('Thụt lề')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={indent}
              aria-label={t('Thụt lề')}
              onChange={(_, v: string | null) => {
                if (!v) return
                if (v === 'tab') set({ useTabs: true })
                else set({ useTabs: false, tabWidth: Number(v) })
              }}
            >
              <ToggleButton value="2">2</ToggleButton>
              <ToggleButton value="3">3</ToggleButton>
              <ToggleButton value="4">4</ToggleButton>
              <ToggleButton value="tab">Tab</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <TextField
            label={t('Độ rộng dòng')}
            size="small"
            value={options.printWidth}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ''))
              set({ printWidth: Math.min(400, Math.max(0, n)) })
            }}
            onBlur={() => set({ printWidth: Math.max(20, options.printWidth) })}
            sx={{ width: 140 }}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          {lang.whitespace && (
            <FormControlLabel
              control={<Switch checked={options.keepWhitespace} onChange={(e) => set({ keepWhitespace: e.target.checked })} />}
              label={t('Giữ khoảng trắng có nghĩa')}
            />
          )}
          {lang.jsLike && (
            <>
              <FormControlLabel
                control={<Switch checked={options.singleQuote} onChange={(e) => set({ singleQuote: e.target.checked })} />}
                label={t('Nháy đơn')}
              />
              <FormControlLabel
                control={<Switch checked={options.semi} onChange={(e) => set({ semi: e.target.checked })} />}
                label={t('Chấm phẩy')}
              />
            </>
          )}
        </Stack>
      </Paper>

      {lang.whitespace && (
        <Typography variant="body2" color="text.secondary">
          {options.keepWhitespace
            ? t('Đang giữ khoảng trắng giữa các thẻ đúng như hiển thị, nên có chỗ dấu ">" bị đẩy xuống dòng. Tắt đi để kết quả gọn hơn.')
            : t('Đang cho phép xuống dòng tự do giữa các thẻ — gọn, dễ đọc, nhưng có thể thêm/bớt khoảng trắng quanh văn bản nội dòng.')}
        </Typography>
      )}

      <Box sx={{ height: 4 }}>{busy && <LinearProgress />}</Box>

      <IoPanel
        input={input}
        onInput={setInput}
        output={output}
        inputLabel={t('Mã {lang}', { lang: lang.label })}
        outputLabel={t('Đã định dạng')}
        placeholder={t('Dán mã {lang} vào đây…', { lang: lang.label })}
        sample={lang.sample}
        downloadName={`formatted.${lang.ext}`}
        noWrap
        error={
          error && (
            <Stack spacing={1}>
              <span>
                {error.line
                  ? tRich('<b>Lỗi cú pháp ở dòng {line}, cột {column}:</b> {message}', {
                      b: (c) => <b>{c}</b>,
                      line: error.line,
                      column: error.column ?? 1,
                      message: error.message,
                    })
                  : tRich('<b>Lỗi cú pháp:</b> {message}', { b: (c) => <b>{c}</b>, message: error.message })}
              </span>
              {error.frame && <CodeBlock>{error.frame}</CodeBlock>}
            </Stack>
          )
        }
        footer={
          output
            ? t('{before} → {after} · {lines} dòng', {
                before: formatBytes(byteLength(input)),
                after: formatBytes(byteLength(output)),
                lines: output.split('\n').length - 1,
              })
            : undefined
        }
      />
    </Stack>
  )
}
