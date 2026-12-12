import { useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CloudDownloadIcon from '@mui/icons-material/CloudDownload'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t, tRich } from '../../i18n/index.ts'
import { normalizeFeed, parseFeedRaw, type Feed } from './rss.ts'

const MAX_BYTES = 10 * 1024 * 1024

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Bản tin công nghệ</title>
    <link>https://example.com/</link>
    <description>Tin mới mỗi ngày</description>
    <language>vi</language>
    <lastBuildDate>Mon, 07 Dec 2026 10:00:00 +0700</lastBuildDate>
    <item>
      <title>Trình duyệt mới ra mắt</title>
      <link>https://example.com/bai/1</link>
      <guid isPermaLink="false">bai-1</guid>
      <pubDate>Mon, 07 Dec 2026 09:00:00 +0700</pubDate>
      <dc:creator>Lan Anh</dc:creator>
      <category>Web</category>
      <category>Phần mềm</category>
      <description><![CDATA[<p>Tóm tắt <b>ngắn</b> của bài viết.</p>]]></description>
      <enclosure url="https://example.com/audio/1.mp3" type="audio/mpeg" length="123456"/>
    </item>
    <item>
      <title>Mẹo dùng bàn phím</title>
      <link>https://example.com/bai/2</link>
      <pubDate>Sun, 06 Dec 2026 18:30:00 +0700</pubDate>
    </item>
  </channel>
