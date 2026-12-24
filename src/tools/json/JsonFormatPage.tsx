import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import BuildIcon from '@mui/icons-material/Build'
import CopyButton from '../../components/CopyButton.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { convert, TARGETS, type ConvertTarget } from './convert.ts'
import Editor from './Editor.tsx'
import { EDITOR_LIMIT, jumpTo, paneSx, twoColumns } from './helpers.ts'
import { byteLength, parse, print, SAMPLE, stats } from './lib.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'
import { repair, type RepairResult } from './repair.ts'
import { canShare, decodeShare, encodeShare } from './share.ts'
import { trackResult } from '../../lib/analytics.ts'
import { basePath, locale, t } from '../../i18n/index.ts'

const TreeView = lazy(() => import('./TreeView.tsx'))
const GraphView = lazy(() => import('./GraphView.tsx'))

type Action = 'format' | 'minify' | ConvertTarget
type View = 'text' | 'tree' | 'graph'

const INDENTS = { '2': '  ', '3': '   ', '4': '    ', tab: '\t' } as const
type IndentId = keyof typeof INDENTS

const STORE_KEY = 'internet-stuff-json-input'
const REMEMBER_KEY = 'internet-stuff-json-remember'
/** Không lưu tài liệu lớn hơn mức này vào localStorage (trình duyệt chỉ cho khoảng 5 MB cho cả trang) */
const STORE_LIMIT = 500_000
const URL_LIMIT = 20 * 1024 * 1024
/** Văn bản kết quả dài hơn mức này chỉ hiện phần đầu */
const OUTPUT_PREVIEW = 400_000

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
    } catch {
      // đầy bộ nhớ hoặc bị chặn — bỏ qua
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(key)
    } catch {
      // bỏ qua
    }
  },
}

function httpUrl(text: string): URL | null {
  try {
    const u = new URL(text.trim())
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null
  } catch {
    return null
  }
}

async function fetchText(url: URL): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  } catch {
    throw new Error(
      t('Trình duyệt không đọc được địa chỉ này. Thường là do máy chủ đó không cho phép trang web khác lấy dữ liệu (CORS), hoặc địa chỉ sai, hoặc mất mạng. Cách khác: mở địa chỉ trong tab mới, lưu thành file rồi dùng "Mở file".'),
    )
  }
  if (!res.ok) throw new Error(
      t('Máy chủ trả về lỗi {status}.', { status: res.statusText ? `${res.status} (${res.statusText})` : res.status }),
    )
  if (Number(res.headers.get('content-length')) > URL_LIMIT) throw new Error(t('Dữ liệu ở địa chỉ này lớn hơn 20 MB.'))
  const text = await res.text()
  if (text.length > URL_LIMIT) throw new Error(t('Dữ liệu ở địa chỉ này lớn hơn 20 MB.'))
  return text
}

/** In riêng phần kết quả qua một iframe ẩn, không in cả trang app. */
function printText(text: string) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.dataset.jsonPrint = ''
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  const win = frame.contentWindow
  if (!doc || !win) {
    frame.remove()
    return
  }
  doc.title = 'JSON'
  const pre = doc.createElement('pre')
  pre.style.cssText = 'font:11pt/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:0'
  pre.textContent = text
  doc.body.appendChild(pre)
  const cleanup = () => frame.remove()
  win.addEventListener('afterprint', cleanup)
  setTimeout(cleanup, 60_000)
  win.print()
}

