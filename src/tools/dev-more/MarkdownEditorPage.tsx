import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ChecklistIcon from '@mui/icons-material/Checklist'
import CodeIcon from '@mui/icons-material/Code'
import DataObjectIcon from '@mui/icons-material/DataObject'
import DownloadIcon from '@mui/icons-material/Download'
import FormatBoldIcon from '@mui/icons-material/FormatBold'
import FormatItalicIcon from '@mui/icons-material/FormatItalic'
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import FormatQuoteIcon from '@mui/icons-material/FormatQuote'
import HorizontalRuleIcon from '@mui/icons-material/HorizontalRule'
import ImageIcon from '@mui/icons-material/ImageOutlined'
import LinkIcon from '@mui/icons-material/Link'
import SaveIcon from '@mui/icons-material/SaveOutlined'
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS'
import TableChartIcon from '@mui/icons-material/TableChartOutlined'
import TitleIcon from '@mui/icons-material/Title'
import CopyButton from '../../components/CopyButton.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { InputActions } from '../code/parts.tsx'
import { htmlDocument, markdownToHtml, markdownToText } from '../data-convert/markdown.ts'
import { graphemeCount, lineCount, removeDiacritics, words } from '../text/lib.ts'
import { applyEdit, cycleHeading, insertBlock, insertLink, tableTemplate, toggleLines, wrap, type Edit } from './mdEdit.ts'
import { MARKDOWN_SX } from './markdownSx.ts'
import { sanitizeHtml } from './sanitize.ts'

const STORE = 'internet-stuff-markdown-editor'

const SAMPLE = `# Ghi chú dự án

Markdown là cách viết văn bản **có định dạng** bằng ký hiệu đơn giản — _nghiêng_, ~~gạch ngang~~, \`mã\`.

## Việc cần làm

- [x] Viết bản nháp
- [ ] Gửi cho nhóm xem lại
- [ ] Xuất ra HTML

## Bảng

| Công việc | Người phụ trách | Hạn |
| --- | --- | ---: |
| Thiết kế | Lan | 15/06 |
| Lập trình | Minh | 30/06 |

> Mẹo: bôi đen chữ rồi bấm **Ctrl + B** để in đậm, **Ctrl + K** để chèn liên kết.

\`\`\`js
console.log('Xin chào!')
\`\`\`

Xem thêm [hướng dẫn Markdown](https://www.markdownguide.org).
`

function loadSaved(): string {
  try {
    const v = localStorage.getItem(STORE)
    if (v !== null) return v
  } catch {
    // localStorage bị chặn
  }
  return SAMPLE
}

/** Tên file theo tiêu đề đầu tiên: "# Ghi chú dự án" → ghi-chu-du-an */
function fileBase(md: string): string {
  const h = /^#{1,6}\s+(.+)$/m.exec(md)?.[1] ?? ''
  const slug = removeDiacritics(h)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return slug || 'tai-lieu'
}

type View = 'split' | 'edit' | 'preview'

const EDITOR_HEIGHT = { xs: 380, md: 600 }