</rss>`

type View = 'normalized' | 'raw'

export default function RssJsonPage() {
  const [input, setInput] = useState('')
  const [url, setUrl] = useState('')
  const [view, setView] = useState<View>('normalized')
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const result = useMemo((): { output: string; feed?: Feed; error: string } => {
    if (input.trim() === '') return { output: '', error: '' }
    try {
      const raw = parseFeedRaw(input)
      // Luôn chuẩn hoá để báo lỗi sớm nếu không phải feed, kể cả khi đang xem bản thô
      const feed = normalizeFeed(raw)
      return { output: JSON.stringify(view === 'raw' ? raw : feed, null, 2), feed, error: '' }
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [input, view])

  let urlProblem = ''
  if (url.trim() !== '') {
    try {
      const u = new URL(url.trim())
      if (u.protocol !== 'http:' && u.protocol !== 'https:') urlProblem = t('Chỉ nhận địa chỉ http:// hoặc https://')
    } catch {
      urlProblem = t('Địa chỉ chưa đúng dạng, ví dụ https://example.com/feed.xml')
    }
  }

  const load = async () => {
    const target = url.trim()
    if (!target || urlProblem) return
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const timer = setTimeout(() => ctrl.abort(), 15_000)
    setLoading(true)
    setFetchError('')
    try {
      const res = await fetch(target, { credentials: 'omit', signal: ctrl.signal })
      if (!res.ok) throw new Error(
          t('Máy chủ trả về lỗi {status}.', { status: `${res.status}${res.statusText ? ` ${res.statusText}` : ''}` }),
        )
      const length = Number(res.headers.get('content-length'))
      if (length > MAX_BYTES) throw new Error(t('Feed lớn hơn 10 MB — hãy tải file về rồi mở bằng nút "Mở file".'))
      const body = await res.text()
      if (body.length > MAX_BYTES) throw new Error(t('Feed lớn hơn 10 MB — hãy tải file về rồi mở bằng nút "Mở file".'))
      setInput(body)
    } catch (e) {
      if (ctrl.signal.aborted) {
        setFetchError(t('Quá 15 giây mà máy chủ chưa trả lời — đã dừng.'))
      } else if (e instanceof TypeError) {
        // fetch ném TypeError cho cả lỗi mạng lẫn bị chặn CORS; trình duyệt không cho biết là cái nào
        setFetchError(
          t(
            'Trình duyệt không lấy được địa chỉ này. Thường là do trang đó không cho phép trang web khác đọc dữ liệu của họ (CORS), hoặc địa chỉ sai / mất mạng. Cách chắc chắn: mở địa chỉ feed trong một thẻ mới, chép toàn bộ nội dung rồi dán vào ô bên dưới.',
          ),
        )
      } else {
        setFetchError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      clearTimeout(timer)
      setLoading(false)
    }
  }

  const openFile = async (file: File | undefined) => {
    if (!file) return
    setFetchError('')
    if (file.size > MAX_BYTES) {
      setFetchError(t('File lớn hơn 10 MB.'))
      return
    }
    setInput(await file.text())
  }

  const { feed } = result

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('RSS / Atom sang JSON')}
        description={t('Đọc feed RSS 2.0, RSS 1.0 hoặc Atom và xuất JSON gọn gàng: thông tin kênh và danh sách bài.')}
        privacy="online"
        note={t('Dán XML thì xử lý ngay trên máy bạn. Chỉ khi bấm “Tải feed”, trình duyệt mới gọi thẳng tới địa chỉ bạn nhập — không qua máy chủ trung gian nào.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'flex-start' } }}>
            <TextField
              fullWidth
              label={t('Địa chỉ feed (không bắt buộc)')}
              placeholder="https://example.com/feed.xml"
              value={url}
              error={!!urlProblem}
              helperText={urlProblem || undefined}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void load()
              }}
              slotProps={{ htmlInput: { spellCheck: false, inputMode: 'url' } }}
            />
            <Button
              variant="contained"
              size="large"
              disabled={!url.trim() || !!urlProblem || loading}
              startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <CloudDownloadIcon />}
              onClick={() => void load()}
            >
              {loading ? t('Đang tải…') : t('Tải feed')}
            </Button>
          </Stack>
          {fetchError && <Alert severity="error">{fetchError}</Alert>}
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="body2" id="rss-view">
              {t('Kết quả')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              color="primary"
              aria-labelledby="rss-view"
              value={view}
              onChange={(_, v: View | null) => v && setView(v)}
            >
              <ToggleButton value="normalized">{t('Đã chuẩn hoá')}</ToggleButton>
              <ToggleButton value="raw">{t('Nguyên bản (mọi thẻ)')}</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {tRich(
              'Bản chuẩn hoá dùng chung một bộ khoá cho mọi loại feed (title, link, published, author, summary, content, categories, enclosures) và đổi ngày giờ về ISO 8601. Bản nguyên bản giữ mọi thẻ và thuộc tính (<code>@_</code>) của XML gốc.',
              { code: (c) => <code>{c}</code> },
            )}
          </Typography>
        </Stack>
      </Paper>

      {feed && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip label={feed.format} color="primary" />
          <Chip label={t('{count} bài', { count: feed.itemCount })} variant="outlined" />
          {feed.title && (
            <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{feed.title}</Typography>
          )}
        </Stack>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
        <CodeField
          label={t('XML của feed')}
          value={input}
          onChange={setInput}
          placeholder={t('Dán nội dung RSS / Atom vào đây…')}
          noWrap
          minRows={14}
          maxRows={24}
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLE)}>
                {t('Mẫu')}
              </Button>
              <Button size="small" onClick={() => fileRef.current?.click()}>
                {t('Mở file')}
              </Button>
              <Button size="small" color="inherit" disabled={!input} onClick={() => setInput('')}>
                {t('Xoá')}
              </Button>
            </>
          }
        />
        <CodeField
          label="JSON"
          value={result.output}
          noWrap
          minRows={14}
          maxRows={24}
          placeholder={t('Kết quả hiện ở đây')}
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon />}
              disabled={!result.output}
              onClick={() => downloadText(result.output, 'feed.json', 'application/json;charset=utf-8')}
            >
              {t('Tải về')}
            </Button>
          }
        />
      </Box>
      <input
        ref={fileRef}
        type="file"
        hidden
        accept=".xml,.rss,.atom,text/xml,application/xml,application/rss+xml,application/atom+xml,text/plain"
        onChange={(e) => {
          void openFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {result.error && <Alert severity="error">{result.error}</Alert>}
    </Stack>
  )
}