export default function JsonFormatPage() {
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const [remember, setRemember] = useState(() => store.get(REMEMBER_KEY) !== '0')
  const [input, setInput] = useState(() => (store.get(REMEMBER_KEY) !== '0' ? (store.get(STORE_KEY) ?? '') : ''))
  const [stored, setStored] = useState(() => store.get(STORE_KEY) !== null)
  const [applied, setApplied] = useState(input)
  const [action, setAction] = useState<Action>('format')
  const [indent, setIndent] = useState<IndentId>('2')
  const [sortKeys, setSortKeys] = useState(false)
  const [auto, setAuto] = useState(true)
  const [view, setView] = useState<View>('text')
  const [validated, setValidated] = useState<string | null>(null)
  const [fix, setFix] = useState<RepairResult | null>(null)
  const [convertAnchor, setConvertAnchor] = useState<HTMLElement | null>(null)
  const [urlOpen, setUrlOpen] = useState(false)
  const [urlText, setUrlText] = useState('')
  const [urlBusy, setUrlBusy] = useState(false)
  const [urlError, setUrlError] = useState('')
  // Không bao giờ tự tải địa chỉ lạ từ một đường link — chỉ hiện ra để người dùng bấm xác nhận
  const [pendingUrl, setPendingUrl] = useState<string | null>(() => (params.get('d') || hash.startsWith('#d=') ? null : params.get('url')))
  const [notice, setNotice] = useState('')
  const [share, setShare] = useState<{ link: string; error?: string } | null>(null)
  const inputWrap = useRef<HTMLDivElement>(null)

  /** Đặt nội dung mới và áp dụng ngay (không chờ gõ xong). */
  const load = (text: string) => {
    setInput(text)
    setApplied(text)
    setFix(null)
    setValidated(null)
  }

  // Liên kết chia sẻ (#d=…: phần sau # không được gửi tới máy chủ; link cũ dùng ?d=… vẫn mở được) và liên kết nạp từ ?url=…
  // Chạy lại khi # đổi: dán một link chia sẻ khác vào tab đang mở trang này thì trình duyệt không tải lại trang.
  useEffect(() => {
    const data = hash.startsWith('#d=') ? hash.slice(3) : params.get('d')
    const url = params.get('url')
    if (data) {
      decodeShare(data)
        .then((text) => {
          load(text)
          setNotice(t('Đã mở JSON từ liên kết chia sẻ.'))
        })
        .catch(() => setNotice(t('Liên kết chia sẻ bị hỏng hoặc bị cắt cụt nên không mở được.')))
    }
    if (data || url) setParams({}, { replace: true })
  }, [params, setParams, hash])

  // Tự cập nhật: chờ ngừng gõ một chút, tài liệu càng lớn chờ càng lâu
  useEffect(() => {
    if (!auto || input === applied) return
    const timer = setTimeout(() => setApplied(input), input.length > 200_000 ? 700 : 250)
    return () => clearTimeout(timer)
  }, [auto, input, applied])

  // Nhớ nội dung cho lần sau
  useEffect(() => {
    const timer = setTimeout(() => {
      if (remember && input !== '' && input.length <= STORE_LIMIT) {
        store.set(STORE_KEY, input)
        setStored(true)
      } else {
        store.remove(STORE_KEY)
        setStored(false)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [remember, input])

  const toggleRemember = (on: boolean) => {
    setRemember(on)
    store.set(REMEMBER_KEY, on ? '1' : '0')
  }
  const forget = () => {
    toggleRemember(false)
    store.remove(STORE_KEY)
    setStored(false)
  }

  const result = useMemo(() => (applied.trim() === '' ? null : parse(applied)), [applied])
  const needValue = view !== 'text' || (action !== 'format' && action !== 'minify')
  const value = useMemo<{ v: unknown } | null>(() => {
    if (!result?.ok || !needValue) return null
    try {
      return { v: JSON.parse(applied) }
    } catch {
      return null
    }
  }, [result, needValue, applied])

  const output = useMemo(() => {
    if (!result?.ok) return ''
    if (action === 'format') return print(result.ast, INDENTS[indent], sortKeys)
    if (action === 'minify') return print(result.ast, '', false)
    if (!value) return ''
    try {
      return convert(value.v, action, INDENTS[indent])
    } catch (e) {
      return t('Không chuyển được: {error}', { error: e instanceof Error ? e.message : String(e) })
    }
  }, [result, action, indent, sortKeys, value])

  const info = useMemo(
    () => (result?.ok && validated === applied ? stats(result.ast) : null),
    [result, validated, applied],
  )

  const run = (next: Action) => {
    setAction(next)
    setApplied(input)
    setView('text')
    setValidated(null)
  }
  const validate = () => {
    setApplied(input)
    setValidated(input)
  }
  const runFix = () => {
    const r = repair(input)
    setFix(r)
    if (r.ok && r.changes.length > 0) {
      const ast = parse(r.text)
      const fixed = ast.ok ? print(ast.ast, INDENTS[indent], false) : r.text
      setInput(fixed)
      setApplied(fixed)
      setValidated(null)
    } else {
      setApplied(input)
    }
  }

  const loadUrl = async (text: string) => {
    const url = httpUrl(text)
    if (!url) {
      setUrlError(t('Địa chỉ phải bắt đầu bằng http:// hoặc https://'))
      return
    }
    setUrlBusy(true)
    setUrlError('')
    try {
      load(await fetchText(url))
      setUrlOpen(false)
      setPendingUrl(null)
      setNotice(t('Đã tải dữ liệu từ {host}.', { host: url.host }))
    } catch (e) {
      setUrlError(e instanceof Error ? e.message : String(e))
      setUrlOpen(true)
      setUrlText(text)
      setPendingUrl(null)
    } finally {
      setUrlBusy(false)
    }
  }

  const makeShare = async () => {
    try {
      const data = await encodeShare(input)
      const base = `${location.origin}${basePath()}/json/format#d=`
      setShare({ link: base + data })
      trackResult('share')
    } catch (e) {
      setShare({ link: '', error: e instanceof Error ? e.message : String(e) })
    }
  }

  const target = TARGETS.find((item) => item.id === action)
  const outputLabel =
    action === 'format'
      ? t('JSON đã định dạng')
      : action === 'minify'
        ? t('JSON đã thu gọn')
        : t('Kết quả {format}', { format: target?.label ?? '' })
  const fileName = action === 'format' ? 'data.json' : action === 'minify' ? 'data.min.json' : `data.${target?.ext}`
  const mime = target?.mime ?? 'application/json'
  const outputShown = output.length > OUTPUT_PREVIEW ? output.slice(0, OUTPUT_PREVIEW) : output
  const stale = !auto && input !== applied
  const pendingParsed = pendingUrl ? httpUrl(pendingUrl) : null

  return (
    <Stack spacing={2.5}>
      <ToolHeader
        title={t('JSON Formatter')}
        description={t('Trình soạn JSON hai khung: làm đẹp, thu gọn, kiểm tra, sửa lỗi, xem dạng cây hoặc sơ đồ, đổi sang XML / CSV / YAML.')}
        note={t('Xử lý ngay trên máy bạn. Chỉ khi bạn bấm “Tải từ URL” hoặc rê chuột vào một đường dẫn ảnh trong cây thì trình duyệt mới gọi tới địa chỉ đó.')}
      />

      {pendingUrl && (
        <Alert
          severity="warning"
          action={
            <Stack direction="row" spacing={1}>
              <Button color="inherit" disabled={!pendingParsed || urlBusy} onClick={() => loadUrl(pendingUrl)}>
                {t('Tải@@load')}
              </Button>
              <Button color="inherit" onClick={() => setPendingUrl(null)}>
                {t('Bỏ qua')}
              </Button>
            </Stack>
          }
        >
          {t('Liên kết bạn vừa mở muốn tải JSON từ địa chỉ dưới đây. Chỉ bấm “Tải” nếu bạn tin địa chỉ này:')}
          <Box component="div" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere', mt: 0.5 }}>
            {pendingUrl}
          </Box>
          {!pendingParsed && <Box sx={{ mt: 0.5 }}>{t('Đây không phải địa chỉ http/https hợp lệ.')}</Box>}
        </Alert>
      )}
      {notice && (
        <Alert severity="info" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Button variant={action === 'format' ? 'contained' : 'outlined'} onClick={() => run('format')}>
              {t('Định dạng')}
            </Button>
            <Button variant={action === 'minify' ? 'contained' : 'outlined'} onClick={() => run('minify')}>
              {t('Thu gọn')}
            </Button>
            <Button variant="outlined" onClick={validate}>
              {t('Kiểm tra')}
            </Button>
            <Button
              variant={target ? 'contained' : 'outlined'}
              endIcon={<ArrowDropDownIcon />}
              onClick={(e) => setConvertAnchor(e.currentTarget)}
              aria-haspopup="menu"
            >
              {target ? t('Đã chuyển sang {format}', { format: target.label }) : t('Chuyển sang…')}
            </Button>
            <Menu anchorEl={convertAnchor} open={Boolean(convertAnchor)} onClose={() => setConvertAnchor(null)}>
              {TARGETS.map((item) => (
                <MenuItem
                  key={item.id}
                  selected={item.id === action}
                  onClick={() => {
                    setConvertAnchor(null)
                    run(item.id)
                  }}
                >
                  {t('JSON sang {format}', { format: item.label })}
                </MenuItem>
              ))}
            </Menu>
            <Button variant="outlined" color="secondary" startIcon={<BuildIcon />} disabled={!input.trim()} onClick={runFix}>
              {t('Sửa JSON')}
            </Button>
          </Stack>
          <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="body2" color="text.secondary">
              {t('Thụt lề')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              value={indent}
              onChange={(_, v: IndentId | null) => v && setIndent(v)}
              aria-label={t('Kiểu thụt lề')}
            >
              <ToggleButton value="2">{t('2 dấu cách')}</ToggleButton>
              <ToggleButton value="3">3</ToggleButton>
              <ToggleButton value="4">4</ToggleButton>
              <ToggleButton value="tab">{t('Tab')}</ToggleButton>
            </ToggleButtonGroup>
            <FormControlLabel
              control={<Switch checked={auto} onChange={(e) => setAuto(e.target.checked)} />}
              label={t('Tự cập nhật')}
            />
            <FormControlLabel
              control={<Switch checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />}
              label={t('Sắp xếp khoá A→Z')}
            />
            <FormControlLabel
              control={<Switch checked={remember} onChange={(e) => toggleRemember(e.target.checked)} />}
              label={t('Nhớ nội dung cho lần sau')}
            />
            {stored && (
              <Button size="small" color="inherit" onClick={forget}>
                {t('Xoá dữ liệu đã lưu')}
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      {fix && (
        <Alert severity={fix.ok ? (fix.changes.length ? 'success' : 'info') : 'error'} onClose={() => setFix(null)}>
          {!fix.ok && fix.error}
          {fix.ok && fix.changes.length === 0 && t('JSON này đã hợp lệ, không cần sửa gì.')}
          {fix.ok && fix.changes.length > 0 && (
            <>
              <Typography sx={{ fontWeight: 700 }}>{t('Đã sửa và thay vào ô đầu vào:')}</Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {fix.changes.map((c) => (
                  <li key={c.label}>
                    {c.count > 1 ? t('{label} ({count} chỗ)', { label: c.label, count: c.count }) : c.label}
                  </li>
                ))}
              </Box>
              {t('Máy chỉ đoán ý bạn — hãy xem lại kết quả trước khi dùng.')}
            </>
          )}
        </Alert>
      )}

      <Box sx={twoColumns}>
        <Editor
          wrapperRef={inputWrap}
          label={t('JSON đầu vào')}
          value={input}
          onChange={setInput}
          onDiscard={() => load('')}
          placeholder={t('Dán JSON vào đây, vd {"a": 1}')}
          error={result?.ok === false}
          actions={
            <>
              <Button size="small" onClick={() => load(SAMPLE)}>
                {t('Dán mẫu')}
              </Button>
              <OpenFileButton accept=".json,.json5,.txt,.geojson,application/json,text/plain" onText={(text) => load(text)} />
              <Button
                size="small"
                onClick={() => {
                  setUrlError('')
                  setUrlOpen(true)
                }}
              >
                {t('Tải từ URL')}
              </Button>
              <Button size="small" color="inherit" disabled={!input} onClick={() => load('')}>
                {t('Xoá')}
              </Button>
            </>
          }
        />

        <Box sx={{ minWidth: 0 }}>
          <FieldHeader
            label={
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  color="primary"
                  value={view}
                  onChange={(_, v: View | null) => v && setView(v)}
                  aria-label={t('Cách xem kết quả')}
                >
                  <ToggleButton value="text">{t('Văn bản')}</ToggleButton>
                  <ToggleButton value="tree">{t('Cây')}</ToggleButton>
                  <ToggleButton value="graph">{t('Sơ đồ')}</ToggleButton>
                </ToggleButtonGroup>
            }
          >
            <Button size="small" disabled={!output} onClick={() => downloadText(output, fileName, mime)}>
              {t('Tải về')}
            </Button>
            <Button size="small" disabled={!output} onClick={() => printText(output)}>
              {t('In')}
            </Button>
            <Button size="small" disabled={!input.trim() || !canShare} onClick={makeShare}>
              {t('Chia sẻ')}
            </Button>
            <CopyButton text={output} />
          </FieldHeader>
          {view === 'text' ? (
            <Editor label={outputLabel} value={outputShown} header={null} />
          ) : (
            <Box sx={{ ...paneSx, overflow: 'hidden' }}>
              {value ? (
                <Suspense fallback={<LinearProgress />}>
                  {view === 'tree' ? <TreeView value={value.v} /> : <GraphView value={value.v} />}
                </Suspense>
              ) : (
                <Typography color="text.secondary" sx={{ p: 2 }}>
                  {result?.ok === false ? t('JSON đang có lỗi nên chưa vẽ được.') : t('Chưa có dữ liệu để hiển thị.')}
                </Typography>
              )}
            </Box>
          )}
          {view === 'text' && output.length > OUTPUT_PREVIEW && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('Kết quả dài {size} — chỉ hiện phần đầu. Nút Chép, Tải về, In vẫn dùng toàn bộ.', {
                size: formatBytes(byteLength(output)),
              })}
            </Typography>
          )}
        </Box>
      </Box>

      {stale && (
        <Alert severity="info" action={<Button color="inherit" onClick={() => run(action)}>{t('Cập nhật')}</Button>}>
          {t('Đầu vào đã đổi nhưng “Tự cập nhật” đang tắt — kết quả bên phải là của lần bấm trước.')}
        </Alert>
      )}
      {input.length > EDITOR_LIMIT && result === null && <LinearProgress />}
      {result?.ok === false && (
        <ErrorAlert text={applied} error={result.error} onJump={() => jumpTo(inputWrap, result.error.offset)} />
      )}
      {info && (
        <Alert severity="success" onClose={() => setValidated(null)}>
          <Typography sx={{ fontWeight: 700 }}>{t('JSON hợp lệ')}</Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
            <Chip size="small" label={t('Gốc: {type}', { type: info.rootType })} />
            <Chip size="small" label={t('{count} khoá', { count: info.keys })} />
            <Chip size="small" label={t('{count} phần tử mảng', { count: info.items })} />
            <Chip size="small" label={t('Lồng sâu {depth} cấp', { depth: info.depth })} />
            <Chip size="small" label={formatBytes(byteLength(applied))} />
          </Stack>
        </Alert>
      )}
      {validated !== null && validated.trim() === '' && <Alert severity="info">{t('Chưa có JSON để kiểm tra.')}</Alert>}
      {remember && input.length > STORE_LIMIT && (
        <Typography variant="body2" color="text.secondary">
          {t('Tài liệu này lớn hơn {size} nên không được nhớ cho lần sau.', { size: formatBytes(STORE_LIMIT) })}
        </Typography>
      )}

      <Dialog open={urlOpen} onClose={() => !urlBusy && setUrlOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{t('Tải JSON từ URL')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              label={t('Địa chỉ (http/https)')}
              value={urlText}
              onChange={(e) => setUrlText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadUrl(urlText)
              }}
              placeholder="https://example.com/data.json"
              slotProps={{ htmlInput: { inputMode: 'url', spellCheck: false } }}
            />
            <Typography variant="body2" color="text.secondary">
              {t('Trình duyệt của bạn sẽ gọi thẳng tới địa chỉ này (không gửi cookie). Máy chủ đó phải cho phép trang web khác đọc dữ liệu (CORS) thì mới tải được.')}
            </Typography>
            {urlBusy && <LinearProgress />}
            {urlError && <Alert severity="error">{urlError}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" disabled={urlBusy} onClick={() => setUrlOpen(false)}>
            {t('Đóng')}
          </Button>
          <Button variant="contained" disabled={urlBusy || !urlText.trim()} onClick={() => loadUrl(urlText)}>
            {t('Tải@@load')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={share !== null} onClose={() => setShare(null)} fullWidth maxWidth="sm">
        <DialogTitle>{t('Chia sẻ bằng liên kết')}</DialogTitle>
        <DialogContent>
          {share?.error ? (
            <Alert severity="error">{t('Không tạo được liên kết: {error}', { error: share.error })}</Alert>
          ) : (
            share && (
              <Stack spacing={2} sx={{ pt: 1 }}>
                <TextField
                  fullWidth
                  multiline
                  maxRows={5}
                  label={t('Liên kết')}
                  value={share.link}
                  slotProps={{ htmlInput: { readOnly: true, 'aria-label': t('Liên kết chia sẻ'), style: { fontFamily: 'monospace', overflowWrap: 'anywhere' } } }}
                />
                <Typography variant="body2" color="text.secondary">
                  {t(
                    'Toàn bộ JSON được nén và nằm ngay trong liên kết ({count} ký tự) — không lưu trên máy chủ nào, không có tài khoản, không hết hạn. Ai có liên kết là đọc được dữ liệu.',
                    { count: share.link.length.toLocaleString(locale()) },
                  )}
                </Typography>
                {share.link.length > 100_000 ? (
                  <Alert severity="error">
                    {t('Liên kết quá dài, nhiều trình duyệt và ứng dụng sẽ không mở được. Hãy tải file về và gửi file thay thế.')}
                  </Alert>
                ) : (
                  share.link.length > 8000 && (
                    <Alert severity="warning">
                      {t('Liên kết khá dài: một số ứng dụng chat hoặc email có thể cắt cụt. Với dữ liệu lớn nên gửi file.')}
                    </Alert>
                  )
                )}
              </Stack>
            )
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setShare(null)}>
            {t('Đóng')}
          </Button>
          {share && !share.error && <CopyButton text={share.link} label={t('Chép liên kết')} size="medium" />}
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
