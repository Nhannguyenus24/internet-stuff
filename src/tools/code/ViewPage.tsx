import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { XMLValidator } from 'fast-xml-parser'
import CodeField from '../../components/CodeField.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { InputActions } from './parts.tsx'
import { TreeView, type ExpandMode } from './tree.tsx'
import { valueToTree, xmlToTree, type TreeNode } from './treeData.ts'
import { t } from '../../i18n/index.ts'

type ViewLang = 'xml' | 'yaml' | 'html'

const LANGS: { id: ViewLang; label: string; sample: string }[] = [
  {
    id: 'xml',
    label: 'XML',
    sample: `<?xml version="1.0" encoding="UTF-8"?>\n<thu-vien ten="Trung tâm">\n  <!-- sách mới -->\n  <sach id="1" nam="2020">\n    <ten>Dế Mèn phiêu lưu ký</ten>\n    <tac-gia>Tô Hoài</tac-gia>\n    <gia don-vi="VND">45000</gia>\n  </sach>\n  <sach id="2">\n    <ten>Số đỏ</ten>\n    <ghi-chu><![CDATA[còn <3> cuốn]]></ghi-chu>\n  </sach>\n</thu-vien>\n`,
  },
  {
    id: 'yaml',
    label: 'YAML',
    sample: `ten: ung-dung\nphien_ban: 1.2\nbat: true\nghi_chu: null\ndich_vu:\n  - ten: web\n    cong: [80, 443]\n    moi_truong:\n      NODE_ENV: production\n  - ten: db\n    cong: [5432]\n`,
  },
  {
    id: 'html',
    label: 'HTML',
    sample: `<!doctype html>\n<html lang="vi">\n<head>\n<style>\n  body { font-family: system-ui, sans-serif; padding: 16px; }\n  .the { border: 1px solid #ccc; border-radius: 8px; padding: 12px; }\n</style>\n</head>\n<body>\n  <h1>Xin chào</h1>\n  <div class="the">\n    <p>Đây là <b>bản xem trước</b> an toàn.</p>\n    <ul><li>Một</li><li>Hai</li></ul>\n  </div>\n  <script>document.body.innerHTML = 'script KHÔNG được chạy'</script>\n</body>\n</html>\n`,
  },
]

/** Chính sách nội dung chèn vào trang xem trước: không script, không tải gì từ mạng (trừ khi người dùng cho phép ảnh/CSS). */
const csp = (allowRemote: boolean) =>
  allowRemote
    ? "default-src 'none'; img-src data: blob: https: http:; style-src 'unsafe-inline' https: http:; font-src data: https: http:; media-src data: blob: https: http:"
    : "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; media-src data: blob:"

