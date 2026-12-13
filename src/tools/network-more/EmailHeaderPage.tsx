import { useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { locale, t } from '../../i18n/index.ts'
import { Code, KV, Section, TableWrap } from '../network/common.tsx'
import {
  decodeWords,
  domainOf,
  getAll,
  getOne,
  hops as getHops,
  parseAddress,
  parseAuthResults,
  parseDkimSignature,
  parseHeaders,
  parseMailDate,
  parseReceivedSpf,
  sameOrg,
  type AuthResult,
} from './lib/emailHeaders.ts'
import type { Level } from './lib/level.ts'
import { CheckLine } from './ui.tsx'

const SAMPLE = `Delivered-To: lan.nguyen@gmail.com
Received: by 2002:a05:7300:5c8a:b0:1a2:3b4c:5d6e with SMTP id kq10csp1234567dyc;
        Tue, 3 Dec 2024 03:15:41 -0800 (PST)
X-Received: by 2002:a17:90b:3b4e:b0:2ee:8c4a:1f2b with SMTP id pq14mr2345678pjb.12.1733224541234;
        Tue, 03 Dec 2024 03:15:41 -0800 (PST)
Return-Path: <bounce-2024@mail.shop-example.vn>
Received: from mail.shop-example.vn (mail.shop-example.vn. [203.162.10.25])
        by mx.google.com with ESMTPS id d9443c01a7336-215f8e0a1b2si1234567ad.123.2024.12.03.03.15.39
        for <lan.nguyen@gmail.com>
        (version=TLS1_3 cipher=TLS_AES_256_GCM_SHA384 bits=256/256);
        Tue, 03 Dec 2024 03:15:41 -0800 (PST)
Received-SPF: pass (google.com: domain of bounce-2024@mail.shop-example.vn designates 203.162.10.25 as permitted sender) client-ip=203.162.10.25;
Authentication-Results: mx.google.com;
       dkim=pass header.i=@shop-example.vn header.s=s2048 header.b=Ab12Cd34;
       spf=pass (google.com: domain of bounce-2024@mail.shop-example.vn designates 203.162.10.25 as permitted sender) smtp.mailfrom=bounce-2024@mail.shop-example.vn;
       dmarc=pass (p=QUARANTINE sp=QUARANTINE dis=NONE) header.from=shop-example.vn
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=shop-example.vn; s=s2048;
        t=1733224538; h=from:to:subject:date:message-id:mime-version;
        bh=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=; b=Ab12Cd34Ef56Gh78
Received: from app-02.internal.shop-example.vn (unknown [10.0.4.12])
        by mail.shop-example.vn (Postfix) with ESMTP id 4Y2kQh1x7Kz9vBN
        for <lan.nguyen@gmail.com>; Tue,  3 Dec 2024 18:15:38 +0700 (+07)
From: =?UTF-8?Q?C=E1=BB=ADa_h=C3=A0ng_M=E1=BA=ABu?= <no-reply@shop-example.vn>
Reply-To: =?UTF-8?B?Q2jEg20gc8OzYyBraMOhY2ggaMOgbmc=?= <support@shop-example.vn>
To: lan.nguyen@gmail.com
Subject: =?UTF-8?B?xJDGoW4gaMOgbmcgIzEwMjQgxJHDoyDEkcaw4bujYyBnaWFv?=
Date: Tue, 3 Dec 2024 18:15:37 +0700
Message-ID: <20241203111537.4Y2kQh1x7Kz9vBN@shop-example.vn>
MIME-Version: 1.0
Content-Type: text/html; charset=UTF-8
X-Mailer: PHPMailer 6.9.1 (https://github.com/PHPMailer/PHPMailer)
`

function formatDelay(ms: number): string {
  const s = Math.round(ms / 1000)
  const abs = Math.abs(s)
  const sign = s < 0 ? '-' : ''
  if (abs < 60) return t('{count} giây', { count: s })
  const m = Math.floor(abs / 60)
  if (m < 60) return sign + t('{m} phút {s} giây', { m, s: abs % 60 })
  const h = Math.floor(m / 60)
  if (h < 48) return sign + t('{h} giờ {m} phút', { h, m: m % 60 })
  return sign + t('{d} ngày {h} giờ', { d: Math.floor(h / 24), h: h % 24 })
}

function formatTime(ms: number | null): string {
  if (ms === null) return '—'
  return new Date(ms).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'medium' })
}

