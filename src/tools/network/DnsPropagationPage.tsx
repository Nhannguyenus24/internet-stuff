import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlineOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Code, QueryForm, Section, TableWrap } from './common.tsx'
import { netApi, useNetServer } from './lib/api.ts'
import { DOH_PROVIDERS, RECORD_TYPES, dohQuery, formatTtl, type RecordType } from './lib/doh.ts'
import { cleanHost, isDomain } from './lib/host.ts'

interface Row {
  id: string
  name: string
  location: string
  via: 'browser' | 'server'
  state: 'loading' | 'done' | 'error'
  answers: string[]
  ttl: number | null
  status: string
  ms: number | null
  error?: string
}

/** So sánh không phân biệt hoa thường, dấu chấm cuối, thứ tự. */
const norm = (v: string) => v.trim().toLowerCase().replace(/\.$/, '').replace(/^"|"$/g, '')
const keyOf = (answers: string[]) => answers.map(norm).sort().join(' | ')

export default function DnsPropagationPage() {
  const server = useNetServer()
  const [input, setInput] = useState('')
  const [type, setType] = useState<RecordType>('A')
  const [expected, setExpected] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [checked, setChecked] = useState<{ name: string; type: string } | null>(null)
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)

  const submit = async () => {
    const host = cleanHost(input)
    if (!host || !isDomain(host)) {
      setError('Nhập một tên miền, ví dụ example.com.')
      return
    }
    setError('')
    setChecked({ name: host, type })
    const initial: Row[] = [
      ...DOH_PROVIDERS.map((p): Row => ({
        id: p.id, name: p.name, location: p.location, via: 'browser', state: 'loading', answers: [], ttl: null, status: '', ms: null,
      })),
      ...(server.state === 'ok'
        ? Object.entries(server.resolvers).map(([id, r]): Row => ({
            id, name: `${r.name} (${r.ip})`, location: r.location, via: 'server', state: 'loading', answers: [], ttl: null, status: '', ms: null,
          }))
        : []),
    ]
    setRows(initial)
    setRunning(true)
    const patch = (id: string, p: Partial<Row>) =>
      setRows((list) => list.map((r) => (r.id === id ? { ...r, ...p } : r)))
    const fail = (id: string) => (e: unknown) =>
      patch(id, { state: 'error', error: e instanceof Error ? e.message : String(e) })

    // Các resolver hỏi qua API của app chạy tối đa 4 cái một lúc để không dồn yêu cầu
    let slots = 4
    const waiting: (() => void)[] = []
    const limited = async <T,>(task: () => Promise<T>): Promise<T> => {
      if (slots === 0) await new Promise<void>((resolve) => waiting.push(resolve))
      else slots--
      try {
        return await task()
      } finally {
        const next = waiting.shift()
        if (next) next()
        else slots++
      }
    }

    await Promise.all(
      initial.map((row) => {
        if (row.via === 'browser') {
          const provider = DOH_PROVIDERS.find((p) => p.id === row.id)!
          return dohQuery(provider, host, type)
            .then((r) => {
              const own = r.answers.filter((a) => a.type === type)
              patch(row.id, {
                state: 'done',
                answers: own.map((a) => a.data),
                ttl: own[0]?.ttl ?? null,
                status: r.status,
                ms: r.ms,
              })
            })
            .catch(fail(row.id))
        }
        return limited(() =>
          netApi<{ status: string; answers: { data: string; ttl: number | null }[]; ms: number }>('dns', {
            name: host,
            type,
            resolver: row.id,
          }),
        )
          .then((r) =>
            patch(row.id, {
              state: 'done',
              answers: r.answers.map((a) => a.data),
              ttl: r.answers[0]?.ttl ?? null,
              status: r.status,
              ms: r.ms,
            }),
          )
          .catch(fail(row.id))
      }),
    )
    setRunning(false)
  }

  const done = rows.filter((r) => r.state === 'done')
  const finished = rows.length > 0 && rows.every((r) => r.state !== 'loading')
  // Nhóm câu trả lời phổ biến nhất = "đa số"
  const counts = new Map<string, number>()
  for (const r of done) counts.set(keyOf(r.answers), (counts.get(keyOf(r.answers)) ?? 0) + 1)
  const majority = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const want = norm(expected)
  const matches = (r: Row) =>
    want ? r.answers.some((a) => norm(a) === want || norm(a).split(/\s+/).includes(want)) : keyOf(r.answers) === majority
  const good = done.filter(matches).length
  const empty = done.length > 0 && done.every((r) => r.answers.length === 0)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="DNS Propagation Checker"
        description="Hỏi cùng một bản ghi trên nhiều resolver công cộng để xem thay đổi DNS đã lan tới đâu."
        privacy="online"
        note="Tên miền được gửi từ trình duyệt tới Cloudflare, Google và AliDNS (DNS-over-HTTPS); khi chạy bằng dev server, máy bạn còn hỏi thêm các resolver trong bảng qua DNS thường."
      />
      <QueryForm
        label="Tên miền"
        placeholder="example.com"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={running}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            select
            size="small"
            label="Loại bản ghi"
            value={type}
            onChange={(e) => setType(e.target.value as RecordType)}
            sx={{ width: { sm: 160 } }}
          >
            {RECORD_TYPES.map((t) => (
              <MenuItem key={t} value={t}>
                {t}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Giá trị mong đợi (tuỳ chọn)"
            placeholder="vd IP mới của máy chủ"
            value={expected}
            onChange={(e) => setExpected(e.target.value)}
            sx={{ flexGrow: 1 }}
            slotProps={{ htmlInput: { spellCheck: false }, inputLabel: { shrink: true } }}
          />
        </Stack>
      </QueryForm>

      {error && <Alert severity="error">{error}</Alert>}
      {server.state !== 'ok' && server.state !== 'checking' && (
        <Alert severity="info">
          Đang chỉ kiểm tra được 3 resolver có hỗ trợ gọi từ trình duyệt. Chạy app bằng <code>npm run dev</code> hoặc{' '}
          <code>vite preview</code> (mở qua localhost) để hỏi thêm Quad9, OpenDNS, AdGuard và các resolver khác.
        </Alert>
      )}

      {checked && rows.length > 0 && (
        <Section title={<>Bản ghi {checked.type} của <Code>{checked.name}</Code></>}>
          {finished && done.length > 0 && (
            <Alert severity={empty ? 'warning' : good === done.length ? 'success' : 'warning'} sx={{ mb: 2 }}>
              {empty ? (
                <>Không resolver nào trả về bản ghi {checked.type}.</>
              ) : want ? (
                <>
                  <b>{good}/{done.length}</b> resolver đã trả về giá trị mong đợi.
                  {good < done.length && ' Các resolver còn lại vẫn giữ giá trị cũ trong bộ nhớ đệm (chờ hết TTL).'}
                </>
              ) : good === done.length ? (
                <>Tất cả {done.length} resolver trả về cùng một kết quả.</>
              ) : (
                <>
                  <b>{done.length - good}/{done.length}</b> resolver trả về kết quả khác với đa số. Có thể DNS chưa lan
                  hết — hoặc tên miền dùng CDN/GeoDNS nên mỗi vùng nhận một IP khác nhau (bình thường).
                </>
              )}
            </Alert>
          )}
          <TableWrap>
            <Table size="small" sx={{ minWidth: 640 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 36 }} />
                  <TableCell>Resolver</TableCell>
                  <TableCell>Kết quả</TableCell>
                  <TableCell sx={{ width: 90 }}>TTL</TableCell>
                  <TableCell sx={{ width: 70 }} align="right">ms</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {r.state === 'loading' ? (
                        <CircularProgress size={16} />
                      ) : r.state === 'error' ? (
                        <ErrorOutlineIcon fontSize="small" color="disabled" titleAccess="Không trả lời" />
                      ) : matches(r) && r.answers.length > 0 ? (
                        <CheckCircleIcon fontSize="small" color="success" titleAccess="Khớp" />
                      ) : (
                        <WarningAmberIcon fontSize="small" color="warning" titleAccess="Khác" />
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {r.location}
                        {r.via === 'server' ? '' : ' · DoH'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {r.state === 'error' && (
                        <Typography variant="body2" color="text.secondary">{r.error}</Typography>
                      )}
                      {r.state === 'done' && r.answers.length === 0 && (
                        <Chip size="small" variant="outlined" label={r.status === 'NXDOMAIN' ? 'Tên miền không tồn tại' : 'Không có bản ghi'} />
                      )}
                      {r.answers.map((a) => (
                        <div key={a}>
                          <Code>{a}</Code>
                        </div>
                      ))}
                    </TableCell>
                    <TableCell>{r.state === 'done' && r.answers.length > 0 ? formatTtl(r.ttl) : ''}</TableCell>
                    <TableCell align="right">{r.ms ?? ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            Mọi truy vấn đều xuất phát từ mạng của bạn tới các resolver anycast, nên kết quả phản ánh điểm gần bạn nhất
            của mỗi resolver chứ không phải từng quốc gia riêng lẻ.
          </Typography>
        </Section>
      )}
    </Stack>
  )
}
