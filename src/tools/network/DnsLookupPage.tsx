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

  const toggle = (t: RecordType) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))

  const submit = () =>
    query.run(async () => {
      const provider = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0]
      const host = cleanHost(input)
      if (!host) throw new Error('Nhập một tên miền, ví dụ example.com.')
      const ip = parseIp(stripBrackets(host))
      let name = host
      let wanted: RecordType[] = RECORD_TYPES.filter((t) => types.includes(t))
      if (ip) {
        // Nhập IP → tra ngược (PTR)
        name = ip.family === 4 ? reverseName(stripBrackets(host)) : reverseName('', ipGroups(ip.value))
        wanted = ['PTR']
      } else if (!isDomain(host)) {
        throw new Error('Tên miền không hợp lệ.')
      } else if (wanted.length === 0) {
        throw new Error('Chọn ít nhất một loại bản ghi.')
      }
      const settled = await Promise.allSettled(wanted.map((t) => dohQuery(provider, name, t)))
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
        title="DNS Lookup"
        description="Tra bản ghi DNS của một tên miền: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA. Nhập IP để tra ngược (PTR)."
        privacy="online"
        note="Tên miền bạn nhập được gửi thẳng từ trình duyệt tới resolver DNS-over-HTTPS đã chọn (Cloudflare hoặc Google)."
      />
      <QueryForm
        label="Tên miền hoặc IP"
        placeholder="example.com"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={query.loading}
        button="Tra cứu"
      >
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {RECORD_TYPES.map((t) => (
            <Chip
              key={t}
              label={t}
              clickable
              color={types.includes(t) ? 'primary' : 'default'}
              variant={types.includes(t) ? 'filled' : 'outlined'}
              onClick={() => toggle(t)}
              aria-pressed={types.includes(t)}
            />
          ))}
          <TextField
            select
            size="small"
            label="Resolver"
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
        <Section title={<>Kết quả cho <Code>{data.shown}</Code></>}>
          {nx && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Tên miền này không tồn tại (NXDOMAIN) theo {data.provider}.
            </Alert>
          )}
          <TableWrap>
            <Table size="small" sx={{ minWidth: 520 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 80 }}>Loại</TableCell>
                  <TableCell>Giá trị</TableCell>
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
                            Không có bản ghi{row.result && row.result.status !== 'NOERROR' ? ` (${row.result.status})` : ''}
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
                            {a.name} (trên đường phân giải bản ghi {row.type})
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
            Trả lời bởi {data.provider}
            {data.rows.some((r) => r.result?.authenticated) ? ' · có xác thực DNSSEC' : ''}. TTL là thời gian còn lại
            trong bộ nhớ đệm của resolver.
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