export default function ViewPage() {
  const [langId, setLangId] = useState<ViewLang>('xml')
  const [input, setInput] = useState('')
  const [tree, setTree] = useState<TreeNode | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<ExpandMode>('default')
  const [resetKey, setResetKey] = useState(0)
  const [allowRemote, setAllowRemote] = useState(false)
  const [preview, setPreview] = useState('')
  const runRef = useRef(0)
  const lang = LANGS.find((l) => l.id === langId) ?? LANGS[0]

  useEffect(() => {
    const run = ++runRef.current
    const empty = !input.trim()
    const timer = setTimeout(async () => {
      setError('')
      if (empty) {
        setTree(null)
        setPreview('')
        return
      }
      try {
        if (langId === 'html') {
          if (run === runRef.current) setPreview(input)
          return
        }
        let next: TreeNode
        if (langId === 'xml') {
          const check = XMLValidator.validate(input)
          if (check !== true) throw new Error(t('{message} (dòng {line}, cột {column})', { message: check.err.msg, line: check.err.line, column: check.err.col }))
          const doc = new DOMParser().parseFromString(input, 'application/xml')
          const perr = doc.getElementsByTagName('parsererror')[0]
          if (perr) throw new Error((perr.querySelector('div')?.textContent ?? perr.textContent ?? t('XML không đúng cú pháp.')).trim())
          next = xmlToTree(doc)
        } else {
          const { parseAllDocuments } = await import('yaml')
          const docs = parseAllDocuments(input, { prettyErrors: true })
          const list = Array.isArray(docs) ? docs : []
          const bad = list.flatMap((d) => d.errors)[0]
          if (bad) throw new Error(bad.message.split('\n')[0])
          const values = list.map((d) => d.toJS() as unknown)
          next = valueToTree(values.length === 1 ? values[0] : values, values.length === 1 ? undefined : t('tài liệu'))
        }
        if (run === runRef.current) {
          setTree(next)
          setMode('default')
          setResetKey((k) => k + 1)
        }
      } catch (e) {
        if (run === runRef.current) {
          setTree(null)
          setError(e instanceof Error ? e.message : String(e))
        }
      }
    }, empty ? 0 : 250)
    return () => clearTimeout(timer)
  }, [input, langId])

  const expand = (m: ExpandMode) => {
    setMode(m)
    setResetKey((k) => k + 1)
  }

  // Thẻ CSP đặt TRƯỚC nội dung người dùng nên áp dụng cho toàn bộ tài liệu xem trước
  // (sau <!doctype> nếu có, để trang không rơi vào chế độ quirks)
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp(allowRemote)}">`
  const doctype = /^\s*<!doctype[^>]*>/i.exec(preview)?.[0] ?? ''
  const srcDoc = `${doctype}${meta}${preview.slice(doctype.length)}`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Xem XML / YAML / HTML"
        description={t('Duyệt XML và YAML dưới dạng cây thu gọn được; xem trước HTML trong khung cách ly, không chạy script.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={langId}
            aria-label={t('Loại tài liệu')}
            onChange={(_, v: ViewLang | null) => {
              if (!v) return
              setLangId(v)
              setTree(null)
              setPreview('')
            }}
          >
            {LANGS.map((l) => (
              <ToggleButton key={l.id} value={l.id} sx={{ px: 2.5 }}>
                {l.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {langId !== 'html' && (
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" size="small" disabled={!tree} onClick={() => expand('all')}>
                {t('Mở hết')}
              </Button>
              <Button variant="outlined" size="small" disabled={!tree} onClick={() => expand('none')}>
                {t('Thu gọn hết')}
              </Button>
            </Stack>
          )}
          {langId === 'html' && (
            <FormControlLabel
              control={<Switch checked={allowRemote} onChange={(e) => setAllowRemote(e.target.checked)} />}
              label={t('Cho tải ảnh và CSS từ mạng')}
            />
          )}
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <CodeField
          label={t('Nguồn {lang}', { lang: lang.label })}
          value={input}
          onChange={setInput}
          placeholder={t('Dán {lang} vào đây…', { lang: lang.label })}
          minRows={16}
          maxRows={30}
          noWrap
          actions={<InputActions sample={lang.sample} onText={setInput} hasText={input.length > 0} />}
        />

        <Box sx={{ minWidth: 0 }}>
          <FieldHeader label={langId === 'html' ? t('Xem trước') : t('Dạng cây')} />
          {error && <Alert severity="error">{error}</Alert>}
          {langId !== 'html' && !error && (
            <Paper variant="outlined" sx={{ p: 1.5, minHeight: 200, maxHeight: 640, overflow: 'auto' }}>
              {tree ? (
                <TreeView root={tree} mode={mode} resetKey={resetKey} />
              ) : (
                <Typography color="text.secondary">{t('Cây sẽ hiện ở đây.')}</Typography>
              )}
            </Paper>
          )}
          {langId === 'html' && (
            <Stack spacing={1}>
              <Paper variant="outlined" sx={{ overflow: 'hidden', bgcolor: '#ffffff' }}>
                <Box
                  component="iframe"
                  title={t('Xem trước HTML')}
                  sandbox=""
                  srcDoc={preview ? srcDoc : ''}
                  referrerPolicy="no-referrer"
                  sx={{ display: 'block', width: '100%', height: 520, border: 0 }}
                />
              </Paper>
              <Typography variant="body2" color="text.secondary">
                {allowRemote
                  ? t('Khung cách ly hoàn toàn: script, biểu mẫu và liên kết không hoạt động; ảnh và CSS từ mạng đang được phép tải.')
                  : t('Khung cách ly hoàn toàn: script, biểu mẫu và liên kết không hoạt động; không tải gì từ mạng.')}
              </Typography>
            </Stack>
          )}
        </Box>
      </Box>
    </Stack>
  )
}
