import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import {
  defaultOptions,
  detectFormat,
  findLanguage,
  LANGUAGES,
  type GenerateRequest,
  type GenerateResult,
  type LangDef,
  type OptionValues,
} from './languages.ts'
import { twoColumns } from './layout.ts'
import { LocatedError, OpenTextFileButton } from './parts.tsx'
import { RpcWorker } from './rpc.ts'
import { SAMPLE_JSON, SAMPLE_XML } from './samples.ts'
import { t, tRich } from '../../i18n/index.ts'

// Một worker dùng chung cho mọi trang "sang <ngôn ngữ>": bộ sinh mã nặng, chỉ tải khi có dữ liệu đầu tiên.
const engine = new RpcWorker<GenerateRequest, GenerateResult>(
  () => new Worker(new URL('./quicktype.worker.ts', import.meta.url), { type: 'module' }),
)
let engineLoaded = false

/** Worker không dịch được: đổi mã lỗi nó trả về thành câu thông báo theo ngôn ngữ đang dùng. */
function localize(r: GenerateResult): GenerateResult {
  if (r.ok) return r
  const { message } = r
  switch (r.code) {
    case 'xml-invalid':
      return { ...r, message: t('XML không hợp lệ: {message}', { message }) }
    case 'xml-empty':
      return { ...r, message: t('XML không có dữ liệu để suy ra kiểu.') }
    case 'json-invalid':
      return { ...r, message: t('JSON không hợp lệ: {message}', { message }) }
    case 'generate-failed':
      return { ...r, message: t('Không sinh được mã: {message}', { message }) }
    default:
      return r
  }
}

function rendererOptions(lang: LangDef, values: OptionValues, justTypes: boolean): Record<string, string> {
  const out: Record<string, string> = {}
  for (const option of lang.options) {
    const value = values[option.name] ?? option.default
    if (typeof value === 'boolean') out[option.name] = String(value)
    else if (value.trim() !== '') out[option.name] = value.trim()
  }
  if (lang.justTypes) out['just-types'] = String(justTypes)
  // Go: "chỉ sinh kiểu" mặc định bỏ luôn dòng package; dùng biến thể giữ lại package
  if (lang.id === 'go' && justTypes) out['just-types-and-package'] = 'true'
  return out
}

interface Props {
  /** Trang riêng cho một ngôn ngữ (vd "JSON sang Java"): chọn sẵn ngôn ngữ đó */
  preset?: string
}

