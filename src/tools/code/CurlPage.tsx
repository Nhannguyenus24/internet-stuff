import { useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { describeBody, describeUrl, formatCurl, parseCurl, type ParsedCurl } from './curl.ts'
import { CodeBlock, InputActions } from './parts.tsx'
import { MONO } from './util.ts'

const SAMPLE = `curl -sSL -X POST 'https://api.example.com/v1/orders?dry_run=true&tag=a%20b' -H 'Content-Type: application/json' -H "Authorization: Bearer abc.def.ghi" -d '{"khach":"Nguyễn Văn A","mon":[{"ten":"Phở","sl":2}],"ghi_chu":"it hanh"}' --compressed`

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Typography variant="subtitle1" component="h2" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  )
}

function PairTable({ rows, label }: { rows: [string, string][]; label: string }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={label}>
        <TableBody>
          {rows.map(([k, v], i) => (
            <TableRow key={i}>
              <TableCell component="th" scope="row" sx={{ fontFamily: MONO, fontWeight: 700, whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                {k}
              </TableCell>
              <TableCell sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>{v}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

function Breakdown({ parsed }: { parsed: ParsedCurl }) {
  const body = describeBody(parsed)
  const url = parsed.urls[0] ? describeUrl(parsed.urls[0]) : null
  return (
    <Stack spacing={2}>
      <Section title="Yêu cầu">
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
          <Chip color="primary" label={parsed.method} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>{url?.href ?? parsed.urls[0] ?? '(không có URL)'}</Typography>
            <Typography variant="body2" color="text.secondary">
              {parsed.methodExplicit ? 'Phương thức đặt bằng -X.' : 'Phương thức do curl tự suy ra từ các tuỳ chọn.'}
              {url?.assumedScheme ? ' URL không ghi giao thức — curl mặc định dùng http://.' : ''}
              {parsed.urls.length > 1 ? ` Lệnh có ${parsed.urls.length} URL; đang phân tích URL đầu tiên.` : ''}
            </Typography>
          </Box>
        </Stack>
      </Section>

      {url && url.query.length > 0 && (
        <Section title={`Tham số truy vấn (${url.query.length})`}>
          <PairTable rows={url.query} label="Tham số truy vấn" />
        </Section>
      )}

      {parsed.headers.length > 0 && (
        <Section title={`Header (${parsed.headers.length})`}>
          <PairTable rows={parsed.headers.map((h): [string, string] => [h.name, h.value])} label="Header" />
        </Section>
      )}

      {parsed.user !== undefined && (
        <Section title="Xác thực (-u)">
          <Typography sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>{parsed.user}</Typography>
          <Typography variant="body2" color="text.secondary">
            curl gửi thành header Authorization: Basic (base64 của tên:mật khẩu).
          </Typography>
        </Section>
      )}

      {body && (
        <Section title="Thân request">
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Content-Type: {body.contentType}
          </Typography>
          {body.json ? (
            <CodeBlock>{body.json}</CodeBlock>
          ) : body.fields ? (
            <PairTable rows={body.fields} label="Trường form" />
          ) : (
            <CodeBlock>{body.raw}</CodeBlock>
          )}
        </Section>
      )}

      {parsed.form.length > 0 && (
        <Section title={`Form multipart (${parsed.form.length})`}>
          <PairTable
            rows={parsed.form.map((f): [string, string] => {
              const eq = f.indexOf('=')
              return eq < 0 ? [f, ''] : [f.slice(0, eq), f.slice(eq + 1)]
            })}
            label="Trường multipart"
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Giá trị bắt đầu bằng @ là file đính kèm, bằng &lt; là nội dung đọc từ file.
          </Typography>
        </Section>
      )}

      {(parsed.flags.length > 0 || parsed.others.length > 0) && (
        <Section title="Tuỳ chọn khác">
          <PairTable
            rows={[
              ...parsed.others.map((o): [string, string] => [`--${o.name}`, o.value ?? '']),
              ...parsed.flags.map((f): [string, string] => [f.name.startsWith('-') ? f.name : `--${f.name}`, f.meaning ?? '']),
            ]}
            label="Tuỳ chọn khác"
          />
        </Section>
      )}
    </Stack>
  )
}

export default function CurlPage() {
  const [input, setInput] = useState('')

  const { parsed, pretty, error } = useMemo(() => {
    if (!input.trim()) return { parsed: null, pretty: '', error: '' }
    try {
      const p = parseCurl(input)
      return { parsed: p, pretty: formatCurl(p), error: '' }
    } catch (e) {
      return { parsed: null, pretty: '', error: e instanceof Error ? e.message : String(e) }
    }
  }, [input])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="cURL Formatter"
        description="Dán một lệnh curl dài: xem lại dạng nhiều dòng dễ đọc và bảng phân tích phương thức, URL, header, thân request."
        note="Chỉ phân tích văn bản ngay trên máy bạn — lệnh không được chạy và không có request nào được gửi đi."
      />

      <CodeField
        label="Lệnh curl"
        value={input}
        onChange={setInput}
        placeholder={`curl -X POST 'https://…' -H 'Content-Type: application/json' -d '{…}'`}
        minRows={5}
        maxRows={14}
        actions={<InputActions sample={SAMPLE} onText={setInput} hasText={input.length > 0} />}
      />

      {error && <Alert severity="error">{error}</Alert>}
      {parsed?.warnings.map((w) => (
        <Alert key={w} severity="warning">
          {w}
        </Alert>
      ))}

      {parsed && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, alignItems: 'start' }}>
          <CodeField label="Lệnh đã định dạng" value={pretty} minRows={8} maxRows={30} noWrap />
          <Breakdown parsed={parsed} />
        </Box>
      )}
    </Stack>
  )
}