export default function MarkdownEditorPage() {
  const [md0] = useState(loadSaved)
  const [md, setMd] = useState(md0)
  const [view, setView] = useState<View>('split')
  const [savedText, setSavedText] = useState(md0)
  const ref = useRef<HTMLTextAreaElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const deferred = useDeferredValue(md)

  const html = useMemo(() => sanitizeHtml(markdownToHtml(deferred)), [deferred])
  const stats = useMemo(() => {
    const plain = markdownToText(deferred)
    const w = words(plain).length
    return { words: w, chars: graphemeCount(plain.trim()), lines: lineCount(deferred), minutes: Math.max(1, Math.round(w / 200)) }
  }, [deferred])

  // Tự lưu sau khi ngừng gõ một chút
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORE, md)
        setSavedText(md)
      } catch {
        // đầy bộ nhớ / chế độ riêng tư
      }
    }, 400)
    return () => clearTimeout(id)
  }, [md])

  /** Áp dụng thao tác lên ô soạn; dùng execCommand để Ctrl+Z vẫn hoàn tác được. */
  const run = (make: (text: string, s: number, e: number) => Edit) => {
    const el = ref.current
    if (!el) return
    const edit = make(el.value, el.selectionStart, el.selectionEnd)
    el.focus()
    const next = applyEdit(el.value, edit)
    el.setSelectionRange(edit.from, edit.to)
    let ok = false
    try {
      ok = document.execCommand('insertText', false, edit.insert)
    } catch {
      ok = false
    }
    if (ok && el.value === next) {
      el.setSelectionRange(edit.selStart, edit.selEnd)
      return
    }
    // Trình duyệt không hỗ trợ execCommand → đặt giá trị trực tiếp (mất một bước hoàn tác)
    setMd(next)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(edit.selStart, edit.selEnd)
    })
  }

  const actions: { label: string; icon: ReactNode; key?: string; make: (text: string, s: number, e: number) => Edit }[] = [
    { label: t('In đậm'), key: 'Ctrl+B', icon: <FormatBoldIcon />, make: (x, s, e) => wrap(x, s, e, '**', '**', t('chữ đậm')) },
    { label: t('In nghiêng'), key: 'Ctrl+I', icon: <FormatItalicIcon />, make: (x, s, e) => wrap(x, s, e, '_', '_', t('chữ nghiêng')) },
    { label: t('Gạch ngang'), icon: <StrikethroughSIcon />, make: (x, s, e) => wrap(x, s, e, '~~', '~~', t('chữ gạch')) },
    { label: t('Tiêu đề (H1 → H2 → H3)'), icon: <TitleIcon />, make: cycleHeading },
    { label: t('Liên kết'), key: 'Ctrl+K', icon: <LinkIcon />, make: (x, s, e) => insertLink(x, s, e, t('văn bản liên kết')) },
    { label: t('Ảnh'), icon: <ImageIcon />, make: (x, s, e) => insertLink(x, s, e, t('mô tả ảnh'), true) },
    { label: t('Mã trong dòng'), icon: <CodeIcon />, make: (x, s, e) => wrap(x, s, e, '`', '`', 'code') },
    {
      label: t('Khối mã'),
      icon: <DataObjectIcon />,
      make: (x, s, e) => {
        const body = x.slice(s, e) || 'code'
        return insertBlock(x, s, e, '```\n' + body + '\n```', 4, body.length)
      },
    },
    { label: t('Trích dẫn'), icon: <FormatQuoteIcon />, make: (x, s, e) => toggleLines(x, s, e, 'quote') },
    { label: t('Danh sách chấm'), icon: <FormatListBulletedIcon />, make: (x, s, e) => toggleLines(x, s, e, 'ul') },
    { label: t('Danh sách số'), icon: <FormatListNumberedIcon />, make: (x, s, e) => toggleLines(x, s, e, 'ol') },
    { label: t('Danh sách việc'), icon: <ChecklistIcon />, make: (x, s, e) => toggleLines(x, s, e, 'task') },
    {
      label: t('Bảng'),
      icon: <TableChartIcon />,
      make: (x, s, e) => {
        const head = [t('Cột 1'), t('Cột 2'), t('Cột 3')]
        return insertBlock(x, s, e, tableTemplate(head, 2), 2, head[0].length)
      },
    },
    { label: t('Đường kẻ ngang'), icon: <HorizontalRuleIcon />, make: (x, s, e) => insertBlock(x, s, e, '---') },
  ]

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
    const k = e.key.toLowerCase()
    const action = k === 'b' ? actions[0] : k === 'i' ? actions[1] : k === 'k' ? actions[4] : null
    if (action) {
      e.preventDefault()
      run(action.make)
    }
  }

  /** Cuộn khung xem trước theo tỉ lệ với ô soạn. */
  const syncScroll = () => {
    const a = ref.current
    const b = previewRef.current
    if (!a || !b || view !== 'split') return
    const max = a.scrollHeight - a.clientHeight
    b.scrollTop = max > 0 ? (a.scrollTop / max) * (b.scrollHeight - b.clientHeight) : 0
  }

  const replaceAll = (text: string) => {
    if (md.trim() && md !== text && !window.confirm(t('Nội dung đang soạn sẽ bị thay thế. Tiếp tục?'))) return
    setMd(text)
  }

  const base = fileBase(md)
  const showEdit = view !== 'preview'
  const showPreview = view !== 'edit'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Soạn Markdown')}
        description={t('Viết Markdown và xem kết quả ngay bên cạnh — bảng, danh sách việc, khối mã chuẩn GitHub. Xuất file .md, .html hoặc chép mã HTML.')}
      />

      <Paper variant="outlined" sx={{ p: 1 }}>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 0.25 }}>
          {actions.map((a, i) => (
            <Box key={a.label} sx={{ display: 'contents' }}>
              {(i === 4 || i === 8) && <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />}
              <Tooltip title={a.key ? `${a.label} (${a.key})` : a.label}>
                <span>
                  <IconButton aria-label={a.label} disabled={!showEdit} onClick={() => run(a.make)}>
                    {a.icon}
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={view}
            aria-label={t('Kiểu hiển thị')}
            onChange={(_, v: View | null) => v && setView(v)}
          >
            <ToggleButton value="edit">{t('Soạn')}</ToggleButton>
            <ToggleButton value="split">{t('Song song')}</ToggleButton>
            <ToggleButton value="preview">{t('Xem trước')}</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Paper>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: view === 'split' ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' },
          alignItems: 'start',
        }}
      >
        {showEdit && (
          <Box sx={{ minWidth: 0 }}>
            <FieldHeader label="Markdown">
              <InputActions sample={SAMPLE} accept=".md,.markdown,.txt,text/markdown,text/plain" onText={replaceAll} hasText={md.length > 0} />
              <CopyButton text={md} />
            </FieldHeader>
            <Box
              component="textarea"
              ref={ref}
              value={md}
              spellCheck={false}
              dir="auto"
              aria-label="Markdown"
              placeholder={t('Gõ Markdown vào đây…')}
              onChange={(e) => setMd(e.target.value)}
              onKeyDown={onKeyDown}
              onScroll={syncScroll}
              sx={{
                display: 'block',
                width: '100%',
                height: EDITOR_HEIGHT,
                resize: 'vertical',
                p: 1.75,
                fontFamily: MONO,
                fontSize: '0.9375rem',
                lineHeight: 1.6,
                color: 'text.primary',
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                outline: 'none',
                tabSize: 4,
                '&:hover': { borderColor: 'text.primary' },
                '&:focus': { borderColor: 'primary.main', boxShadow: (th) => `inset 0 0 0 1px ${th.palette.primary.main}` },
              }}
            />
          </Box>
        )}
        {showPreview && (
          <Box sx={{ minWidth: 0 }}>
            <FieldHeader label={t('Xem trước')}>
              <CopyButton text={html} label={t('Chép HTML')} />
            </FieldHeader>
            <Box
              ref={previewRef}
              data-testid="markdown-preview"
              dangerouslySetInnerHTML={{ __html: html }}
              sx={{
                height: view === 'split' ? EDITOR_HEIGHT : 'auto',
                minHeight: 200,
                overflow: 'auto',
                px: { xs: 2, sm: 3 },
                py: 1,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
                ...MARKDOWN_SX,
              }}
            />
          </Box>
        )}
      </Box>

      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1, fontVariantNumeric: 'tabular-nums' }}>
          {t('{words} từ · {chars} ký tự · {lines} dòng · khoảng {minutes} phút đọc', stats)}
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, ml: 1.5, verticalAlign: 'middle' }}>
            <SaveIcon sx={{ fontSize: 16 }} />
            {savedText === md ? t('Đã tự lưu trên trình duyệt này') : t('Đang lưu…')}
          </Box>
        </Typography>
        <Button variant="contained" startIcon={<DownloadIcon />} disabled={!md} onClick={() => downloadText(md, `${base}.md`, 'text/markdown;charset=utf-8')}>
          {t('Tải .md')}
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          disabled={!md}
          onClick={() => downloadText(htmlDocument(html, /^#{1,6}\s+(.+)$/m.exec(md)?.[1]), `${base}.html`, 'text/html;charset=utf-8')}
        >
          {t('Tải .html')}
        </Button>
      </Stack>
    </Stack>
  )
}
