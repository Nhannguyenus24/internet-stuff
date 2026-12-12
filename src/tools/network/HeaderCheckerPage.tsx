import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, KV, QueryForm, Section, ServerGate, TableWrap } from './common.tsx'
import { netApi, useNetServer } from './lib/api.ts'
import { cleanUrl } from './lib/host.ts'
import { statusColor, useAsync } from './lib/util.ts'

interface HeadersResult {
  url: string
  method: 'HEAD' | 'GET'
  status: number
  statusText: string
  httpVersion: string
  headers: [string, string][]
  ms: number
  ip: string
  tlsAuthorized?: boolean
  tlsError?: string
}

const SECURITY: { header: string; label: string; why: string; httpsOnly?: boolean }[] = [
  { header: 'strict-transport-security', label: 'Strict-Transport-Security (HSTS)', why: t('Buộc trình duyệt luôn dùng HTTPS cho trang này.'), httpsOnly: true },
  { header: 'content-security-policy', label: 'Content-Security-Policy', why: t('Giới hạn nguồn script/tài nguyên, giảm rủi ro XSS.') },
  { header: 'x-content-type-options', label: 'X-Content-Type-Options', why: t('Chặn trình duyệt tự đoán kiểu nội dung (nên là nosniff).') },
  { header: 'x-frame-options', label: 'X-Frame-Options', why: t('Chống nhúng trang vào iframe (clickjacking). CSP frame-ancestors cũng thay được.') },
  { header: 'referrer-policy', label: 'Referrer-Policy', why: t('Kiểm soát thông tin Referer gửi sang trang khác.') },
  { header: 'permissions-policy', label: 'Permissions-Policy', why: t('Giới hạn quyền camera, micro, vị trí… của trang và iframe.') },
]

export default function HeaderCheckerPage() {
  const server = useNetServer()
  const [input, setInput] = useState('')
  const query = useAsync<HeadersResult>()

  const submit = () =>
    query.run(async () => {
      const url = cleanUrl(input)
      if (!url) throw new Error(t('URL không hợp lệ — cần dạng https://example.com/duong-dan.'))
      return netApi<HeadersResult>('headers', { url })
    })

  const r = query.data
  const find = (h: string) => r?.headers.find(([k]) => k.toLowerCase() === h)?.[1]
  const https = r?.url.startsWith('https:')
  const csp = find('content-security-policy') ?? ''
  const checks = r
    ? SECURITY.filter((s) => !s.httpsOnly || https).map((s) => {
        const value = find(s.header)
        const viaCsp = s.header === 'x-frame-options' && !value && /frame-ancestors/i.test(csp)
        return { ...s, value: viaCsp ? t('(đã có frame-ancestors trong CSP)') : value, ok: Boolean(value) || viaCsp }
      })
    : []
  const passed = checks.filter((c) => c.ok).length

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('HTTP Header Checker')}
        description={t('Xem mã trạng thái và toàn bộ response header của một URL, kèm bảng kiểm các header bảo mật.')}
        privacy="online"
        note={t('Máy của bạn (qua API đi kèm dev server) gửi một yêu cầu HEAD/GET thẳng tới URL cần kiểm tra — không qua dịch vụ thứ ba, không tải nội dung trang.')}
      />
      <ServerGate server={server}>
        <QueryForm
          label="URL"
          placeholder="https://example.com/"
          value={input}
          onChange={setInput}
          onSubmit={submit}
          loading={query.loading}
        />
      </ServerGate>

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {r && (
        <>
          <Section>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip color={statusColor(r.status)} label={`${r.status} ${r.statusText}`} sx={{ fontWeight: 700 }} />
              <Typography variant="body2" color="text.secondary">
                HTTP/{r.httpVersion} · {r.method} · {r.ms} ms
              </Typography>
            </Stack>
            <KV
              rows={[
                ['URL', <Code key="u">{r.url}</Code>],
                [t('IP máy chủ'), <Code key="i">{r.ip}</Code>],
                ...(r.tlsError
                  ? ([['TLS', <Typography key="t" variant="body2" color="error">{t('Chứng chỉ không hợp lệ: {error}', { error: r.tlsError })}</Typography>]] as [string, ReactNode][])
                  : []),
              ]}
            />
            {r.status >= 300 && r.status < 400 && find('location') && (
              <Alert severity="info" sx={{ mt: 2 }}>
                {tRich('URL này chuyển hướng tới <code>{location}</code> — dùng Redirect Checker để xem cả chuỗi.', {
                  code: (c) => <Code>{c}</Code>,
                  location: find('location') ?? '',
                })}
              </Alert>
            )}
          </Section>

          <Section
            title={t('Response headers ({count})', { count: r.headers.length })}
            action={<CopyButton label={t('Chép tất cả')} text={r.headers.map(([k, v]) => `${k}: ${v}`).join('\n')} />}
          >
            <TableWrap>
              <Table size="small">
                <TableBody>
                  {r.headers.map(([k, v], i) => (
                    <TableRow key={i}>
                      <TableCell sx={{ width: { sm: 260 }, verticalAlign: 'top', fontWeight: 600 }}>
                        <Code>{k}</Code>
                      </TableCell>
                      <TableCell sx={{ minWidth: 240 }}>
                        <Code>{v}</Code>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          </Section>

          <Section title={t('Header bảo mật ({passed}/{total})', { passed, total: checks.length })}>
            <Stack spacing={1.5}>
              {checks.map((c) => (
                <Stack key={c.header} direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                  {c.ok ? <CheckCircleIcon color="success" fontSize="small" /> : <HighlightOffIcon color="error" fontSize="small" />}
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {c.label} {!c.ok && <Typography component="span" variant="body2" color="error">{t('— thiếu')}</Typography>}
                    </Typography>
                    {c.value && <Code>{c.value}</Code>}
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {c.why}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          </Section>
        </>
      )}
    </Stack>
  )
}
