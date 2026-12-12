import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, KV, QueryForm, Section, ServerGate } from './common.tsx'
import { netApi, useNetServer } from './lib/api.ts'
import { cleanHost, stripBrackets } from './lib/host.ts'
import { daysUntil, formatDate, useAsync } from './lib/util.ts'

interface Cert {
  subject: Record<string, string | string[]>
  issuer: Record<string, string | string[]>
  validFrom: string
  validTo: string
  serialNumber: string
  fingerprint256: string
  altNames: string[]
  keyType: string | null
  keyBits: number | null
  isCa: boolean
}

interface SslResult {
  host: string
  port: number
  ip: string
  ms: number
  protocol: string | null
  cipher: string | null
  alpn: string | null
  chainValid: boolean
  chainError: string | null
  nameMatch: boolean
  nameError: string | null
  chain: Cert[]
  /** Thời điểm kiểm tra (ms) — mốc để đếm ngày còn lại */
  checkedAt: number
}

const PORTS = [443, 8443, 465, 993, 995, 853]

const CHAIN_ERRORS: Record<string, string> = {
  CERT_HAS_EXPIRED: t('chứng chỉ đã hết hạn'),
  CERT_NOT_YET_VALID: t('chứng chỉ chưa đến ngày có hiệu lực'),
  DEPTH_ZERO_SELF_SIGNED_CERT: t('chứng chỉ tự ký'),
  SELF_SIGNED_CERT_IN_CHAIN: t('chuỗi có chứng chỉ tự ký không được tin cậy'),
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: t('thiếu chứng chỉ trung gian'),
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: t('không tìm thấy CA phát hành (thiếu chứng chỉ trung gian?)'),
  CERT_REVOKED: t('chứng chỉ đã bị thu hồi'),
}

const name = (dn: Record<string, string | string[]>) => {
  const pick = (k: string) => (Array.isArray(dn[k]) ? (dn[k] as string[]).join(', ') : (dn[k] as string | undefined))
  return [pick('CN'), pick('O')].filter(Boolean).join(' — ') || t('(không tên)')
}

