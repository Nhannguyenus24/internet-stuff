import { useDeferredValue, useMemo, useState, type ClipboardEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { InputActions } from '../code/parts.tsx'
import { markdownToHtml } from '../data-convert/markdown.ts'
import { DEFAULT_OPTIONS, htmlToMarkdown, type HtmlMdOptions } from './htmlToMarkdown.ts'
import { MARKDOWN_SX } from './markdownSx.ts'
import { sanitizeHtml } from './sanitize.ts'

const SAMPLE = `<h1>Báo cáo tuần</h1>
<p>Tuần này nhóm đã hoàn thành <strong>3 tính năng</strong> và sửa <em>12 lỗi</em>. Chi tiết xem tại <a href="https://example.com/bao-cao">trang báo cáo</a>.</p>
<h2>Tiến độ</h2>
<table>
  <thead><tr><th>Hạng mục</th><th align="center">Trạng thái</th><th align="right">Tiến độ</th></tr></thead>
  <tbody>
    <tr><td>Đăng nhập</td><td align="center">Xong</td><td align="right">100%</td></tr>
    <tr><td>Thanh toán</td><td align="center">Đang làm</td><td align="right">60%</td></tr>
  </tbody>
</table>
<ul>
  <li><input type="checkbox" checked> Viết tài liệu API</li>
  <li><input type="checkbox"> Kiểm thử trên điện thoại</li>
</ul>
<blockquote>Ghi chú: <del>hạn cũ 15/06</del> hạn mới 30/06.</blockquote>
<pre><code class="language-bash">npm run build</code></pre>`

export default function HtmlMarkdownPage() {
  const [input, setInput] = useState('')
  const [opts, setOpts] = useState<HtmlMdOptions>(DEFAULT_OPTIONS)
  const [richPaste, setRichPaste] = useState(true)
  const [pasted, setPasted] = useState(false)
  const deferred = useDeferredValue(input)
  const set = (p: Partial<HtmlMdOptions>) => setOpts((o) => ({ ...o, ...p }))

  const { output, error } = useMemo(() => {
    if (!deferred.trim()) return { output: '', error: '' }
    try {
      return { output: htmlToMarkdown(deferred, opts), error: '' }
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [deferred, opts])
  const preview = useMemo(() => (output ? sanitizeHtml(markdownToHtml(output)) : ''), [output])

  /** Dán nội dung có định dạng (từ trang web, Word, Google Docs): lấy phần text/html thay vì chữ thuần. */
  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (!richPaste) return
    const html = e.clipboardData.getData('text/html')
    const target = e.target as HTMLTextAreaElement
    if (!html || target.tagName !== 'TEXTAREA') return
    e.preventDefault()
    const s = target.selectionStart ?? input.length
    const end = target.selectionEnd ?? input.length
    setInput(input.slice(0, s) + html + input.slice(end))
    setPasted(true)
  }

  const select = <K extends keyof HtmlMdOptions>(key: K, label: string, items: [HtmlMdOptions[K], string][], width = 190) => (
    <TextField select size="small" label={label} value={opts[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<HtmlMdOptions>)} sx={{ width }}>
      {items.map(([v, l]) => (
        <MenuItem key={String(v)} value={String(v)}>
          {l}
        </MenuItem>
      ))}
    </TextField>
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('HTML sang Markdown')}
        description={t('Đổi mã HTML — hoặc nội dung chép từ trang web, Word, Google Docs — thành Markdown gọn gàng, giữ bảng, liên kết, danh sách việc.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <FormControlLabel control={<Switch checked={opts.gfm} onChange={(e) => set({ gfm: e.target.checked })} />} label={t('Chuẩn GitHub (bảng, gạch ngang, danh sách việc)')} />
            <FormControlLabel control={<Switch checked={richPaste} onChange={(e) => setRichPaste(e.target.checked)} />} label={t('Dán giữ định dạng')} />
          </Stack>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }}>
            {select('headingStyle', t('Tiêu đề'), [
              ['atx', '# ' + t('Tiêu đề')],
              ['setext', t('Gạch chân (===)')],
            ])}
            {select('bulletListMarker', t('Ký hiệu danh sách'), [
              ['-', '- ' + t('gạch ngang')],
              ['*', '* ' + t('dấu sao')],
              ['+', '+ ' + t('dấu cộng')],
            ])}
            {select('codeBlockStyle', t('Khối mã'), [
              ['fenced', t('Rào ``` hoặc ~~~')],
              ['indented', t('Thụt 4 dấu cách')],
            ])}
            {opts.codeBlockStyle === 'fenced' &&
              select(
                'fence',
                t('Ký hiệu rào'),
                [
                  ['```', '```'],
                  ['~~~', '~~~'],
                ],
                120,
              )}
            {select(
              'emDelimiter',
              t('In nghiêng'),
              [
                ['_', '_' + t('nghiêng') + '_'],
                ['*', '*' + t('nghiêng') + '*'],
              ],
              150,
            )}
            {select(
              'strongDelimiter',
              t('In đậm'),
              [
                ['**', '**' + t('đậm') + '**'],
                ['__', '__' + t('đậm') + '__'],
              ],
              150,
            )}
            {select('linkStyle', t('Liên kết'), [
              ['inlined', '[a](url)'],
              ['referenced', t('[a][1] + danh sách cuối bài')],
            ])}
          </Stack>
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0 }} onPaste={onPaste}>
          <CodeField
            label="HTML"
            value={input}
            onChange={(v) => {
              setInput(v)
              if (!v) setPasted(false)
            }}
            placeholder={t('Dán mã HTML, hoặc chép một đoạn trên trang web / Word / Google Docs rồi dán (Ctrl+V) vào đây…')}
            minRows={14}
            maxRows={28}
            actions={
              <InputActions
                sample={SAMPLE}
                accept=".html,.htm,.xhtml,text/html"
                onText={(v) => {
                  setInput(v)
                  setPasted(false)
                }}
                hasText={input.length > 0}
              />
            }
          />
          {pasted && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {t('Đã lấy phần HTML có định dạng từ bộ nhớ tạm.')}
            </Typography>
          )}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <CodeField
            label="Markdown"
            value={output}
            minRows={14}
            maxRows={28}
            actions={
              <Button size="small" disabled={!output} onClick={() => downloadText(output, 'tai-lieu.md', 'text/markdown;charset=utf-8')}>
                {t('Tải về')}
              </Button>
            }
          />
          {error && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {error}
            </Alert>
          )}
        </Box>
      </Box>

      {preview && (
        <Section title={t('Xem trước Markdown')}>
          <Box sx={{ ...MARKDOWN_SX, maxHeight: 520, overflow: 'auto' }} dangerouslySetInnerHTML={{ __html: preview }} />
        </Section>
      )}
    </Stack>
  )
}
