import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ImageNotSupportedIcon from '@mui/icons-material/ImageNotSupportedOutlined'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { Code, QueryForm, Section, ServerGate, TableWrap } from '../network/common.tsx'
import { netApi, useNetServer } from '../network/lib/api.ts'
import { cleanUrl } from '../network/lib/host.ts'
import { statusColor, useAsync } from '../network/lib/util.ts'
import { isAbsoluteHttp, parseMeta, resolved, tag, type PageMeta } from './lib/meta.ts'
import type { Level } from './lib/level.ts'
import { CheckLine } from './ui.tsx'

interface PageResult {
  url: string
  finalUrl: string
  redirects: number
  status: number
  contentType: string
  ms: number
  ip: string
  tlsError: string | null
  truncated: boolean
  body: string | null
}

const SAMPLE_HTML = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>Bánh mì Hội An — Công thức chuẩn vị | Bếp Nhà Mình</title>
  <meta name="description" content="Cách làm bánh mì Hội An giòn rụm, nhân pate gan và xốt đặc biệt, chỉ với nguyên liệu dễ tìm ngoài chợ.">
  <link rel="canonical" href="https://example.com/banh-mi-hoi-an">
  <link rel="icon" href="/favicon.ico">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Bếp Nhà Mình">
  <meta property="og:title" content="Bánh mì Hội An — Công thức chuẩn vị">
  <meta property="og:description" content="Giòn rụm, nhân pate gan và xốt đặc biệt, làm được ngay tại nhà.">
  <meta property="og:url" content="https://example.com/banh-mi-hoi-an">
  <meta property="og:image" content="https://picsum.photos/id/292/1200/630">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