const RESULT_COLOR: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  pass: 'success',
  fail: 'error',
  softfail: 'warning',
  neutral: 'warning',
  none: 'warning',
  temperror: 'warning',
  permerror: 'error',
  policy: 'warning',
  bestguesspass: 'success',
}

function ResultChip({ label, result }: { label: string; result: string | undefined }) {
  return (
    <Chip
      label={`${label}: ${result ?? t('không có')}`}
      color={result ? (RESULT_COLOR[result] ?? 'default') : 'default'}
      variant={result ? 'filled' : 'outlined'}
      sx={{ fontWeight: 700 }}
    />
  )
}

export default function EmailHeaderPage() {
  const [raw, setRaw] = useState('')

  const a = useMemo(() => {
    const headers = parseHeaders(raw)
    if (headers.length === 0) return null
    const hops = getHops(headers)
    const from = parseAddress(getOne(headers, 'From'))
    const replyTo = parseAddress(getOne(headers, 'Reply-To'))
    const returnPath = parseAddress(getOne(headers, 'Return-Path'))
    const sender = parseAddress(getOne(headers, 'Sender'))
    const authAll = getAll(headers, 'Authentication-Results').map(parseAuthResults)
    // Header trên cùng do máy chủ nhận cuối cùng thêm vào — đáng tin nhất; các header phía dưới có thể bị giả
    const auth = authAll[0]
    const pick = (method: string): AuthResult | undefined => auth?.results.find((r) => r.method === method)
    const spfRx = getOne(headers, 'Received-SPF')
    const spf = pick('spf')?.result ?? (spfRx ? parseReceivedSpf(spfRx).result : undefined)
    const dkimResults = auth?.results.filter((r) => r.method === 'dkim') ?? []
    const dkim = dkimResults.find((r) => r.result === 'pass')?.result ?? dkimResults[0]?.result
    const dmarc = pick('dmarc')
    const signatures = getAll(headers, 'DKIM-Signature').map(parseDkimSignature)
    const date = getOne(headers, 'Date')
    const dateMs = date ? parseMailDate(date) : null
    const messageId = getOne(headers, 'Message-ID') ?? getOne(headers, 'Message-Id')
    const mailer = getOne(headers, 'X-Mailer') ?? getOne(headers, 'User-Agent')
    const timed = hops.filter((h) => h.date !== null)
    const total = timed.length >= 2 ? (timed[timed.length - 1].date ?? 0) - (timed[0].date ?? 0) : null

    const warnings: { level: Level; text: ReactNode }[] = []
    const fromDomain = from ? domainOf(from.email) : ''
    if (!from) warnings.push({ level: 'fail', text: t('Không có header From hợp lệ.') })
    if (from && /@/.test(from.name)) {
      const shown = /[^\s<>"]+@[^\s<>"]+/.exec(from.name)?.[0].toLowerCase()
      if (shown && shown !== from.email) {
        warnings.push({ level: 'fail', text: t('Tên hiển thị chứa địa chỉ {shown} nhưng thư thật gửi từ {real} — thủ đoạn giả mạo phổ biến.', { shown, real: from.email }) })
      }
    }
    if (from && replyTo && replyTo.email && domainOf(replyTo.email) !== fromDomain) {
      warnings.push({
        level: sameOrg(domainOf(replyTo.email), fromDomain) ? 'info' : 'warn',
        text: t('Reply-To ({reply}) khác tên miền với From ({from}) — trả lời thư sẽ đến địa chỉ khác người gửi hiển thị.', { reply: replyTo.email, from: from.email }),
      })
    }
    if (from && returnPath && returnPath.email && !sameOrg(domainOf(returnPath.email), fromDomain)) {
      warnings.push({
        level: 'info',
        text: t('Return-Path ({rp}) khác tên miền tổ chức với From — bình thường khi gửi qua dịch vụ email marketing, nhưng khi đó SPF không "căn chỉnh" với From.', { rp: returnPath.email }),
      })
    }
    if (dmarc && dmarc.result !== 'pass' && dmarc.result !== 'bestguesspass') {
      warnings.push({ level: 'fail', text: t('DMARC = {result}: thư không chứng minh được nó thật sự đến từ {domain}.', { result: dmarc.result, domain: fromDomain || '?' }) })
    }
    if (spf && ['fail', 'softfail'].includes(spf)) {
      warnings.push({ level: spf === 'fail' ? 'fail' : 'warn', text: t('SPF = {result}: máy chủ gửi không có trong danh sách được phép của tên miền.', { result: spf }) })
    }
    if (dkim && dkim !== 'pass') {
      warnings.push({ level: 'warn', text: t('DKIM = {result}: chữ ký không hợp lệ hoặc nội dung đã bị sửa trên đường đi.', { result: dkim }) })
    }
    if (!auth && !spfRx) {
      warnings.push({ level: 'info', text: t('Không có Authentication-Results — header có thể đã bị cắt, hoặc máy chủ nhận không ghi kết quả xác thực.') })
    }
    if (signatures.length && fromDomain && !signatures.some((s) => s.d && sameOrg(s.d.toLowerCase(), fromDomain))) {
      warnings.push({ level: 'info', text: t('Chữ ký DKIM thuộc tên miền {d}, không phải tên miền From — DKIM không căn chỉnh.', { d: signatures.map((s) => s.d).join(', ') }) })
    }
    if (messageId && fromDomain) {
      const midDomain = /@([^>\s]+)>?/.exec(messageId)?.[1]?.toLowerCase()
      if (midDomain && !sameOrg(midDomain, fromDomain)) {
        warnings.push({ level: 'info', text: t('Message-ID tạo bởi {mid}, khác tên miền From — thường là dịch vụ gửi thư trung gian.', { mid: midDomain }) })
      }
    }
    if (!messageId) warnings.push({ level: 'warn', text: t('Thiếu Message-ID — thư hợp lệ hầu như luôn có.') })
    if (dateMs !== null && timed[0]?.date && dateMs - (timed[0].date ?? 0) > 5 * 60_000) {
      warnings.push({ level: 'warn', text: t('Header Date muộn hơn thời điểm máy chủ đầu tiên nhận thư — đồng hồ người gửi sai hoặc header bị sửa.') })
    }
    if (total !== null && total > 30 * 60_000) {
      warnings.push({ level: 'warn', text: t('Thư mất {time} từ máy chủ đầu tiên tới hộp thư — có bước bị chậm (xem dòng thời gian).', { time: formatDelay(total) }) })
    }
    if (warnings.length === 0) warnings.push({ level: 'pass', text: t('Không thấy dấu hiệu bất thường trong header.') })

    return { headers, hops, from, replyTo, returnPath, sender, auth, authAll, spf, dkim, dmarc, signatures, date, dateMs, messageId, mailer, total, warnings }
  }, [raw])

  const maxDelay = a ? Math.max(1, ...a.hops.map((h, i) => (i > 0 && h.date !== null && a.hops[i - 1].date !== null ? Math.max(0, h.date - (a.hops[i - 1].date ?? 0)) : 0))) : 1

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Phân tích header email')}
        description={t('Dán header gốc của một email để xem thư đi qua những máy chủ nào, chậm ở đâu, kết quả SPF/DKIM/DMARC và các dấu hiệu giả mạo.')}
      />
      <Section>
        <CodeField
          label={t('Header email gốc')}
          value={raw}
          onChange={setRaw}
          minRows={8}
          maxRows={18}
          noWrap
          placeholder={t('Gmail: mở thư → ⋮ → "Hiện thư gốc". Outlook: ⋯ → Xem → "Xem chi tiết thư". Chép toàn bộ phần header rồi dán vào đây.')}
          actions={
            <>
              <Button size="small" onClick={() => setRaw(SAMPLE)}>
                {t('Dán mẫu')}
              </Button>
              <Button size="small" onClick={() => setRaw('')} disabled={!raw}>
                {t('Xoá')}
              </Button>
            </>
          }
        />
      </Section>

      {raw.trim() && !a && <Alert severity="warning">{t('Không đọc được header nào — cần dạng "Tên: giá trị" mỗi dòng.')}</Alert>}

      {a && (
        <>
          <Section title={t('Tổng quan')}>
            <KV
              rows={[
                [t('Tiêu đề'), decodeWords(getOne(a.headers, 'Subject') ?? '—')],
                [t('Người gửi (From)'), a.from ? <Code key="f">{a.from.name ? `${a.from.name} <${a.from.email}>` : a.from.email}</Code> : '—'],
                [t('Người nhận (To)'), decodeWords(getOne(a.headers, 'To') ?? '—')],
                ...(a.replyTo ? ([[t('Trả lời tới (Reply-To)'), <Code key="r">{a.replyTo.name ? `${a.replyTo.name} <${a.replyTo.email}>` : a.replyTo.email}</Code>]] as [string, ReactNode][]) : []),
                ...(a.returnPath ? ([[t('Return-Path (thư báo lỗi)'), <Code key="rp">{a.returnPath.email || '<>'}</Code>]] as [string, ReactNode][]) : []),
                ...(a.sender ? ([['Sender', <Code key="s">{a.sender.email}</Code>]] as [string, ReactNode][]) : []),
                [t('Ngày gửi'), a.dateMs !== null ? `${formatTime(a.dateMs)} (${a.date})` : (a.date ?? '—')],
                ['Message-ID', a.messageId ? <Code key="m">{a.messageId}</Code> : '—'],
                [t('Phần mềm gửi'), a.mailer ?? '—'],
                [t('Số máy chủ đi qua'), String(a.hops.length)],
                [t('Tổng thời gian chuyển'), a.total !== null ? formatDelay(a.total) : '—'],
              ]}
            />
          </Section>

          <Section title={t('Xác thực')}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
              <ResultChip label="SPF" result={a.spf} />
              <ResultChip label="DKIM" result={a.dkim} />
              <ResultChip label="DMARC" result={a.dmarc?.result} />
            </Stack>
            {a.auth && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('Theo Authentication-Results của {server} (máy chủ nhận cuối cùng).', { server: a.auth.server || '?' })}
              </Typography>
            )}
            {a.auth && a.auth.results.length > 0 && (
              <TableWrap>
                <Table size="small" sx={{ minWidth: 480, mb: 2 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('Phương thức')}</TableCell>
                      <TableCell>{t('Kết quả')}</TableCell>
                      <TableCell>{t('Chi tiết')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {a.auth.results.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell sx={{ fontWeight: 600 }}>{r.method.toUpperCase()}</TableCell>
                        <TableCell>
                          <Chip size="small" label={r.result} color={RESULT_COLOR[r.result] ?? 'default'} />
                        </TableCell>
                        <TableCell>
                          <Code>{Object.entries(r.props).map(([k, v]) => `${k}=${v}`).join('  ')}</Code>
                          {r.reason && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              {r.reason}
                            </Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            )}
            {a.signatures.length > 0 && (
              <Stack spacing={0.5}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('Chữ ký DKIM ({count})', { count: a.signatures.length })}
                </Typography>
                {a.signatures.map((s, i) => (
                  <Code key={i}>
                    d={s.d ?? '?'} s={s.s ?? '?'} a={s.a ?? '?'}
                    {s.t ? ` · ${formatTime(Number(s.t) * 1000)}` : ''}
                  </Code>
                ))}
              </Stack>
            )}
          </Section>

          <Section title={t('Cảnh báo & nhận xét')}>
            <Stack spacing={1.25}>
              {a.warnings.map((w, i) => (
                <CheckLine key={i} level={w.level} title={w.text} />
              ))}
            </Stack>
          </Section>

          {a.hops.length > 0 && (
            <Section title={t('Đường đi của thư ({count} bước)', { count: a.hops.length })}>
              <Stack spacing={0}>
                {a.hops.map((h, i) => {
                  const prev = i > 0 ? a.hops[i - 1].date : null
                  const delay = h.date !== null && prev !== null ? h.date - prev : null
                  const slow = delay !== null && delay > 5 * 60_000
                  return (
                    <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: 'stretch' }}>
                      <Stack sx={{ alignItems: 'center', width: 28, flexShrink: 0 }}>
                        <Box
                          sx={{
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            bgcolor: slow ? 'warning.main' : 'primary.main',
                            color: 'primary.contrastText',
                            display: 'grid',
                            placeItems: 'center',
                            fontWeight: 700,
                            fontSize: '0.875rem',
                          }}
                        >
                          {i + 1}
                        </Box>
                        {i < a.hops.length - 1 && <Box sx={{ flexGrow: 1, width: 2, bgcolor: 'divider', my: 0.5 }} />}
                      </Stack>
                      <Box sx={{ minWidth: 0, flexGrow: 1, pb: 2 }}>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {i === 0 ? t('Khởi đầu') : delay === null ? t('không rõ thời gian') : `+${formatDelay(delay)}`}
                          </Typography>
                          {delay !== null && delay < -60_000 && <Chip size="small" color="warning" label={t('đồng hồ lệch')} />}
                          {h.with && <Chip size="small" variant="outlined" label={h.with} />}
                          <Typography variant="caption" color="text.secondary">
                            {formatTime(h.date)}
                          </Typography>
                        </Stack>
                        {delay !== null && delay > 0 && (
                          <Box sx={{ height: 6, borderRadius: 3, bgcolor: slow ? 'warning.main' : 'primary.light', width: `${Math.max(2, (delay / maxDelay) * 100)}%`, my: 0.75 }} />
                        )}
                        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                          {t('Từ')} <Code>{h.from ?? '—'}</Code>
                          {h.ip && (
                            <>
                              {' '}
                              (<Code>{h.ip}</Code>)
                            </>
                          )}{' '}
                          → <Code>{h.by ?? '—'}</Code>
                        </Typography>
                        {h.fromDetail && h.fromDetail !== h.ip && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
                            {h.fromDetail}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                  )
                })}
              </Stack>
            </Section>
          )}

          <Section
            title={t('Tất cả header ({count})', { count: a.headers.length })}
            action={<CopyButton label={t('Chép tất cả')} text={a.headers.map((h) => `${h.name}: ${h.value}`).join('\n')} />}
          >
            <TableWrap>
              <Table size="small">
                <TableBody>
                  {a.headers.map((h, i) => {
                    const decoded = decodeWords(h.value)
                    return (
                      <TableRow key={i}>
                        <TableCell sx={{ width: { sm: 220 }, verticalAlign: 'top', fontWeight: 600 }}>
                          <Code>{h.name}</Code>
                        </TableCell>
                        <TableCell sx={{ minWidth: 240 }}>
                          <Code>{decoded}</Code>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableWrap>
          </Section>
        </>
      )}
    </Stack>
  )
}
