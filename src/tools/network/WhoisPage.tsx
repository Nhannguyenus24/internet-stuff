import { useState } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { locale, t, tRich } from '../../i18n/index.ts'
import { Code, KV, MONO, QueryForm, Section } from './common.tsx'
import { netApi, useNetServer } from './lib/api.ts'
import { cleanHost, isDomain, toUnicodeHost } from './lib/host.ts'
import { daysUntil, formatDate, useAsync } from './lib/util.ts'

// --- Kiểu dữ liệu RDAP (RFC 9083), chỉ phần dùng tới ---
interface RdapEntity {
  roles?: string[]
  handle?: string
  vcardArray?: [string, [string, unknown, string, unknown][]]
  publicIds?: { type: string; identifier: string }[]
  entities?: RdapEntity[]
}
interface RdapDomain {
  ldhName?: string
  unicodeName?: string
  handle?: string
  status?: string[]
  events?: { eventAction: string; eventDate: string }[]
  nameservers?: { ldhName?: string }[]
  entities?: RdapEntity[]
  secureDNS?: { delegationSigned?: boolean }
  port43?: string
}

interface Outcome {
  domain: string
  via: 'browser' | 'server'
  rdap?: { url: string; data: RdapDomain; domain: string }
  whois?: { server: string; text: string; domain: string }
  /** Lý do không có dữ liệu */
  problems: string[]
  checkedAt: number
}

let bootstrap: Promise<[string[], string[]][]> | undefined

async function rdapBase(tld: string): Promise<string | null> {
  bootstrap ??= fetch('https://data.iana.org/rdap/dns.json')
    .then((r) => r.json())
    .then((j: { services: [string[], string[]][] }) => j.services)
  let services: [string[], string[]][]
  try {
    services = await bootstrap
  } catch (e) {
    bootstrap = undefined
    throw e
  }
  const bases = services.find(([tlds]) => tlds.includes(tld))?.[1]
  if (!bases) return null
  // Trang https không gọi được RDAP http:// (mixed content) → ưu tiên https
  return bases.find((b) => b.startsWith('https://')) ?? null
}

/** Hỏi RDAP thẳng từ trình duyệt. Trả null nếu TLD không có RDAP (https). */
async function rdapFromBrowser(host: string): Promise<Outcome['rdap'] | 'not-found' | null> {
  const labels = host.split('.')
  const base = await rdapBase(labels[labels.length - 1])
  if (!base) return null
  // Không có danh sách public-suffix: thử tên đầy đủ, 404 thì bỏ dần nhãn bên trái
  for (let i = 0; i <= labels.length - 2 && i < 4; i++) {
    const name = labels.slice(i).join('.')
    const url = `${base.replace(/\/?$/, '/')}domain/${name}`
    const res = await fetch(url, { headers: { accept: 'application/rdap+json' } })
    if (res.ok) return { url, data: (await res.json()) as RdapDomain, domain: name }
    if (res.status !== 404 && res.status !== 400) throw new Error(t('Máy chủ RDAP trả về mã {status}.', { status: res.status }))
  }
  return 'not-found'
}

function vcard(e: RdapEntity | undefined, field: string): string | undefined {
  const v = e?.vcardArray?.[1]?.find((p) => p[0] === field)?.[3]
  return typeof v === 'string' ? v.replace(/^(mailto|tel):/, '') : undefined
}

const findEntity = (list: RdapEntity[] | undefined, role: string) => list?.find((e) => e.roles?.includes(role))

const STATUS_VI: Record<string, string> = {
  active: t('đang hoạt động'),
  inactive: t('chưa kích hoạt'),
  'client transfer prohibited': t('khoá chuyển nhà đăng ký'),
  'client delete prohibited': t('khoá xoá'),
  'client update prohibited': t('khoá cập nhật'),
  'server transfer prohibited': t('registry khoá chuyển'),
  'server delete prohibited': t('registry khoá xoá'),
  'server update prohibited': t('registry khoá cập nhật'),
  'client hold': t('bị nhà đăng ký tạm ngưng'),
  'server hold': t('bị registry tạm ngưng'),
  'redemption period': t('đang trong thời gian chuộc lại'),
  'pending delete': t('chờ xoá'),
  'pending transfer': t('đang chuyển nhà đăng ký'),
  'auto renew period': t('vừa tự gia hạn'),
  'renew period': t('vừa gia hạn'),
  'add period': t('vừa đăng ký'),
}