export default function SslCheckerPage() {
  const server = useNetServer()
  const [input, setInput] = useState('')
  const [port, setPort] = useState(443)
  const query = useAsync<SslResult>()

  const submit = () =>
    query.run(async () => {
      const host = cleanHost(input)
      if (!host) throw new Error(t('Nhập một tên miền, ví dụ example.com.'))
      const r = await netApi<Omit<SslResult, 'checkedAt'>>('ssl', { host: stripBrackets(host), port: String(port) })
      return { ...r, checkedAt: Date.now() }
    })

  const r = query.data
  const leaf = r?.chain[0]
  const days = r && leaf ? daysUntil(leaf.validTo, r.checkedAt) : 0
  const notYet = r && leaf ? new Date(leaf.validFrom).getTime() > r.checkedAt : false
  const ok = r ? r.chainValid && r.nameMatch && days >= 0 && !notYet : false
  const severity = !ok ? 'error' : days < 15 ? 'error' : days < 30 ? 'warning' : 'success'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('SSL Checker')}
        description={t('Kiểm tra chứng chỉ SSL/TLS của một máy chủ: ngày hết hạn, tên miền được bảo vệ, chuỗi chứng chỉ, giao thức.')}
        privacy="online"
        note={t('Máy của bạn (qua API đi kèm dev server) kết nối TLS thẳng tới máy chủ cần kiểm tra — không qua dịch vụ thứ ba.')}
      />
      <ServerGate server={server}>
        <QueryForm
          label={t('Tên miền')}
          placeholder="example.com"
          value={input}
          onChange={setInput}
          onSubmit={submit}
          loading={query.loading}
        >
          <TextField
            select
            size="small"
            label={t('Cổng')}
            value={port}
            onChange={(e) => setPort(Number(e.target.value))}
            sx={{ width: 140 }}
          >
            {PORTS.map((p) => (
              <MenuItem key={p} value={p}>
                {p}
              </MenuItem>
            ))}
          </TextField>
        </QueryForm>
      </ServerGate>

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {r && leaf && (
        <>
          <Alert severity={severity}>
            {!r.chainValid && (
              <div>
                {tRich('<b>Chứng chỉ không được tin cậy:</b> {reason}.', {
                  b: (c) => <b>{c}</b>,
                  reason:
                    r.chainError && CHAIN_ERRORS[r.chainError]
                      ? `${CHAIN_ERRORS[r.chainError]} (${r.chainError})`
                      : (r.chainError ?? ''),
                })}
              </div>
            )}
            {!r.nameMatch && (
              <div>
                {tRich('<b>Sai tên miền:</b> chứng chỉ không cấp cho <code>{host}</code>.', {
                  b: (c) => <b>{c}</b>,
                  code: (c) => <Code>{c}</Code>,
                  host: r.host,
                })}
              </div>
            )}
            {notYet && <div>{t('Chứng chỉ chưa đến ngày có hiệu lực.')}</div>}
            {days < 0 ? (
              <div>
                {tRich('<b>Đã hết hạn {days} ngày trước</b> ({date}).', {
                  b: (c) => <b>{c}</b>,
                  days: Math.abs(days),
                  date: formatDate(leaf.validTo),
                })}
              </div>
            ) : (
              <div>
                {ok && <b>{t('Chứng chỉ hợp lệ.')} </b>}
                {tRich('Còn <b>{days} ngày</b> — hết hạn {date}.', {
                  b: (c) => <b>{c}</b>,
                  days,
                  date: formatDate(leaf.validTo),
                })}
                {ok && days < 30 ? ` ${t('Nên gia hạn sớm.')}` : ''}
              </div>
            )}
          </Alert>

          <Section title={t('Chứng chỉ')}>
            <KV
              rows={[
                [t('Cấp cho'), name(leaf.subject)],
                [t('Cấp bởi'), name(leaf.issuer)],
                [t('Có hiệu lực từ'), formatDate(leaf.validFrom)],
                [t('Hết hạn'), formatDate(leaf.validTo)],
                [
                  t('Tên miền được bảo vệ ({count})', { count: leaf.altNames.length }),
                  <Stack key="san" direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {leaf.altNames.slice(0, 60).map((n) => (
                      <Chip key={n} size="small" variant="outlined" label={n} />
                    ))}
                    {leaf.altNames.length > 60 && <Chip size="small" label={`+${leaf.altNames.length - 60}`} />}
                  </Stack>,
                ],
                [t('Khoá'), [leaf.keyType, leaf.keyBits ? `${leaf.keyBits} bit` : null].filter(Boolean).join(', ') || '—'],
                [t('Số sê-ri'), <Code key="sn">{leaf.serialNumber}</Code>],
                [t('Vân tay SHA-256'), <Code key="fp">{leaf.fingerprint256}</Code>],
              ]}
            />
          </Section>

          <Section title={t('Kết nối')}>
            <KV
              rows={[
                [t('Máy chủ'), <Code key="h">{r.host}:{r.port} ({r.ip})</Code>],
                [t('Giao thức'), r.protocol ?? '—'],
                [t('Bộ mã hoá'), <Code key="c">{r.cipher ?? '—'}</Code>],
                ['ALPN', r.alpn ?? '—'],
                [t('Thời gian bắt tay'), `${r.ms} ms`],
              ]}
            />
          </Section>

          <Section title={t('Chuỗi chứng chỉ ({count})', { count: r.chain.length })}>
            <Stack spacing={1.5}>
              {r.chain.map((c, i) => (
                <Box key={c.fingerprint256} sx={{ pl: 2, borderLeft: 3, borderColor: i === 0 ? 'primary.main' : 'divider' }}>
                  <Typography variant="body2" component="div" sx={{ fontWeight: 600 }}>
                    {i + 1}. {name(c.subject)}{' '}
                    <Chip
                      size="small"
                      variant="outlined"
                      label={i === 0 ? t('Máy chủ') : name(c.subject) === name(c.issuer) ? t('CA gốc') : t('CA trung gian')}
                      sx={{ ml: 0.5 }}
                    />
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {t('Cấp bởi {issuer} · hết hạn {date}', { issuer: name(c.issuer), date: formatDate(c.validTo) })}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Section>
        </>
      )}
    </Stack>
  )
}
