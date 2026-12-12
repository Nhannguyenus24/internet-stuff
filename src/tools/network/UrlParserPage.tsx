import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, KV, MONO, Section } from './common.tsx'
import { toUnicodeHost } from './lib/host.ts'

const SAMPLE = 'https://user@www.example.com:8443/docs/h%C6%B0%E1%BB%9Bng-d%E1%BA%ABn/index.html?q=xin+ch%C3%A0o&tag=a&tag=b&page=2#phan-3'

const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443', 'ftp:': '21', 'ws:': '80', 'wss:': '443' }

function parse(input: string): { url: URL; assumedScheme: boolean } | null {
  const s = input.trim()
  if (!s) return null
  try {
    return { url: new URL(s), assumedScheme: false }
  } catch {
    // Thiếu scheme (vd "example.com/a?b=1") → thử coi là https
    try {
      if (/^[^\s/?#]+\.[^\s/?#]+/.test(s)) return { url: new URL(`https://${s}`), assumedScheme: true }
    } catch {
      // rơi xuống null
    }
    return null
  }
}

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export default function UrlParserPage() {
  const [input, setInput] = useState(SAMPLE)
  const parsed = parse(input)
  const url = parsed?.url
  const params = url ? [...url.searchParams.entries()] : []

  /** Ghi lại danh sách tham số vào URL rồi cập nhật ô nhập. */
  const writeParams = (next: [string, string][]) => {
    if (!url) return
    const copy = new URL(url.href)
    copy.search = new URLSearchParams(next).toString()
    setInput(copy.href)
  }
  const editParam = (index: number, pos: 0 | 1, value: string) =>
    writeParams(params.map((p, i) => (i === index ? (pos === 0 ? [value, p[1]] : [p[0], value]) : p)))

  const unicodeHost = url ? toUnicodeHost(url.hostname) : ''
  const segments = url ? url.pathname.split('/').filter((s, i) => i > 0 && (s !== '' || i < url.pathname.split('/').length - 1)) : []
  const duplicates = new Set(params.map(([k]) => k).filter((k, i, all) => all.indexOf(k) !== i))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('URL Parser')}
        description={t('Tách một URL thành giao thức, tên máy chủ, cổng, đường dẫn, tham số truy vấn và hash. Sửa tham số để dựng lại URL.')}
      />
      <CodeField
        label="URL"
        value={input}
        onChange={setInput}
        minRows={2}
        maxRows={6}
        placeholder="https://example.com/duong-dan?khoa=gia-tri#hash"
        error={Boolean(input.trim()) && !url}
        helperText={input.trim() && !url ? t('Không phân tích được — đây không phải URL hợp lệ.') : undefined}
        actions={
          <Button size="small" onClick={() => setInput(SAMPLE)}>
            {t('Dán mẫu')}
          </Button>
        }
      />

      {parsed?.assumedScheme && (
        <Alert severity="info">{tRich('URL thiếu giao thức nên được hiểu là <code>https://</code>.', { code: (c) => <Code>{c}</Code> })}</Alert>
      )}

      {url && (
        <>
          <Section title={t('Các thành phần')}>
            <KV
              rows={[
                [t('Giao thức'), <Code key="p">{url.protocol.replace(/:$/, '')}</Code>],
                ...(url.username
                  ? ([[t('Tên đăng nhập'), <Code key="u">{safeDecode(url.username)}</Code>]] as [string, ReactNode][])
                  : []),
                ...(url.password
                  ? ([[t('Mật khẩu'), <Code key="pw">{'•'.repeat(Math.min(url.password.length, 12))} {t('(có trong URL)')}</Code>]] as [string, ReactNode][])
                  : []),
                [t('Tên máy chủ'), <Code key="h">{url.hostname || '—'}</Code>],
                ...(unicodeHost !== url.hostname
                  ? ([[t('Dạng Unicode (IDN)'), <Code key="hu">{unicodeHost}</Code>]] as [string, ReactNode][])
                  : []),
                [
                  t('Cổng'),
                  url.port ? (
                    <Code key="po">{url.port}</Code>
                  ) : DEFAULT_PORTS[url.protocol] ? (
                    <span key="po">
                      {tRich('<code>{port}</code> (mặc định của {scheme})', {
                        code: (c) => <Code>{c}</Code>,
                        port: DEFAULT_PORTS[url.protocol],
                        scheme: url.protocol.replace(/:$/, ''),
                      })}
                    </span>
                  ) : (
                    '—'
                  ),
                ],
                ['Origin', <Code key="o">{url.origin === 'null' ? t('— (giao thức này không có origin)') : url.origin}</Code>],
                [t('Đường dẫn'), <Code key="pa">{url.pathname || '—'}</Code>],
                ...(safeDecode(url.pathname) !== url.pathname
                  ? ([[t('Đường dẫn (đã giải mã)'), <Code key="pd">{safeDecode(url.pathname)}</Code>]] as [string, ReactNode][])
                  : []),
                [t('Chuỗi truy vấn'), <Code key="q">{url.search || '—'}</Code>],
                ['Hash', <Code key="ha">{url.hash ? safeDecode(url.hash) : '—'}</Code>],
              ]}
            />
          </Section>

          {segments.length > 0 && (
            <Section title={t('Các đoạn của đường dẫn ({count})', { count: segments.length })}>
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                {segments.map((s, i) => (
                  <Stack key={i} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Typography color="text.disabled">/</Typography>
                    <Box sx={{ px: 1, py: 0.25, borderRadius: 1, bgcolor: 'action.hover', fontFamily: MONO, fontSize: '0.9375rem', overflowWrap: 'anywhere' }}>
                      {safeDecode(s) || t('(rỗng)')}
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </Section>
          )}

          <Section
            title={t('Tham số truy vấn ({count})', { count: params.length })}
            action={
              <Button size="small" startIcon={<AddIcon />} onClick={() => writeParams([...params, ['khoa', 'gia-tri']])}>
                {t('Thêm')}
              </Button>
            }
          >
            {params.length === 0 ? (
              <Typography variant="body2" color="text.secondary">{t('URL này không có tham số truy vấn.')}</Typography>
            ) : (
              <Stack spacing={1.5}>
                {params.map(([k, v], i) => (
                  <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <TextField
                      size="small"
                      label={i === 0 ? t('Khoá') : undefined}
                      value={k}
                      onChange={(e) => editParam(i, 0, e.target.value)}
                      color={duplicates.has(k) ? 'warning' : undefined}
                      focused={duplicates.has(k) || undefined}
                      sx={{ width: '35%', minWidth: 90 }}
                      slotProps={{ htmlInput: { spellCheck: false, 'aria-label': t('Khoá tham số {index}', { index: i + 1 }), style: { fontFamily: MONO, fontSize: '0.9375rem' } } }}
                    />
                    <TextField
                      size="small"
                      label={i === 0 ? t('Giá trị (đã giải mã)') : undefined}
                      value={v}
                      onChange={(e) => editParam(i, 1, e.target.value)}
                      sx={{ flexGrow: 1, minWidth: 0 }}
                      slotProps={{ htmlInput: { spellCheck: false, 'aria-label': t('Giá trị tham số {index}', { index: i + 1 }), style: { fontFamily: MONO, fontSize: '0.9375rem' } } }}
                    />
                    <IconButton
                      size="small"
                      aria-label={t('Xoá tham số {name}', { name: k })}
                      onClick={() => writeParams(params.filter((_, j) => j !== i))}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
                {duplicates.size > 0 && (
                  <Typography variant="caption" color="warning.main">
                    {t('Khoá lặp lại: {keys} — mỗi phía máy chủ xử lý khác nhau (lấy giá trị đầu, cuối, hoặc gộp thành mảng).', {
                      keys: [...duplicates].join(', '),
                    })}
                  </Typography>
                )}
              </Stack>
            )}
          </Section>

          <Section title={t('URL chuẩn hoá')} action={<CopyButton label={t('Chép')} text={url.href} />}>
            <Code>{url.href}</Code>
          </Section>
        </>
      )}
    </Stack>
  )
}
