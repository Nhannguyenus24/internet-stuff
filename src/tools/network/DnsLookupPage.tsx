import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, QueryForm, Section, TableWrap } from './common.tsx'
import { expandIp6, ipGroups, parseIp } from './lib/cidr.ts'
import { DOH_PROVIDERS, RECORD_TYPES, dohQuery, formatTtl, reverseName, type DnsResult, type RecordType } from './lib/doh.ts'
import { cleanHost, isDomain, stripBrackets, toUnicodeHost } from './lib/host.ts'
import { useAsync } from './lib/util.ts'

interface Row {
  type: RecordType
  result?: DnsResult
  error?: string
}

const PROVIDERS = DOH_PROVIDERS.filter((p) => p.id !== 'alidns')

export default function DnsLookupPage() {
  const [input, setInput] = useState('')
  const [types, setTypes] = useState<RecordType[]>(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS'])
  const [providerId, setProviderId] = useState(PROVIDERS[0].id)
  const query = useAsync<{ name: string; shown: string; provider: string; rows: Row[] }>()

  const toggle = (rt: RecordType) =>
    setTypes((cur) => (cur.includes(rt) ? cur.filter((x) => x !== rt) : [...cur, rt]))

  const submit = () =>
    query.run(async () => {
      const provider = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0]
      const host = cleanHost(input)
      if (!host) throw new Error(t('Nhập một tên miền, ví dụ example.com.'))
      const ip = parseIp(stripBrackets(host))
      let name = host
      let wanted: RecordType[] = RECORD_TYPES.filter((rt) => types.includes(rt))
      if (ip) {
        // Nhập IP → tra ngược (PTR)
        name = ip.family === 4 ? reverseName(stripBrackets(host)) : reverseName('', ipGroups(ip.value))
        wanted = ['PTR']
      } else if (!isDomain(host)) {
        throw new Error(t('Tên miền không hợp lệ.'))
      } else if (wanted.length === 0) {
        throw new Error(t('Chọn ít nhất một loại bản ghi.'))
      }
      const settled = await Promise.allSettled(wanted.map((rt) => dohQuery(provider, name, rt)))
      const rows = settled.map((s, i): Row =>
        s.status === 'fulfilled'
          ? { type: wanted[i], result: s.value }
          : { type: wanted[i], error: s.reason instanceof Error ? s.reason.message : String(s.reason) },
      )
      if (rows.every((r) => r.error)) throw new Error(rows[0].error)
      const shown = ip ? (ip.family === 6 ? expandIp6(ip.value) : host) : toUnicodeHost(host)
      return { name, shown, provider: provider.name, rows }
    })

  const data = query.data
  const nx = data?.rows.some((r) => r.result?.status === 'NXDOMAIN')

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('DNS Lookup')}
        description={t('Tra bản ghi DNS của một tên miền: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA. Nhập IP để tra ngược (PTR).')}
        privacy="online"
        note={t('Tên miền bạn nhập được gửi thẳng từ trình duyệt tới resolver DNS-over-HTTPS đã chọn (Cloudflare hoặc Google).')}
      />
      <QueryForm
        label={t('Tên miền hoặc IP')}
        placeholder="example.com"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={query.loading}
        button={t('Tra cứu')}
      >
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {RECORD_TYPES.map((rt) => (
            <Chip
              key={rt}
              label={rt}
              clickable
              color={types.includes(rt) ? 'primary' : 'default'}
              variant={types.includes(rt) ? 'filled' : 'outlined'}
              onClick={() => toggle(rt)}
              aria-pressed={types.includes(rt)}
            />
          ))}
          <TextField
            select
            size="small"
            label={t('Resolver')}
            value={providerId}
            onChange={(e) => setProviderId(e.target.value)}
            sx={{ minWidth: 200, ml: { sm: 'auto' } }}
          >
            {PROVIDERS.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </QueryForm>

      {query.error && <Alert severity="error">{query.error}</Alert>}

      {data && (
        <Section title={tRich('Kết quả cho <code>{name}</code>', { code: (c) => <Code>{c}</Code>, name: data.shown })}>
          {nx && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t('Tên miền này không tồn tại (NXDOMAIN) theo {provider}.', { provider: data.provider })}
            </Alert>
          )}
          <TableWrap>
            <Table size="small" sx={{ minWidth: 520 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 80 }}>{t('Loại')}</TableCell>
                  <TableCell>{t('Giá trị')}</TableCell>
                  <TableCell sx={{ width: 110 }}>TTL</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.rows.flatMap((row) => {
                  if (row.error) {
                    return [
                      <TableRow key={row.type}>
                        <TableCell><Chip size="small" label={row.type} /></TableCell>
                        <TableCell colSpan={2}>
                          <Typography variant="body2" color="error">{row.error}</Typography>
                        </TableCell>
                      </TableRow>,
                    ]
                  }
                  const answers = row.result?.answers ?? []
                  if (answers.length === 0) {
                    return [
                      <TableRow key={row.type}>
                        <TableCell><Chip size="small" label={row.type} variant="outlined" /></TableCell>
                        <TableCell colSpan={2}>
                          <Typography variant="body2" color="text.secondary">
                            {row.result && row.result.status !== 'NOERROR'
                              ? t('Không có bản ghi ({status})', { status: row.result.status })
                              : t('Không có bản ghi')}
                          </Typography>
                        </TableCell>
                      </TableRow>,
                    ]
                  }
                  return answers.map((a, i) => (
                    <TableRow key={`${row.type}-${i}`}>
                      <TableCell>
                        <Chip size="small" label={a.type} color={a.type === row.type ? 'primary' : 'default'} />
                      </TableCell>
                      <TableCell>
                        <Code>{a.data}</Code>
                        {a.type !== row.type && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {t('{name} (trên đường phân giải bản ghi {type})', { name: a.name, type: row.type })}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{formatTtl(a.ttl)}</TableCell>
                    </TableRow>
                  ))
                })}
              </TableBody>
            </Table>
          </TableWrap>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {data.rows.some((r) => r.result?.authenticated)
              ? t('Trả lời bởi {provider} · có xác thực DNSSEC. TTL là thời gian còn lại trong bộ nhớ đệm của resolver.', { provider: data.provider })
              : t('Trả lời bởi {provider}. TTL là thời gian còn lại trong bộ nhớ đệm của resolver.', { provider: data.provider })}
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
