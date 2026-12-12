import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, KV, MONO, Section, TableWrap } from './common.tsx'
import { contains, describeCidr, expandIp6, formatCount, parseCidr, parseIp, splitCidr } from './lib/cidr.ts'

const SAMPLES = ['192.168.1.0/24', '10.20.30.40/19', '172.16.5.9 255.255.240.0', '2001:db8:abcd::/48']

export default function CidrCalculatorPage() {
  const [input, setInput] = useState('192.168.1.0/24')
  const [probe, setProbe] = useState('')
  const [split, setSplit] = useState<number | null>(null)

  const cidr = parseCidr(input)
  const ok = typeof cidr !== 'string'
  const info = ok ? describeCidr(cidr) : null
  const maxPrefix = info?.family === 4 ? 32 : 128
  // Mặc định chia đôi; giữ lựa chọn của người dùng nếu còn hợp lệ với dải mới
  const splitPrefix = info ? Math.min(Math.max(split ?? info.prefix + 1, info.prefix), maxPrefix) : 0
  const parts = ok && info && info.prefix < maxPrefix ? splitCidr(cidr, splitPrefix, 256) : null

  const probeIp = probe.trim() ? parseIp(probe) : null
  const probeResult = !probe.trim() || !ok ? null : !probeIp ? 'invalid' : contains(cidr, probeIp) ? 'in' : 'out'

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('CIDR Calculator')}
        description={t('Tính dải địa chỉ của một subnet IPv4 hoặc IPv6: địa chỉ mạng, broadcast, host đầu/cuối, mặt nạ, số host — và chia thành subnet con.')}
      />
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={1.5}>
          <TextField
            fullWidth
            label={t('Dải CIDR')}
            placeholder="192.168.1.0/24"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            error={!ok && Boolean(input.trim())}
            helperText={!ok ? cidr : t('Nhận cả dạng "IP/tiền tố", "IP subnet-mask" hoặc một IP đơn lẻ.')}
            autoComplete="off"
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } }, inputLabel: { shrink: true } }}
          />
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {SAMPLES.map((s) => (
              <Chip key={s} label={s} size="small" variant="outlined" clickable onClick={() => setInput(s)} />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {info && (
        <>
          {info.hasHostBits && (
            <Alert severity="info">
              {tRich('<code>{address}</code> là một địa chỉ nằm trong dải, không phải địa chỉ mạng. Dải chuẩn là <code>{canonical}</code>.', {
                code: (c) => <Code>{c}</Code>,
                address: info.address,
                canonical: info.canonical,
              })}
            </Alert>
          )}
          <Section title={<Code>{info.canonical}</Code>} action={<CopyButton label={t('Chép')} text={info.canonical} />}>
            <KV
              rows={[
                [t('Địa chỉ mạng'), <Code key="n">{info.network}</Code>],
                [info.family === 4 ? t('Broadcast') : t('Địa chỉ cuối'), <Code key="l">{info.last}</Code>],
                [t('Host đầu tiên'), <Code key="f">{info.firstHost}</Code>],
                [t('Host cuối cùng'), <Code key="lh">{info.lastHost}</Code>],
                [
                  t('Số host dùng được'),
                  <span key="u">
                    <b>{formatCount(info.usable)}</b>
                    {info.usable !== info.total ? ` ${t('(tổng {total} địa chỉ, trừ địa chỉ mạng và broadcast)', { total: formatCount(info.total) })}` : ''}
                    {info.family === 4 && info.prefix === 31 ? ` ${t('— liên kết điểm-điểm (RFC 3021)')}` : ''}
                  </span>,
                ],
                [t('Subnet mask'), <Code key="m">{info.mask}</Code>],
                ...(info.wildcard
                  ? ([
                      [t('Wildcard mask'), <Code key="w">{info.wildcard}</Code>],
                      [t('Mask dạng nhị phân'), <Code key="b">{info.maskBinary}</Code>],
                      [t('Lớp địa chỉ'), info.ipClass],
                    ] as [string, ReactNode][])
                  : ([[t('Dạng đầy đủ'), <Code key="e">{expandIp6(parseIp(info.network)!.value)}</Code>]] as [string, ReactNode][])),
                [t('Loại'), info.kind],
              ]}
            />
          </Section>

          <Section title={t('IP có thuộc dải này không?')}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
              <TextField
                size="small"
                label={t('Địa chỉ IP')}
                placeholder={info.firstHost}
                value={probe}
                onChange={(e) => setProbe(e.target.value)}
                sx={{ width: { sm: 320 } }}
                autoComplete="off"
                slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } }, inputLabel: { shrink: true } }}
              />
              {probeResult === 'in' && <Chip color="success" label={t('Có — nằm trong {range}', { range: info.canonical })} />}
              {probeResult === 'out' && <Chip color="error" label={t('Không — nằm ngoài {range}', { range: info.canonical })} />}
              {probeResult === 'invalid' && <Chip label={t('Địa chỉ IP không hợp lệ')} />}
            </Stack>
          </Section>

          {parts && (
            <Section title={t('Chia thành subnet con')}>
              <Typography variant="body2" id="split-label" gutterBottom>
                {tRich('Tiền tố mới: <b>/{prefix}</b> → <b>{count}</b> subnet, mỗi subnet <b>{hosts}</b> host dùng được', {
                  b: (c) => <b>{c}</b>,
                  prefix: splitPrefix,
                  count: formatCount(parts.count),
                  hosts: formatCount(parts.subnets[0]?.usable ?? 0n),
                })}
              </Typography>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1 }}>
                <Slider
                  aria-labelledby="split-label"
                  value={splitPrefix}
                  min={info.prefix}
                  max={Math.min(maxPrefix, info.prefix + 16)}
                  step={1}
                  marks
                  valueLabelDisplay="auto"
                  valueLabelFormat={(v) => `/${v}`}
                  onChange={(_, v) => setSplit(v as number)}
                  sx={{ maxWidth: 420 }}
                />
                <Button size="small" onClick={() => setSplit(null)}>
                  {t('Chia đôi')}
                </Button>
              </Stack>
              <TableWrap>
                <Table size="small" sx={{ minWidth: 560 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>#</TableCell>
                      <TableCell>Subnet</TableCell>
                      <TableCell>{t('Dải host')}</TableCell>
                      {info.family === 4 && <TableCell>{t('Broadcast')}</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {parts.subnets.map((s, i) => (
                      <TableRow key={s.canonical}>
                        <TableCell>{i + 1}</TableCell>
                        <TableCell><Code>{s.canonical}</Code></TableCell>
                        <TableCell><Code>{s.firstHost} – {s.lastHost}</Code></TableCell>
                        {info.family === 4 && <TableCell><Code>{s.last}</Code></TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
              {parts.count > BigInt(parts.subnets.length) && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {t('Chỉ hiện {shown} subnet đầu trong tổng số {total}.', { shown: parts.subnets.length, total: formatCount(parts.count) })}
                </Typography>
              )}
            </Section>
          )}
        </>
      )}
    </Stack>
  )
}
