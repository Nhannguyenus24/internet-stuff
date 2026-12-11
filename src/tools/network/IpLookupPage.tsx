import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Code, KV, QueryForm, Section } from './common.tsx'
import { addressKind, formatIp, ipGroups, parseIp } from './lib/cidr.ts'
import { DOH_PROVIDERS, dohQuery, reverseName } from './lib/doh.ts'
import { cleanHost, isDomain, stripBrackets } from './lib/host.ts'
import { useAsync } from './lib/util.ts'

interface Geo {
  ip: string
  success: boolean
  message?: string
  type?: string
  continent?: string
  country?: string
  country_code?: string
  region?: string
  city?: string
  latitude?: number
  longitude?: number
  postal?: string
  flag?: { emoji?: string }
  connection?: { asn?: number; org?: string; isp?: string; domain?: string }
  timezone?: { id?: string; utc?: string }
}

interface Result {
  ip: string
  /** Tên miền người dùng nhập (nếu có) và các IP khác của nó */
  domain?: string
  otherIps: string[]
  kind: string
  ptr: string[]
  geo?: Geo
  geoError?: string
}

const CLOUDFLARE = DOH_PROVIDERS[0]

async function geoLookup(ip: string): Promise<Geo> {
  let res: Response
  try {
    // Để trống ip = hỏi "IP của tôi": ipwho.is trả về IP công khai của chính kết nối này
    res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`)
  } catch {
    throw new Error('Không kết nối được tới ipwho.is.')
  }
  if (!res.ok) throw new Error(`ipwho.is trả về mã ${res.status}.`)
  const geo = (await res.json()) as Geo
  if (!geo.success) throw new Error(`ipwho.is: ${geo.message ?? 'không tra được IP này'}`)
  return geo
}

async function ptrLookup(ip: string): Promise<string[]> {
  const parsed = parseIp(ip)
  if (!parsed) return []
  const name = parsed.family === 4 ? reverseName(ip) : reverseName('', ipGroups(parsed.value))
  try {
    const r = await dohQuery(CLOUDFLARE, name, 'PTR')
    return r.answers.filter((a) => a.type === 'PTR').map((a) => a.data.replace(/\.$/, ''))
  } catch {
    return []
  }
}

export default function IpLookupPage() {
  const [input, setInput] = useState('')
  const query = useAsync<Result>()

  const lookup = (mine: boolean) =>
    query.run(async () => {
      let ip = ''
      let domain: string | undefined
      let otherIps: string[] = []
      if (!mine) {
        const host = cleanHost(input)
        if (!host) throw new Error('Nhập một địa chỉ IP hoặc tên miền.')
        const literal = parseIp(stripBrackets(host))
        if (literal) {
          ip = formatIp(literal.value, literal.family)
        } else if (isDomain(host)) {
          const [a, aaaa] = await Promise.all([
            dohQuery(CLOUDFLARE, host, 'A'),
            dohQuery(CLOUDFLARE, host, 'AAAA').catch(() => null),
          ])
          const ips = [...a.answers.filter((x) => x.type === 'A'), ...(aaaa?.answers.filter((x) => x.type === 'AAAA') ?? [])].map((x) => x.data)
          if (ips.length === 0) throw new Error(`Tên miền ${host} không có bản ghi A/AAAA nào.`)
          domain = host
          ip = ips[0]
          otherIps = ips.slice(1)
        } else {
          throw new Error('Không phải IP hay tên miền hợp lệ.')
        }
        const kind = addressKind(parseIp(ip)!)
        if (!kind.startsWith('Công khai')) {
          // IP nội bộ/dành riêng: không có gì để tra bên ngoài, và không gửi đi đâu cả
          return { ip, domain, otherIps, kind, ptr: [] }
        }
      }
      let geo: Geo | undefined
      let geoError: string | undefined
      try {
        geo = await geoLookup(ip)
        ip = geo.ip
      } catch (e) {
        if (mine) throw e
        geoError = e instanceof Error ? e.message : String(e)
      }
      const parsed = parseIp(ip)
      return {
        ip,
        domain,
        otherIps,
        kind: parsed ? addressKind(parsed) : '—',
        ptr: await ptrLookup(ip),
        geo,
        geoError,
      }
    })

  const r = query.data
  const g = r?.geo
  const place = g ? [g.city, g.region, g.country].filter(Boolean).join(', ') : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="IP Lookup"
        description="Tra vị trí ước lượng, nhà mạng (ASN/ISP) và tên miền ngược (PTR) của một địa chỉ IP hoặc tên miền."
        privacy="online"
        note="IP cần tra được gửi từ trình duyệt tới ipwho.is (vị trí, nhà mạng) và Cloudflare DNS (bản ghi PTR, phân giải tên miền). IP nội bộ không được gửi đi."
      />
      <QueryForm
        label="Địa chỉ IP hoặc tên miền"
        placeholder="8.8.8.8"
        value={input}
        onChange={setInput}
        onSubmit={() => lookup(false)}
        loading={query.loading}
        button="Tra cứu"
      >
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Button variant="outlined" size="small" disabled={query.loading} onClick={() => lookup(true)}>
            Xem IP của tôi
          </Button>
          <Typography variant="caption" color="text.secondary">
            Bấm nút này sẽ để ipwho.is nhìn thấy IP công khai của bạn — app không tự làm việc đó.
          </Typography>
        </Stack>
      </QueryForm>

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {r && (
        <Section title={<Code>{r.ip}</Code>}>
          {!r.kind.startsWith('Công khai') && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Đây là địa chỉ thuộc dải <b>{r.kind}</b> — không định tuyến trên Internet nên không có vị trí hay nhà mạng
              để tra.
            </Alert>
          )}
          {r.geoError && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {r.geoError}
            </Alert>
          )}
          <KV
            rows={[
              ...(r.domain ? ([['Tên miền', <Code key="d">{r.domain}</Code>]] as [string, ReactNode][]) : []),
              ...(r.otherIps.length
                ? ([['IP khác của tên miền', <Code key="o">{r.otherIps.join(', ')}</Code>]] as [string, ReactNode][])
                : []),
              ['Loại địa chỉ', `${g?.type ?? (r.ip.includes(':') ? 'IPv6' : 'IPv4')} · ${r.kind}`],
              ['Tên miền ngược (PTR)', r.ptr.length ? <Code key="p">{r.ptr.join(', ')}</Code> : '—'],
              ...(g
                ? ([
                    ['Vị trí (ước lượng)', `${g.flag?.emoji ?? ''} ${place || '—'}`.trim()],
                    ['Toạ độ', g.latitude !== undefined ? `${g.latitude}, ${g.longitude}` : '—'],
                    ['Múi giờ', [g.timezone?.id, g.timezone?.utc ? `UTC${g.timezone.utc}` : null].filter(Boolean).join(' · ') || '—'],
                    ['ASN', g.connection?.asn ? `AS${g.connection.asn}` : '—'],
                    ['Tổ chức', g.connection?.org || '—'],
                    ['Nhà mạng (ISP)', g.connection?.isp || '—'],
                    ['Tên miền nhà mạng', g.connection?.domain || '—'],
                  ] as [string, ReactNode][])
                : []),
            ]}
          />
          {g && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
              Vị trí theo IP chỉ là ước lượng ở mức thành phố/nhà mạng, không phải địa chỉ thật. Dữ liệu: ipwho.is.
            </Typography>
          )}
        </Section>
      )}
    </Stack>
  )
}