export default function DataToClassPage({ preset }: Props) {
  const [params, setParams] = useSearchParams()
  const [langId, setLangId] = useState(
    () => (findLanguage(preset) ?? findLanguage(params.get('lang')) ?? LANGUAGES[0]).id,
  )
  const lang = findLanguage(langId) ?? LANGUAGES[0]
  const presetLang = findLanguage(preset)

  const [optionsByLang, setOptionsByLang] = useState<Record<string, OptionValues>>({})
  const [typeName, setTypeName] = useState('Root')
  const [justTypes, setJustTypes] = useState(true)
  const [inferSpecial, setInferSpecial] = useState(true)
  const [input, setInput] = useState('')
  const [firstLoad, setFirstLoad] = useState(false)
  // Kết quả gắn với đúng bộ đầu vào đã sinh ra nó; khác khoá hiện tại nghĩa là đang chờ kết quả mới
  const [settled, setSettled] = useState<{ key: string; result: GenerateResult } | null>(null)
  const seq = useRef(0)

  const values = optionsByLang[lang.id] ?? defaultOptions(lang)
  const setOption = (name: string, value: string | boolean) =>
    setOptionsByLang((all) => ({ ...all, [lang.id]: { ...(all[lang.id] ?? defaultOptions(lang)), [name]: value } }))

  const format = detectFormat(input)
  const optionsKey = JSON.stringify(rendererOptions(lang, values, justTypes))

  const active = input.trim() !== ''
  const requestKey = JSON.stringify([input, langId, typeName, optionsKey, inferSpecial])
  const busy = active && settled?.key !== requestKey
  const result = active ? (settled?.result ?? null) : null

  useEffect(() => {
    const id = ++seq.current
    if (input.trim() === '') return
    const timer = setTimeout(() => {
      if (!engineLoaded) setFirstLoad(true)
      engine
        .call({
          source: input,
          format: detectFormat(input),
          lang: langId,
          typeName: typeName.trim() || 'Root',
          rendererOptions: JSON.parse(optionsKey) as Record<string, string>,
          inferSpecial,
        })
        .then(
          (r): GenerateResult => localize(r),
          (e: unknown): GenerateResult => ({ ok: false, message: e instanceof Error ? e.message : String(e) }),
        )
        .then((r) => {
          engineLoaded = true
          if (id !== seq.current) return
          setFirstLoad(false)
          setSettled({ key: requestKey, result: r })
        })
    }, 300)
    return () => clearTimeout(timer)
  }, [input, langId, typeName, optionsKey, inferSpecial, requestKey])

  const changeLang = (id: string) => {
    setLangId(id)
    // Trang chung: ghi ngôn ngữ lên đường dẫn để chia sẻ/đánh dấu được
    if (!preset) setParams({ lang: id }, { replace: true })
  }

  const code = result?.ok ? result.code : ''
  const title = presetLang
    ? t('JSON sang {language}', { language: presetLang.label })
    : t('Dữ liệu sang lớp (Data to Class)')

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={title}
        description={t('Dán JSON hoặc XML mẫu để sinh khai báo kiểu/lớp cho 19 ngôn ngữ: tách kiểu lồng nhau, gộp phần tử mảng, tự nhận trường tuỳ chọn và null.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              select
              size="small"
              label={t('Ngôn ngữ đích')}
              value={lang.id}
              onChange={(e) => changeLang(e.target.value)}
              sx={{ minWidth: 220 }}
            >
              {LANGUAGES.map((l) => (
                <MenuItem key={l.id} value={l.id}>
                  {l.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label={t('Tên kiểu gốc')}
              value={typeName}
              onChange={(e) => setTypeName(e.target.value)}
              sx={{ width: 180 }}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={lang.justTypes && justTypes}
                  disabled={!lang.justTypes}
                  onChange={(e) => setJustTypes(e.target.checked)}
                />
              }
              label={t('Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)')}
            />
            <FormControlLabel
              control={<Switch checked={inferSpecial} onChange={(e) => setInferSpecial(e.target.checked)} />}
              label={t('Tự nhận enum, ngày giờ, UUID, map')}
            />
          </Stack>

          {!lang.justTypes && (
            <Typography variant="body2" color="text.secondary">
              {t('{language} không có chế độ “chỉ sinh kiểu” — mã sinh ra theo dạng mặc định của ngôn ngữ này.', {
                language: lang.label,
              })}
            </Typography>
          )}

          {lang.options.length > 0 && lang.justTypes && justTypes && (
            <Typography variant="body2" color="text.secondary">
              {t(
                'Đang bật “Chỉ sinh kiểu”: các tuỳ chọn về thư viện JSON, package hay namespace có thể không hiện trong kết quả — tắt đi để sinh mã đầy đủ.',
              )}
            </Typography>
          )}

          {lang.options.length > 0 && (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              {lang.options.map((option) => {
                const value = values[option.name] ?? option.default
                if (option.kind === 'bool') {
                  return (
                    <FormControlLabel
                      key={option.name}
                      control={
                        <Switch checked={value === true} onChange={(e) => setOption(option.name, e.target.checked)} />
                      }
                      label={option.label}
                    />
                  )
                }
                if (option.kind === 'enum') {
                  return (
                    <TextField
                      key={option.name}
                      select
                      size="small"
                      label={option.label}
                      value={String(value)}
                      onChange={(e) => setOption(option.name, e.target.value)}
                      sx={{ minWidth: 200 }}
                    >
                      {option.values.map((v) => (
                        <MenuItem key={v.value} value={v.value}>
                          {v.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )
                }
                return (
                  <TextField
                    key={option.name}
                    size="small"
                    label={option.label}
                    value={String(value)}
                    onChange={(e) => setOption(option.name, e.target.value)}
                    sx={{ width: 220 }}
                  />
                )
              })}
            </Stack>
          )}
        </Stack>
      </Paper>

      <Box sx={{ minHeight: 4 }}>
        {busy && <LinearProgress aria-label={t('Đang sinh mã')} />}
        {busy && firstLoad && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t('Đang tải bộ sinh mã (chỉ lần đầu, khoảng 1 MB)…')}
          </Typography>
        )}
      </Box>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Button size="small" variant="outlined" onClick={() => setInput(SAMPLE_JSON)}>
          {t('Mẫu JSON')}
        </Button>
        <Button size="small" variant="outlined" onClick={() => setInput(SAMPLE_XML)}>
          {t('Mẫu XML')}
        </Button>
        <OpenTextFileButton accept=".json,.xml,.txt,application/json,text/xml,application/xml" onText={setInput} />
        {active && (
          <Chip size="small" variant="outlined" label={format === 'xml' ? t('Nhận dạng: XML') : t('Nhận dạng: JSON')} />
        )}
      </Stack>

      <Box sx={twoColumns}>
        <CodeField
          label={t('JSON hoặc XML đầu vào')}
          value={input}
          onChange={setInput}
          placeholder={t('Dán JSON hoặc XML vào đây, vd {example}', { example: '{"id": 1, "name": "An"}' })}
          minRows={16}
          maxRows={28}
          noWrap
        />
        <CodeField
          label={t('Mã {language}', { language: lang.label })}
          value={code}
          minRows={16}
          maxRows={28}
          noWrap
          actions={
            <Button
              size="small"
              disabled={!code}
              onClick={() => downloadText(code, `${typeName.trim() || 'Root'}.${lang.ext}`)}
            >
              {t('Tải về')}
            </Button>
          }
        />
      </Box>

      {result && !result.ok && <LocatedError message={result.message} line={result.line} column={result.column} />}

      {format === 'xml' && input.trim() !== '' && (
        <Alert severity="info">
          {tRich(
            'XML được đổi sang JSON trước khi sinh mã: thuộc tính và thẻ con thành trường, nội dung chữ lẫn với thuộc tính thành trường <code>text</code>, thẻ lặp lại thành mảng. Thẻ chỉ xuất hiện một lần trong mẫu sẽ được hiểu là một đối tượng đơn chứ không phải mảng.',
            { code: (c) => <code>{c}</code> },
          )}
        </Alert>
      )}
    </Stack>
  )
}
