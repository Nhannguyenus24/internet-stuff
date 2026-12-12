import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import SouthIcon from '@mui/icons-material/South'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, QueryForm, Section, ServerGate } from './common.tsx'
import { netApi, useNetServer } from './lib/api.ts'
import { cleanUrl } from './lib/host.ts'
import { statusColor, useAsync } from './lib/util.ts'

interface Hop {
  url: string
  status: number
  statusText: string
  location: string | null
  ms: number
  ip: string
  server: string | null
  tlsError: string | null
}

interface RedirectResult {
  hops: Hop[]
  finalUrl: string
  loop: boolean
  truncated: boolean
  stopReason: string | null
}

const KIND: Record<number, string> = {
  301: t('chuyển hướng vĩnh viễn'),
  302: t('chuyển hướng tạm thời'),
  303: t('chuyển hướng tạm thời (đổi sang GET)'),
  307: t('chuyển hướng tạm thời (giữ phương thức)'),
  308: t('chuyển hướng vĩnh viễn (giữ phương thức)'),
}

export default function RedirectCheckerPage() {
  const server = useNetServer()
  const [input, setInput] = useState('')
  const query = useAsync<RedirectResult>()

  const submit = () =>
    query.run(async () => {
      // Không tự thêm https:// — người dùng thường muốn kiểm tra chính bản http://
      const raw = input.trim()
      const url = cleanUrl(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `http://${raw}`)
      if (!url) throw new Error(t('URL không hợp lệ — cần dạng http://example.com/.'))
      return netApi<RedirectResult>('redirects', { url })
    })

  const r = query.data
  const redirects = r ? r.hops.filter((h) => h.status >= 300 && h.status < 400 && h.location).length : 0
  const total = r ? r.hops.reduce((n, h) => n + h.ms, 0) : 0
  const upgraded = r ? r.hops[0]?.url.startsWith('http:') && r.finalUrl.startsWith('https:') : false
  const downgraded = r ? r.hops.some((h, i) => h.url.startsWith('https:') && r.hops[i + 1]?.url.startsWith('http:')) : false
  const last = r?.hops[r.hops.length - 1]

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Redirect Checker')}
        description={t('Theo dõi chuỗi chuyển hướng của một URL từng bước một: mã trạng thái, đích đến và thời gian mỗi chặng.')}
        privacy="online"
        note={t('Máy của bạn (qua API đi kèm dev server) gọi thẳng tới từng URL trong chuỗi — không qua dịch vụ thứ ba, không tải nội dung trang.')}
      />
      <ServerGate server={server}>
        <QueryForm
          label="URL"
          placeholder="http://example.com/"
          value={input}
          onChange={setInput}
          onSubmit={submit}
          loading={query.loading}
        />
      </ServerGate>

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {r && last && (
        <>
          <Alert severity={r.loop || r.truncated || r.stopReason || last.status >= 400 ? 'warning' : 'success'}>
            {redirects === 0 ? t('Không có chuyển hướng nào.') : t('{count} lần chuyển hướng, tổng {total} ms.', { count: redirects, total })}{' '}
            {r.loop && <b>{t('Phát hiện vòng lặp chuyển hướng.')} </b>}
            {r.truncated && <b>{t('Dừng sau 10 chặng — chuỗi quá dài.')} </b>}
            {r.stopReason && <b>{r.stopReason} </b>}
            {upgraded && `${t('HTTP được nâng lên HTTPS.')} `}
            {downgraded && <b>{t('Có chặng hạ từ HTTPS xuống HTTP.')} </b>}
            {tRich('Điểm cuối: <code>{url}</code> ({status}).', { code: (c) => <Code>{c}</Code>, url: r.finalUrl, status: last.status })}
          </Alert>

          <Section title={t('Chuỗi chuyển hướng')}>
            <Stack spacing={1}>
              {r.hops.map((h, i) => (
                <Box key={i}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                    <Chip
                      size="small"
                      color={statusColor(h.status)}
                      label={h.status}
                      sx={{ fontWeight: 700, minWidth: 48, mt: 0.25 }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Code>{h.url}</Code>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {h.statusText}
                        {KIND[h.status] && h.location ? ` — ${KIND[h.status]}` : ''} · {h.ms} ms · {h.ip}
                        {h.server ? ` · ${h.server}` : ''}
                      </Typography>
                      {h.tlsError && (
                        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
                          {t('Chứng chỉ TLS không hợp lệ: {error}', { error: h.tlsError })}
                        </Typography>
                      )}
                    </Box>
                  </Stack>
                  {i < r.hops.length - 1 && <SouthIcon fontSize="small" color="disabled" sx={{ ml: 1.75, mt: 0.5 }} />}
                </Box>
              ))}
              {r.loop && last.location && (
                <Typography variant="body2" color="warning.main">
                  {tRich('↺ quay lại <code>{url}</code> (đã đi qua)', { code: (c) => <Code>{c}</Code>, url: new URL(last.location, last.url).href })}
                </Typography>
              )}
            </Stack>
          </Section>
        </>
      )}
    </Stack>
  )
}