</head>
<body></body>
</html>`

type ImgState = { state: 'none' } | { state: 'loading' } | { state: 'ok'; w: number; h: number } | { state: 'error' }

function useImageSize(src: string | null): ImgState {
  const [st, setSt] = useState<{ src: string | null; v: ImgState }>({ src: null, v: { state: 'none' } })
  useEffect(() => {
    if (!src) return
    let alive = true
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.onload = () => alive && setSt({ src, v: { state: 'ok', w: img.naturalWidth, h: img.naturalHeight } })
    img.onerror = () => alive && setSt({ src, v: { state: 'error' } })
    img.src = src
    return () => {
      alive = false
    }
  }, [src])
  if (!src) return { state: 'none' }
  return st.src === src ? st.v : { state: 'loading' }
}

const clamp = (lines: number) => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical' as const,
  overflow: 'hidden',
  overflowWrap: 'anywhere' as const,
})

function Img({ src, ratio, radius = 0, sx }: { src: string | null; ratio: string; radius?: number | string; sx?: object }) {
  const [failed, setFailed] = useState<string | null>(null)
  const ok = src && failed !== src
  return (
    <Box sx={{ aspectRatio: ratio, bgcolor: '#e4e6eb', borderRadius: radius, overflow: 'hidden', display: 'grid', placeItems: 'center', ...sx }}>
      {ok ? (
        <Box
          component="img"
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(src)}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <ImageNotSupportedIcon sx={{ color: '#8a8d91' }} />
      )}
    </Box>
  )
}

function PreviewFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 700, mb: 1 }}>
        {label}
      </Typography>
      <Box sx={{ bgcolor: '#f0f2f5', p: 1.5, borderRadius: 2, color: '#050505' }} dir="ltr">
        {children}
      </Box>
    </Box>
  )
}

type R = ReturnType<typeof resolved>

function FacebookCard({ r }: { r: R }) {
  return (
    <Box sx={{ bgcolor: '#fff', border: '1px solid #dadde1', fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <Img src={r.image} ratio="1.91 / 1" />
      <Box sx={{ bgcolor: '#f2f3f5', px: 1.5, py: 1, borderTop: '1px solid #dadde1' }}>
        <Typography sx={{ fontSize: 12, color: '#606770', textTransform: 'uppercase', ...clamp(1) }}>{r.host}</Typography>
        <Typography sx={{ fontSize: 16, fontWeight: 600, color: '#1d2129', lineHeight: 1.3, ...clamp(2) }}>{r.title ?? r.host}</Typography>
        {r.description && <Typography sx={{ fontSize: 14, color: '#606770', lineHeight: 1.35, ...clamp(1) }}>{r.description}</Typography>}
      </Box>
    </Box>
  )
}

function XCard({ r }: { r: R }) {
  const large = r.twitterCard !== 'summary'
  if (!large) {
    return (
      <Box sx={{ bgcolor: '#fff', border: '1px solid #cfd9de', borderRadius: '16px', overflow: 'hidden', display: 'flex', fontFamily: 'system-ui, sans-serif' }}>
        <Img src={r.twitterImage} ratio="1 / 1" sx={{ width: 130, flexShrink: 0, borderRight: '1px solid #cfd9de' }} />
        <Box sx={{ p: 1.5, minWidth: 0, alignSelf: 'center' }}>
          <Typography sx={{ fontSize: 15, color: '#536471', ...clamp(1) }}>{r.host}</Typography>
          <Typography sx={{ fontSize: 15, color: '#0f1419', ...clamp(1) }}>{r.twitterTitle}</Typography>
          <Typography sx={{ fontSize: 15, color: '#536471', ...clamp(2) }}>{r.twitterDescription}</Typography>
        </Box>
      </Box>
    )
  }
  return (
    <Box sx={{ fontFamily: 'system-ui, sans-serif' }}>
      <Box sx={{ position: 'relative' }}>
        <Img src={r.twitterImage} ratio="1.91 / 1" radius="16px" sx={{ border: '1px solid #cfd9de' }} />
        <Box sx={{ position: 'absolute', left: 12, bottom: 12, bgcolor: 'rgba(0,0,0,0.77)', color: '#fff', px: 0.75, borderRadius: 1, fontSize: 13, maxWidth: '85%', ...clamp(1) }}>
          {r.twitterTitle ?? r.host}
        </Box>
      </Box>
      <Typography sx={{ fontSize: 13, color: '#536471', mt: 0.5 }}>{t('Từ {host}', { host: r.host })}</Typography>
    </Box>
  )
}

function LinkedInCard({ r }: { r: R }) {
  return (
    <Box sx={{ bgcolor: '#fff', border: '1px solid #e0dfdc', borderRadius: 2, overflow: 'hidden', fontFamily: 'system-ui, sans-serif' }}>
      <Img src={r.image} ratio="1.91 / 1" />
      <Box sx={{ px: 1.5, py: 1 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'rgba(0,0,0,0.9)', ...clamp(2) }}>{r.title ?? r.host}</Typography>
        <Typography sx={{ fontSize: 12, color: 'rgba(0,0,0,0.6)', ...clamp(1) }}>{r.host}</Typography>
      </Box>
    </Box>
  )
}

function GoogleResult({ r }: { r: R }) {
  let crumbs = r.host
  try {
    if (r.url) {
      const u = new URL(r.url)
      crumbs = [u.origin, ...u.pathname.split('/').filter(Boolean)].join(' › ')
    }
  } catch {
    // giữ host
  }
  const desc = r.googleDescription ?? ''
  return (
    <Box sx={{ bgcolor: '#fff', p: 1.5, borderRadius: 2, fontFamily: 'arial, sans-serif' }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 0.5 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: '#f1f3f4', border: '1px solid #dadce0', display: 'grid', placeItems: 'center', overflow: 'hidden', flexShrink: 0 }}>
          {r.icon && <Box component="img" src={r.icon} alt="" referrerPolicy="no-referrer" sx={{ width: 18, height: 18 }} onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, color: '#202124', ...clamp(1) }}>{r.siteName ?? r.host}</Typography>
          <Typography sx={{ fontSize: 12, color: '#4d5156', ...clamp(1) }}>{crumbs}</Typography>
        </Box>
      </Stack>
      <Typography sx={{ fontSize: 20, color: '#1a0dab', lineHeight: 1.3, ...clamp(1) }}>{r.googleTitle ?? r.host}</Typography>
      <Typography sx={{ fontSize: 14, color: '#4d5156', lineHeight: 1.58, ...clamp(2) }}>
        {desc.length > 160 ? `${desc.slice(0, 157)}…` : desc || t('(Google sẽ tự lấy một đoạn trong trang)')}
      </Typography>
    </Box>
  )
}

function SlackCard({ r }: { r: R }) {
  return (
    <Box sx={{ bgcolor: '#fff', p: 1.5, borderRadius: 2, fontFamily: 'Lato, system-ui, sans-serif' }}>
      <Box sx={{ borderLeft: '4px solid #dddddd', pl: 1.5 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          {r.icon && <Box component="img" src={r.icon} alt="" referrerPolicy="no-referrer" sx={{ width: 16, height: 16 }} onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />}
          <Typography sx={{ fontSize: 15, fontWeight: 700, color: '#1d1c1d' }}>{r.siteName ?? r.host}</Typography>
        </Stack>
        <Typography sx={{ fontSize: 15, fontWeight: 700, color: '#1264a3', ...clamp(2) }}>{r.title ?? r.host}</Typography>
        {r.description && <Typography sx={{ fontSize: 15, color: '#1d1c1d', ...clamp(3) }}>{r.description}</Typography>}
        {r.image && <Img src={r.image} ratio="1.91 / 1" radius="8px" sx={{ mt: 1, maxWidth: 360 }} />}
      </Box>
    </Box>
  )
}

interface Finding {
  level: Level
  text: string
  advice?: string
}

function audit(meta: PageMeta, r: R, img: ImgState): Finding[] {
  const f: Finding[] = []
  const ogTitle = tag(meta, 'og:title')
  const ogDesc = tag(meta, 'og:description')
  const ogImage = tag(meta, 'og:image') ?? tag(meta, 'og:image:url')
  const desc = tag(meta, 'description')

  if (!meta.title) f.push({ level: 'fail', text: t('Thiếu thẻ <title>.'), advice: t('Mọi trang cần <title> riêng, 50–60 ký tự, chứa từ khoá chính.') })
  else if (meta.title.length > 65) f.push({ level: 'warn', text: t('<title> dài {count} ký tự — Google thường cắt sau ~60.', { count: meta.title.length }) })
  else if (meta.title.length < 15) f.push({ level: 'warn', text: t('<title> chỉ {count} ký tự — quá ngắn để mô tả trang.', { count: meta.title.length }) })
  else f.push({ level: 'pass', text: t('<title> có độ dài hợp lý ({count} ký tự).', { count: meta.title.length }) })

  if (!desc) f.push({ level: 'warn', text: t('Thiếu meta description.'), advice: t('Thêm <meta name="description" content="…"> dài 120–160 ký tự; Google và nhiều ứng dụng dùng làm đoạn mô tả.') })
  else if (desc.length > 170) f.push({ level: 'warn', text: t('Meta description dài {count} ký tự — sẽ bị cắt (nên ≤ 160).', { count: desc.length }) })
  else if (desc.length < 50) f.push({ level: 'warn', text: t('Meta description chỉ {count} ký tự — nên 120–160.', { count: desc.length }) })
  else f.push({ level: 'pass', text: t('Meta description có độ dài hợp lý ({count} ký tự).', { count: desc.length }) })

  if (!ogTitle) f.push({ level: 'fail', text: t('Thiếu og:title.'), advice: t('Thêm <meta property="og:title" content="…"> — Facebook, Zalo, LinkedIn dùng làm tiêu đề thẻ chia sẻ.') })
  else f.push({ level: 'pass', text: 'og:title' })
  if (!ogDesc) f.push({ level: 'warn', text: t('Thiếu og:description.'), advice: t('Thêm <meta property="og:description" content="…"> (khoảng 2 câu).') })
  else f.push({ level: 'pass', text: 'og:description' })

  if (!ogImage) {
    f.push({ level: 'fail', text: t('Thiếu og:image — link chia sẻ sẽ không có ảnh (hoặc ảnh do nền tảng tự chọn).'), advice: t('Thêm <meta property="og:image" content="https://…/anh.jpg"> — ảnh 1200×630 px, dưới 5 MB, JPG/PNG.') })
  } else {
    if (!isAbsoluteHttp(ogImage)) f.push({ level: 'fail', text: t('og:image không phải URL tuyệt đối ({url}).', { url: ogImage }), advice: t('Dùng URL đầy đủ có https:// — nhiều nền tảng không tự ghép đường dẫn tương đối.') })
    else if (ogImage.startsWith('http://')) f.push({ level: 'warn', text: t('og:image dùng http:// — nên dùng https://.') })
    if (img.state === 'ok') {
      const ratio = img.w / img.h
      if (img.w < 200 || img.h < 200) f.push({ level: 'fail', text: t('Ảnh chỉ {w}×{h} px — Facebook bỏ qua ảnh dưới 200×200.', { w: img.w, h: img.h }) })
      else if (img.w < 600) f.push({ level: 'warn', text: t('Ảnh {w}×{h} px — nhỏ, sẽ hiện dạng thu nhỏ. Nên ≥ 1200×630.', { w: img.w, h: img.h }) })
      else if (Math.abs(ratio - 1.91) > 0.25) f.push({ level: 'warn', text: t('Ảnh {w}×{h} px (tỉ lệ {ratio}:1) — sẽ bị cắt; tỉ lệ chuẩn là 1.91:1 (1200×630).', { w: img.w, h: img.h, ratio: ratio.toFixed(2) }) })
      else f.push({ level: 'pass', text: t('Ảnh {w}×{h} px, tỉ lệ đẹp.', { w: img.w, h: img.h }) })
    } else if (img.state === 'error') {
      f.push({ level: 'fail', text: t('Không tải được ảnh og:image từ trình duyệt.'), advice: t('Kiểm tra URL ảnh còn sống, không cần đăng nhập và không chặn hotlink.') })
    }
    if (!tag(meta, 'og:image:width') || !tag(meta, 'og:image:height')) {
      f.push({ level: 'info', text: t('Chưa có og:image:width / og:image:height — Facebook phải tải ảnh mới biết cỡ, lần chia sẻ đầu có thể không có ảnh.') })
    }
    if (!tag(meta, 'og:image:alt')) f.push({ level: 'info', text: t('Chưa có og:image:alt (mô tả ảnh cho người dùng trình đọc màn hình).') })
  }

  if (!tag(meta, 'og:url')) f.push({ level: 'warn', text: t('Thiếu og:url.'), advice: t('Thêm og:url bằng địa chỉ chuẩn của trang để lượt thích/chia sẻ gộp về một URL.') })
  if (!tag(meta, 'og:type')) f.push({ level: 'info', text: t('Thiếu og:type (mặc định là website; bài viết nên đặt article).') })
  if (!tag(meta, 'og:site_name')) f.push({ level: 'info', text: t('Thiếu og:site_name (tên website hiện trên thẻ ở Slack, Discord…).') })
  if (!tag(meta, 'og:locale') && meta.lang && !meta.lang.toLowerCase().startsWith('en')) {
    f.push({ level: 'info', text: t('Chưa có og:locale (vd vi_VN) — giúp Facebook hiểu ngôn ngữ trang.') })
  }

  const card = tag(meta, 'twitter:card')
  if (!card) f.push({ level: 'warn', text: t('Thiếu twitter:card — X hiện thẻ nhỏ hoặc không có thẻ.'), advice: t('Thêm <meta name="twitter:card" content="summary_large_image">. Tiêu đề, mô tả, ảnh X tự lấy từ og: nếu không có twitter:.') })
  else if (!['summary', 'summary_large_image', 'app', 'player'].includes(card)) f.push({ level: 'warn', text: t('twitter:card = "{card}" không hợp lệ.', { card }) })
  else f.push({ level: 'pass', text: `twitter:card = ${card}` })

  if (!meta.canonical) f.push({ level: 'info', text: t('Không có link rel="canonical".') })
  if (!meta.lang) f.push({ level: 'info', text: t('Thẻ <html> thiếu thuộc tính lang.') })
  if (!r.title) f.push({ level: 'fail', text: t('Không có tiêu đề nào để hiển thị.') })
  return f
}

export default function OgPreviewPage() {
  const server = useNetServer()
  const [mode, setMode] = useState<'url' | 'html'>('url')
  const [input, setInput] = useState('')
  const [html, setHtml] = useState('')
  const [base, setBase] = useState('')
  const fetchQ = useAsync<PageResult>()

  const [touched, setTouched] = useState(false)
  // Không có API (trang tĩnh) → mặc định chế độ dán HTML, trừ khi người dùng đã tự chọn
  const shownMode = touched ? mode : server.state === 'missing' || server.state === 'forbidden' ? 'html' : 'url'

  const submit = () =>
    fetchQ.run(async () => {
      const url = cleanUrl(input)
      if (!url) throw new Error(t('URL không hợp lệ — cần dạng https://example.com/duong-dan.'))
      return netApi<PageResult>('page', { url })
    })

  const srcHtml = shownMode === 'url' ? (fetchQ.data?.body ?? '') : html
  const srcUrl = shownMode === 'url' ? (fetchQ.data?.finalUrl ?? null) : cleanUrl(base)
  const meta = useMemo(() => (srcHtml.trim() ? parseMeta(srcHtml, srcUrl) : null), [srcHtml, srcUrl])
  const r = meta ? resolved(meta) : null
  const img = useImageSize(r?.image ?? null)
  const findings = meta && r ? audit(meta, r, img) : []
  const order: Record<Level, number> = { fail: 0, warn: 1, info: 2, pass: 3 }
  findings.sort((a, b) => order[a.level] - order[b.level])
  const relevant = meta ? [...meta.tags.entries()].filter(([k]) => /^(og:|twitter:|article:|fb:|description$|keywords$|robots$|author$|theme-color$|viewport$)/.test(k)) : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Xem trước link khi chia sẻ')}
        description={t('Xem link của bạn trông thế nào khi dán vào Facebook, Zalo, X, LinkedIn, Slack và trên Google; liệt kê thẻ Open Graph / Twitter Card còn thiếu.')}
        privacy="online"
        note={t('Chế độ URL: máy bạn (qua API đi kèm dev server) tải HTML của trang. Ảnh xem trước được trình duyệt tải thẳng từ website đó. Chế độ dán HTML xử lý hoàn toàn trên máy.')}
      />

      <ToggleButtonGroup
        exclusive
        value={shownMode}
        onChange={(_, v) => {
          if (v) {
            setMode(v)
            setTouched(true)
          }
        }}
        size="small"
      >
        <ToggleButton value="url">{t('Từ URL')}</ToggleButton>
        <ToggleButton value="html">{t('Dán HTML')}</ToggleButton>
      </ToggleButtonGroup>

      {shownMode === 'url' ? (
        <>
          <ServerGate server={server}>
            <QueryForm label="URL" placeholder="https://example.com/bai-viet" value={input} onChange={setInput} onSubmit={submit} loading={fetchQ.loading} button={t('Xem trước')} />
          </ServerGate>
          {(server.state === 'missing' || server.state === 'forbidden') && (
            <Alert severity="info">{t('Không có API? Mở trang cần kiểm tra, bấm Ctrl+U (xem nguồn), chép toàn bộ rồi dùng chế độ "Dán HTML".')}</Alert>
          )}
          {fetchQ.error && <Alert severity="error">{fetchQ.error}</Alert>}
          {fetchQ.data && (
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Chip color={statusColor(fetchQ.data.status)} label={fetchQ.data.status} sx={{ fontWeight: 700 }} />
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {fetchQ.data.finalUrl} · {fetchQ.data.ms} ms
                {fetchQ.data.redirects > 0 && ` · ${t('{count} lần chuyển hướng', { count: fetchQ.data.redirects })}`}
              </Typography>
            </Stack>
          )}
          {fetchQ.data && fetchQ.data.body === null && (
            <Alert severity="warning">{t('URL này trả về {type}, không phải trang HTML.', { type: fetchQ.data.contentType || '?' })}</Alert>
          )}
          {fetchQ.data?.tlsError && <Alert severity="warning">{t('Chứng chỉ không hợp lệ: {error}', { error: fetchQ.data.tlsError })}</Alert>}
        </>
      ) : (
        <Section>
          <Stack spacing={2}>
            <CodeField
              label={t('Mã HTML của trang (ít nhất phần <head>)')}
              value={html}
              onChange={setHtml}
              minRows={8}
              maxRows={16}
              noWrap
              placeholder={'<head>\n  <meta property="og:title" content="…">\n  …\n</head>'}
              actions={
                <Button size="small" onClick={() => setHtml(SAMPLE_HTML)}>
                  {t('Dán mẫu')}
                </Button>
              }
            />
            <TextField
              size="small"
              label={t('URL trang (tuỳ chọn — để ghép đường dẫn ảnh tương đối)')}
              placeholder="https://example.com/bai-viet"
              value={base}
              onChange={(e) => setBase(e.target.value)}
              slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' }, inputLabel: { shrink: true } }}
            />
          </Stack>
        </Section>
      )}

      {meta && r && (
        <>
          <Section title={t('Xem trước')}>
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              <PreviewFrame label="Facebook / Zalo / Messenger">
                <FacebookCard r={r} />
              </PreviewFrame>
              <PreviewFrame label={`X (Twitter) · ${r.twitterCard ?? 'summary'}`}>
                <XCard r={r} />
              </PreviewFrame>
              <PreviewFrame label="LinkedIn">
                <LinkedInCard r={r} />
              </PreviewFrame>
              <PreviewFrame label="Slack / Discord">
                <SlackCard r={r} />
              </PreviewFrame>
              <Box sx={{ gridColumn: { md: '1 / -1' } }}>
                <PreviewFrame label="Google">
                  <GoogleResult r={r} />
                </PreviewFrame>
              </Box>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
              {t('Bản mô phỏng gần đúng — mỗi nền tảng có thể đổi giao diện và lưu bộ nhớ đệm thẻ cũ. Sau khi sửa thẻ, dùng Facebook Sharing Debugger để xoá bộ nhớ đệm.')}
            </Typography>
          </Section>

          <Section title={t('Kiểm tra thẻ ({count} cần sửa)', { count: findings.filter((x) => x.level === 'fail' || x.level === 'warn').length })}>
            <Stack spacing={1.25}>
              {findings.map((x, i) => (
                <CheckLine key={i} level={x.level} title={x.text}>
                  {x.advice}
                </CheckLine>
              ))}
            </Stack>
          </Section>

          <Section title={t('Thẻ tìm thấy ({count})', { count: relevant.length + (meta.title ? 1 : 0) })}>
            <TableWrap>
              <Table size="small">
                <TableBody>
                  {meta.title && (
                    <TableRow>
                      <TableCell sx={{ width: { sm: 220 }, fontWeight: 600 }}>
                        <Code>{'<title>'}</Code>
                      </TableCell>
                      <TableCell>{meta.title}</TableCell>
                    </TableRow>
                  )}
                  {relevant.flatMap(([k, values]) =>
                    values.map((v, i) => (
                      <TableRow key={`${k}-${i}`}>
                        <TableCell sx={{ width: { sm: 220 }, verticalAlign: 'top', fontWeight: 600 }}>
                          <Code>{k}</Code>
                        </TableCell>
                        <TableCell sx={{ minWidth: 220, overflowWrap: 'anywhere' }}>{v}</TableCell>
                      </TableRow>
                    )),
                  )}
                </TableBody>
              </Table>
            </TableWrap>
          </Section>
        </>
      )}
    </Stack>
  )
}