export default function WhoisPage() {
  const server = useNetServer()
  const [input, setInput] = useState('')
  const query = useAsync<Outcome>()

  const lookup = async (): Promise<Omit<Outcome, 'checkedAt'>> => {
    const host = cleanHost(input)
    if (!host || !isDomain(host)) throw new Error(t('Nhập một tên miền, ví dụ example.com.'))
    const problems: string[] = []
    const tld = host.slice(host.lastIndexOf('.') + 1)
    // 1) RDAP thẳng từ trình duyệt (chạy được cả khi app là trang tĩnh)
    try {
      const rdap = await rdapFromBrowser(host)
      if (rdap && rdap !== 'not-found') return { domain: host, via: 'browser', rdap, problems }
      problems.push(
        rdap === 'not-found'
          ? t('Không tìm thấy tên miền này trong RDAP (có thể chưa được đăng ký).')
          : t('Tên miền .{tld} chưa có dịch vụ RDAP trong danh mục của IANA.', { tld }),
      )
    } catch (e) {
      problems.push(
        e instanceof TypeError
          ? t('Trình duyệt không gọi được máy chủ RDAP của tên miền này (bị chặn CORS hoặc lỗi mạng).')
          : e instanceof Error
            ? e.message
            : String(e),
      )
    }
    // 2) Nhờ API đi kèm dev server: RDAP phía server, không có thì WHOIS cổng 43
    if (server.state !== 'ok') {
      problems.push(t('Tra WHOIS kiểu cũ (cổng 43) cần chạy app bằng npm run dev hoặc vite preview.'))
      return { domain: host, via: 'browser', problems }
    }
    const r = await netApi<{
      rdap: Outcome['rdap'] | null
      rdapError: string | null
      whois: Outcome['whois'] | null
      whoisError: string | null
    }>('whois', { domain: host })
    if (r.rdap) return { domain: host, via: 'server', rdap: r.rdap, problems: [] }
    if (r.whois) return { domain: host, via: 'server', whois: r.whois, problems: [] }
    const all = [...new Set([...problems, r.rdapError, r.whoisError].filter((x): x is string => Boolean(x)))]
    return { domain: host, via: 'server', problems: all }
  }

  const submit = () =>
    query.run(async () => ({ ...(await lookup()), checkedAt: Date.now() }))

  const out = query.data
  const d = out?.rdap?.data
  const event = (action: string) => d?.events?.find((e) => e.eventAction === action)?.eventDate
  const registrar = findEntity(d?.entities, 'registrar')
  const abuse = findEntity(registrar?.entities, 'abuse')
  const registrant = findEntity(d?.entities, 'registrant')
  const expiry = event('expiration')
  const days = out && expiry ? daysUntil(expiry, out.checkedAt) : null
  const ianaId = registrar?.publicIds?.find((p) => /iana/i.test(p.type))?.identifier
  const raw = d ? JSON.stringify(d, null, 2) : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('WHOIS Lookup')}
        description={t('Xem thông tin đăng ký của một tên miền: nhà đăng ký, ngày đăng ký, ngày hết hạn, trạng thái, nameserver.')}
        privacy="online"
        note={t('Tên miền bạn nhập được gửi tới IANA (data.iana.org, để tìm máy chủ) và máy chủ RDAP/WHOIS của cơ quan quản lý đuôi tên miền đó.')}
      />
      <QueryForm
        label={t('Tên miền')}
        placeholder="example.com"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={query.loading}
        button={t('Tra cứu')}
      />

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {out && !out.rdap && !out.whois && (
        <Alert severity="warning">
          <b>{t('Không lấy được thông tin đăng ký của {domain}.', { domain: toUnicodeHost(out.domain) })}</b>
          <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
            {out.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </Box>
          {t('Một số đuôi tên miền quốc gia (ví dụ .vn) không mở RDAP hay WHOIS công khai — hãy tra trên trang tra cứu của chính cơ quan quản lý đuôi đó.')}
        </Alert>
      )}

      {out?.rdap && d && (
        <>
          {days !== null && (
            <Alert severity={days < 0 ? 'error' : days < 30 ? 'warning' : 'info'}>
              {days < 0
                ? t('Tên miền đã quá hạn {days} ngày ({date}).', { days: Math.abs(days), date: formatDate(expiry) })
                : tRich('Còn <b>{days} ngày</b> đến hạn — hết hạn {date}.', {
                    b: (c) => <b>{c}</b>,
                    days: days.toLocaleString(locale()),
                    date: formatDate(expiry),
                  })}
            </Alert>
          )}
          <Section title={tRich('Đăng ký của <code>{domain}</code>', { code: (c) => <Code>{c}</Code>, domain: toUnicodeHost((d.ldhName ?? out.rdap.domain).toLowerCase()) })}>
            <KV
              rows={[
                [t('Nhà đăng ký'), vcard(registrar, 'fn') ?? registrar?.handle ?? '—'],
                ...(ianaId ? ([[t('Mã IANA'), ianaId]] as [string, string][]) : []),
                [t('Ngày đăng ký'), formatDate(event('registration'))],
                [t('Cập nhật gần nhất'), formatDate(event('last changed'))],
                [t('Ngày hết hạn'), formatDate(expiry)],
                [
                  t('Trạng thái'),
                  <Stack key="st" direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {(d.status ?? []).map((s) => (
                      <Chip key={s} size="small" variant="outlined" label={STATUS_VI[s] ? `${STATUS_VI[s]} (${s})` : s} />
                    ))}
                    {(d.status ?? []).length === 0 && '—'}
                  </Stack>,
                ],
                [
                  'Nameserver',
                  <Stack key="ns" spacing={0.25}>
                    {(d.nameservers ?? []).map((n) => (
                      <Code key={n.ldhName}>{n.ldhName?.toLowerCase()}</Code>
                    ))}
                    {(d.nameservers ?? []).length === 0 && '—'}
                  </Stack>,
                ],
                ['DNSSEC', d.secureDNS?.delegationSigned ? t('đã ký') : t('chưa ký')],
                [t('Chủ sở hữu'), vcard(registrant, 'fn') ?? vcard(registrant, 'org') ?? t('được ẩn (bảo vệ quyền riêng tư)')],
                ...(abuse
                  ? ([[t('Báo cáo lạm dụng'), [vcard(abuse, 'email'), vcard(abuse, 'tel')].filter(Boolean).join(' · ') || '—']] as [string, string][])
                  : []),
              ]}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
              {out.via === 'browser'
                ? tRich('Nguồn: <code>{url}</code> (gọi từ trình duyệt)', { code: (c) => <Code>{c}</Code>, url: out.rdap.url })
                : tRich('Nguồn: <code>{url}</code> (gọi qua API của app)', { code: (c) => <Code>{c}</Code>, url: out.rdap.url })}
            </Typography>
          </Section>
          <Accordion variant="outlined" disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>{t('Dữ liệu RDAP gốc (JSON)')}</AccordionSummary>
            <AccordionDetails>
              <CopyButton label={t('Chép JSON')} text={raw} />
              <Box component="pre" sx={{ m: 0, mt: 1, fontFamily: MONO, fontSize: '0.9375rem', overflowX: 'auto', maxHeight: 480 }}>
                {raw}
              </Box>
            </AccordionDetails>
          </Accordion>
        </>
      )}

      {out?.whois && (
        <Section
          title={tRich('WHOIS của <code>{domain}</code>', { code: (c) => <Code>{c}</Code>, domain: out.whois.domain })}
          action={<CopyButton label={t('Chép')} text={out.whois.text} />}
        >
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            {tRich('Đuôi tên miền này chưa có RDAP nên dùng WHOIS kiểu cũ (văn bản thô) từ <code>{server}</code>.', {
              code: (c) => <Code>{c}</Code>,
              server: out.whois.server,
            })}
          </Typography>
          <Box component="pre" sx={{ m: 0, fontFamily: MONO, fontSize: '0.9375rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 520, overflowY: 'auto' }}>
            {out.whois.text.trim() || t('(máy chủ WHOIS không trả về gì)')}
          </Box>
        </Section>
      )}
    </Stack>
  )
}
