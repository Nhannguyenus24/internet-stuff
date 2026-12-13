import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { Code, KV, QueryForm, Section } from '../network/common.tsx'
import { DOH_PROVIDERS, dohQuery, type DnsResult, type RecordType } from '../network/lib/doh.ts'
import { cleanHost, isDomain, toUnicodeHost } from '../network/lib/host.ts'
import { useAsync } from '../network/lib/util.ts'
import {
  DKIM_SELECTORS,
  buildSpfTree,
  countLookups,
  isDmarc,
  joinTxt,
  looksLikeDkim,
  parseDkim,
  parseDmarc,
  parseTags,
  spfAll,
  type DkimInfo,
  type DmarcInfo,
  type SpfNode,
} from './lib/emailAuth.ts'
import { LEVEL_COLOR, LEVEL_LABEL, type Level } from './lib/level.ts'
import { CheckLine, LevelIcon } from './ui.tsx'

const PROVIDERS = DOH_PROVIDERS.filter((p) => p.id !== 'alidns')

/** Hỏi qua Cloudflare, lỗi mạng thì thử Google. */
async function resolve(name: string, type: RecordType): Promise<DnsResult> {
  try {
    return await dohQuery(PROVIDERS[0], name, type)
  } catch {
    return dohQuery(PROVIDERS[1], name, type)
  }
}

async function txt(name: string): Promise<string[]> {
  const r = await resolve(name, 'TXT')
  if (r.status !== 'NOERROR' && r.status !== 'NXDOMAIN') throw new Error(t('Lỗi DNS: {status}', { status: r.status }))
  return r.answers.filter((a) => a.type === 'TXT').map((a) => joinTxt(a.data))
}

/** Hậu tố 2 cấp hay gặp — đủ để đoán tên miền tổ chức khi không có danh sách public suffix. */
const SECOND_LEVEL = /\.(com|net|org|edu|gov|ac|co|biz|info|int|name|pro|health|id|or|ne|go)\.[a-z]{2}$/

function orgDomain(domain: string): string {
  const labels = domain.split('.')
  const keep = SECOND_LEVEL.test(domain) ? 3 : 2
  return labels.slice(-keep).join('.')
}

const MAIL_PROVIDERS: [RegExp, string, string][] = [
  [/(google|googlemail)\.com$/, 'Google Workspace', 'include:_spf.google.com'],
  [/protection\.outlook\.com$/, 'Microsoft 365', 'include:spf.protection.outlook.com'],
  [/zoho\.(com|eu|in)$/, 'Zoho Mail', 'include:zoho.com'],
  [/yandex\.(net|ru)$/, 'Yandex 360', 'include:_spf.yandex.net'],
  [/protonmail\.ch$/, 'Proton Mail', 'include:_spf.protonmail.ch'],
  [/messagingengine\.com$/, 'Fastmail', 'include:spf.messagingengine.com'],
  [/icloud\.com$/, 'iCloud Mail', 'include:icloud.com'],
  [/mxrouting\.net$/, 'MXroute', 'include:mxroute.com'],
  [/(secureserver|godaddy)\.net$/, 'GoDaddy', 'include:secureserver.net'],
  [/(mailgun\.org)$/, 'Mailgun', 'include:mailgun.org'],
  [/amazonaws\.com$/, 'Amazon SES / WorkMail', 'include:amazonses.com'],
]

interface Mx {
  priority: number
  host: string
}

interface DkimHit {
  selector: string
  record: string
  info: DkimInfo
}

interface Report {
  domain: string
  mx: Mx[]
  mxError: string | null
  spf: SpfNode
  dmarc: { name: string; records: string[]; info: DmarcInfo | null; inherited: boolean; error: string | null }
  dkim: DkimHit[]
  dkimTried: string[]
  mtaSts: string[]
  tlsRpt: string[]
  bimi: string[]
}

interface Check {
  id: string
  title: string
  level: Level
  /** Trọng số trong điểm tổng; 0 = chỉ để tham khảo */
  weight: number
  summary: ReactNode
  body?: ReactNode
  advice: ReactNode[]
}

const QUAL_LABEL: Record<string, string> = {
  '+': t('cho phép (pass)'),
  '-': t('từ chối (fail)'),
  '~': t('nghi ngờ (softfail)'),
  '?': t('trung lập (neutral)'),
}

function SpfTree({ node, depth = 0 }: { node: SpfNode; depth?: number }) {
  const lookups = node.terms.filter((tm) => tm.lookup).length
  return (
    <Box sx={{ pl: depth ? 2 : 0, borderLeft: depth ? 2 : 0, borderColor: 'divider', mt: depth ? 1 : 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        <Code>{node.domain}</Code>{' '}
        <Typography component="span" variant="caption" color="text.secondary">
          {t('{count} lượt tra', { count: lookups })}
        </Typography>
      </Typography>
      {node.record && (
        <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
          <Code>{node.record}</Code>
        </Typography>
      )}
      {node.error === 'none' && (
        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
          {t('Không có bản ghi SPF (lượt tra rỗng — tính vào giới hạn 2 lượt rỗng).')}
        </Typography>
      )}
      {node.error === 'loop' && (
        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
          {t('Vòng lặp include — bản ghi tự tham chiếu.')}
        </Typography>
      )}
      {node.error && !['none', 'loop', 'multiple'].includes(node.error) && (
        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
          {node.error}
        </Typography>
      )}
      {node.children.map((c, i) => (
        <SpfTree key={`${c.domain}-${i}`} node={c} depth={depth + 1} />
      ))}
    </Box>
  )
}

function evaluate(r: Report): Check[] {
  const checks: Check[] = []
  const providers = MAIL_PROVIDERS.filter(([re]) => r.mx.some((m) => re.test(m.host)))
  const nullMx = r.mx.length === 1 && (r.mx[0].host === '' || r.mx[0].host === '.')

  // --- MX ---
  {
    const advice: ReactNode[] = []
    let level: Level = 'pass'
    let summary: ReactNode
    if (r.mxError) {
      level = 'warn'
      summary = r.mxError
    } else if (nullMx) {
      level = 'info'
      summary = t('Tên miền khai báo "Null MX" — không nhận thư. Hãy đặt SPF "v=spf1 -all" và DMARC p=reject để chặn giả mạo.')
    } else if (r.mx.length === 0) {
      level = 'warn'
      summary = t('Không có bản ghi MX — tên miền không nhận được email (thư sẽ thử gửi tới bản ghi A).')
      advice.push(t('Nếu tên miền không dùng email, vẫn nên khai báo SPF "v=spf1 -all" và DMARC "v=DMARC1; p=reject" để kẻ xấu không mạo danh.'))
    } else {
      summary = providers.length
        ? t('{count} máy chủ nhận thư · nhà cung cấp: {providers}', { count: r.mx.length, providers: providers.map((p) => p[1]).join(', ') })
        : t('{count} máy chủ nhận thư', { count: r.mx.length })
    }
    checks.push({
      id: 'mx',
      title: t('MX — máy chủ nhận thư'),
      level,
      weight: 10,
      summary,
      advice,
      body: r.mx.length > 0 && !nullMx && (
        <Stack spacing={0.5}>
          {r.mx.map((m) => (
            <Code key={`${m.priority}-${m.host}`}>
              {m.priority} {m.host}
            </Code>
          ))}
        </Stack>
      ),
    })
  }

  // --- SPF ---
  {
    const advice: ReactNode[] = []
    let level: Level = 'pass'
    let summary: ReactNode
    const lookups = countLookups(r.spf)
    const suggestInclude = providers.map((p) => p[2]).join(' ') || t('include:<nhà-cung-cấp-của-bạn>')
    if (r.spf.error === 'none') {
      level = 'fail'
      summary = t('Chưa có bản ghi SPF — ai cũng có thể gửi thư mạo danh tên miền này.')
      advice.push(
        tRich('Thêm bản ghi TXT tại tên miền gốc (@): <code>{record}</code>', {
          code: (c) => <Code>{c}</Code>,
          record: nullMx || r.mx.length === 0 ? 'v=spf1 -all' : `v=spf1 mx ${suggestInclude} ~all`,
        }),
      )
    } else if (!r.spf.record) {
      level = 'warn'
      summary = t('Không tra được SPF: {error}', { error: r.spf.error ?? '' })
    } else {
      const all = spfAll(r.spf)
      const problems: { level: Level; text: ReactNode }[] = []
      if (r.spf.error === 'multiple') {
        problems.push({ level: 'fail', text: t('Có nhiều hơn một bản ghi SPF — máy chủ nhận sẽ báo lỗi (permerror) và bỏ qua SPF.') })
        advice.push(t('Gộp tất cả thành MỘT bản ghi TXT bắt đầu bằng v=spf1.'))
      }
      if (lookups > 10) {
        problems.push({ level: 'fail', text: t('Cần {count} lượt tra DNS — vượt giới hạn 10 của SPF (permerror).', { count: lookups }) })
        advice.push(t('Bớt include không còn dùng, thay a/mx bằng ip4/ip6, hoặc dùng dịch vụ "SPF flattening" để giữ dưới 10 lượt tra.'))
      } else if (lookups >= 8) {
        problems.push({ level: 'warn', text: t('{count}/10 lượt tra DNS — sát giới hạn, thêm một dịch vụ gửi thư nữa là dễ vượt.', { count: lookups }) })
      }
      if (all === '+') {
        problems.push({ level: 'fail', text: t('"+all" cho phép MỌI máy chủ gửi thư thay bạn — SPF mất tác dụng.') })
        advice.push(t('Đổi "+all" thành "~all" (hoặc "-all" khi đã liệt kê đủ nguồn gửi).'))
      } else if (all === '?') {
        problems.push({ level: 'warn', text: t('"?all" là trung lập — không bảo vệ gì trước thư giả mạo.') })
        advice.push(t('Đổi "?all" thành "~all" hoặc "-all".'))
      } else if (all === '~') {
        problems.push({ level: 'info', text: t('"~all" (softfail): thư lạ bị đánh dấu nghi ngờ chứ không bị từ chối. Ổn khi đi cùng DMARC p=quarantine/reject.') })
      } else if (all === null) {
        problems.push({ level: 'warn', text: t('Thiếu "all" ở cuối — thư từ nguồn không liệt kê được coi là trung lập.') })
        advice.push(t('Thêm "~all" hoặc "-all" vào cuối bản ghi SPF.'))
      }
      if (r.spf.terms.some((tm) => tm.name === 'ptr')) {
        problems.push({ level: 'warn', text: t('Cơ chế "ptr" đã lỗi thời (RFC 7208 khuyên không dùng) và chậm.') })
        advice.push(t('Thay "ptr" bằng ip4/ip6 hoặc include của nhà cung cấp.'))
      }
      if (r.spf.unknown.length) {
        problems.push({ level: 'fail', text: t('Có phần tử không hợp lệ: {terms}', { terms: r.spf.unknown.join(' ') }) })
        advice.push(t('Sửa lỗi chính tả trong bản ghi SPF — một phần tử sai làm hỏng cả bản ghi.'))
      }
      const voids = (function walk(n: SpfNode): number {
        return n.children.reduce((s, c) => s + (c.error === 'none' ? 1 : 0) + walk(c), 0)
      })(r.spf)
      if (voids > 0) {
        problems.push({ level: voids > 2 ? 'fail' : 'warn', text: t('{count} include trỏ tới tên miền không có SPF.', { count: voids }) })
        advice.push(t('Xoá các include trỏ tới tên miền không còn bản ghi SPF.'))
      }
      if (r.spf.record.length > 450) {
        problems.push({ level: 'info', text: t('Bản ghi dài {count} ký tự — có thể vượt cỡ gói DNS UDP ở một số resolver.', { count: r.spf.record.length }) })
      }
      level = problems.some((p) => p.level === 'fail') ? 'fail' : problems.some((p) => p.level === 'warn') ? 'warn' : 'pass'
      summary = (
        <>
          {t('Lượt tra DNS: {count}/10 · chính sách cuối: {all}', {
            count: lookups,
            all: all ? `${all}all — ${QUAL_LABEL[all]}` : '—',
          })}
          {problems.length > 0 && (
            <Stack spacing={0.75} sx={{ mt: 1 }}>
              {problems.map((p, i) => (
                <CheckLine key={i} level={p.level} title={p.text} />
              ))}
            </Stack>
          )}
        </>
      )
    }
    checks.push({
      id: 'spf',
      title: t('SPF — máy chủ nào được gửi thư'),
      level,
      weight: 30,
      summary,
      advice,
      body: r.spf.record && <SpfTree node={r.spf} />,
    })
  }

  // --- DMARC ---
  {
    const advice: ReactNode[] = []
    let level: Level = 'pass'
    let summary: ReactNode
    const d = r.dmarc
    const sample = `v=DMARC1; p=quarantine; rua=mailto:dmarc@${r.domain}; adkim=r; aspf=r`
    if (d.error) {
      level = 'warn'
      summary = t('Không tra được DMARC: {error}', { error: d.error })
    } else if (d.records.length === 0 || !d.info) {
      level = 'fail'
      summary = t('Chưa có DMARC — máy chủ nhận không biết xử lý thư giả mạo thế nào và bạn không nhận được báo cáo.')
      advice.push(
        tRich('Thêm bản ghi TXT tại <code>_dmarc.{domain}</code>: bắt đầu với <code>{record}</code>, theo dõi báo cáo vài tuần rồi nâng lên quarantine → reject.', {
          code: (c) => <Code>{c}</Code>,
          domain: r.domain,
          record: `v=DMARC1; p=none; rua=mailto:dmarc@${r.domain}`,
        }),
      )
    } else {
      const info = d.info
      const problems: { level: Level; text: ReactNode }[] = []
      if (d.records.length > 1) {
        problems.push({ level: 'fail', text: t('Có nhiều bản ghi DMARC — máy chủ nhận sẽ bỏ qua tất cả.') })
        advice.push(t('Chỉ giữ một bản ghi TXT v=DMARC1 tại _dmarc.'))
      }
      if (info.policy === null) {
        problems.push({ level: 'fail', text: t('Thiếu thẻ p= (bắt buộc).') })
      } else if (info.policy === 'none') {
        problems.push({ level: 'warn', text: t('p=none chỉ theo dõi — thư giả mạo vẫn được giao bình thường.') })
        advice.push(tRich('Khi báo cáo cho thấy thư hợp lệ đều đạt SPF/DKIM, nâng lên <code>{record}</code>.', { code: (c) => <Code>{c}</Code>, record: 'p=quarantine' }))
      } else if (info.policy === 'quarantine') {
        problems.push({ level: 'pass', text: t('p=quarantine — thư giả mạo bị đưa vào thư rác.') })
        advice.push(tRich('Có thể nâng lên <code>{record}</code> để từ chối hẳn thư giả mạo.', { code: (c) => <Code>{c}</Code>, record: 'p=reject' }))
      } else if (info.policy === 'reject') {
        problems.push({ level: 'pass', text: t('p=reject — thư giả mạo bị từ chối. Mức bảo vệ cao nhất.') })
      }
      if (info.pct < 100 && info.policy !== 'none') {
        problems.push({ level: 'warn', text: t('pct={pct}: chính sách chỉ áp dụng cho {pct}% thư không đạt.', { pct: info.pct }) })
        advice.push(t('Tăng pct lên 100 (hoặc bỏ thẻ pct) khi đã yên tâm.'))
      }
      if (info.subdomainPolicy === 'none' && info.policy !== 'none') {
        problems.push({ level: 'warn', text: t('sp=none: tên miền con không được bảo vệ — kẻ xấu có thể mạo danh abc.{domain}.', { domain: r.domain }) })
        advice.push(t('Bỏ thẻ sp (để thừa hưởng p) hoặc đặt sp=quarantine/reject.'))
      }
      if (info.rua.length === 0) {
        problems.push({ level: 'warn', text: t('Không có rua= — bạn sẽ không nhận được báo cáo tổng hợp DMARC.') })
        advice.push(tRich('Thêm <code>{tag}</code> để biết ai đang gửi thư dưới tên miền của bạn.', { code: (c) => <Code>{c}</Code>, tag: `rua=mailto:dmarc@${r.domain}` }))
      }
      for (const bad of info.problems) problems.push({ level: 'fail', text: t('Giá trị không hợp lệ: {tag}', { tag: bad }) })
      if (d.inherited) {
        problems.push({ level: 'info', text: t('Không có DMARC riêng; đang thừa hưởng từ tên miền tổ chức {name}.', { name: d.name.replace(/^_dmarc\./, '') }) })
      }
      level = problems.some((p) => p.level === 'fail') ? 'fail' : problems.some((p) => p.level === 'warn') ? 'warn' : 'pass'
      summary = (
        <Stack spacing={0.75}>
          {problems.map((p, i) => (
            <CheckLine key={i} level={p.level} title={p.text} />
          ))}
        </Stack>
      )
    }
    checks.push({
      id: 'dmarc',
      title: t('DMARC — chính sách khi thư không đạt'),
      level,
      weight: 30,
      summary,
      advice: advice.length || level === 'pass' ? advice : [tRich('Mẫu khuyên dùng: <code>{record}</code>', { code: (c) => <Code>{c}</Code>, record: sample })],
      body: d.info && (
        <>
          <Box sx={{ mb: 1.5 }}>
            <Code>{d.records[0]}</Code>
          </Box>
          <KV
            rows={[
              [t('Chính sách (p)'), d.info.policy ?? '—'],
              [t('Tên miền con (sp)'), d.info.subdomainPolicy ?? t('như p')],
              [t('Tỉ lệ áp dụng (pct)'), `${d.info.pct}%`],
              [t('Báo cáo tổng hợp (rua)'), d.info.rua.join(', ') || '—'],
              [t('Báo cáo chi tiết (ruf)'), d.info.ruf.join(', ') || '—'],
              [t('Căn chỉnh DKIM (adkim)'), d.info.adkim === 's' ? t('chặt (s)') : t('nới (r)')],
              [t('Căn chỉnh SPF (aspf)'), d.info.aspf === 's' ? t('chặt (s)') : t('nới (r)')],
            ]}
          />
        </>
      ),
    })
  }

  // --- DKIM ---
  {
    const advice: ReactNode[] = []
    let level: Level = 'pass'
    let summary: ReactNode
    const active = r.dkim.filter((k) => !k.info.revoked)
    if (active.length === 0) {
      level = 'warn'
      summary = r.dkim.length
        ? t('Chỉ thấy khoá DKIM đã thu hồi (p= rỗng).')
        : t('Không tìm thấy khoá DKIM với {count} selector phổ biến đã thử.', { count: r.dkimTried.length })
      advice.push(
        t('Selector do nhà cung cấp đặt. Mở một email đã gửi, tìm header DKIM-Signature và đọc giá trị s= — rồi nhập vào ô "Selector riêng".'),
        t('Nếu chưa bật DKIM: vào trang quản trị email (Google Workspace, Microsoft 365, cPanel…) để tạo khoá 2048 bit và thêm bản ghi TXT/CNAME mà họ cung cấp.'),
      )
    } else {
      const weak = active.filter((k) => k.info.keyType === 'rsa' && k.info.bits !== null && k.info.bits < 1024)
      const mid = active.filter((k) => k.info.keyType === 'rsa' && k.info.bits !== null && k.info.bits >= 1024 && k.info.bits < 2048)
      const testing = active.filter((k) => k.info.testing)
      if (weak.length) {
        level = 'fail'
        advice.push(t('Khoá RSA dưới 1024 bit bị nhiều máy chủ từ chối — tạo khoá 2048 bit mới.'))
      } else if (mid.length || testing.length) {
        level = 'warn'
      }
      if (mid.length) advice.push(t('Khoá 1024 bit vẫn được chấp nhận nhưng đã yếu — nên xoay sang khoá 2048 bit.'))
      if (testing.length) advice.push(t('Gỡ cờ t=y (chế độ thử) khi DKIM đã chạy ổn.'))
      summary = t('Tìm thấy {count} khoá DKIM: {selectors}', { count: active.length, selectors: active.map((k) => k.selector).join(', ') })
    }
    checks.push({
      id: 'dkim',
      title: t('DKIM — chữ ký số cho thư'),
      level,
      weight: 20,
      summary,
      advice,
      body: r.dkim.length > 0 && (
        <Stack spacing={1.5}>
          {r.dkim.map((k) => (
            <Box key={k.selector}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mb: 0.5 }}>
                <Code>{`${k.selector}._domainkey.${r.domain}`}</Code>
                <Chip size="small" label={k.info.keyType.toUpperCase()} />
                {k.info.bits !== null && (
                  <Chip
                    size="small"
                    color={k.info.bits >= 2048 || k.info.keyType === 'ed25519' ? 'success' : k.info.bits >= 1024 ? 'warning' : 'error'}
                    label={t('{bits} bit', { bits: k.info.bits })}
                  />
                )}
                {k.info.revoked && <Chip size="small" label={t('đã thu hồi')} />}
                {k.info.testing && <Chip size="small" color="warning" label={t('chế độ thử (t=y)')} />}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontFamily: 'inherit' }}>
                <Code>{k.record.length > 160 ? `${k.record.slice(0, 160)}…` : k.record}</Code>
              </Typography>
            </Box>
          ))}
        </Stack>
      ),
    })
  }

  // --- MTA-STS ---
  {
    const rec = r.mtaSts.find((x) => /^v=STSv1/i.test(x))
    const id = rec ? parseTags(rec).get('id') : undefined
    checks.push({
      id: 'mta-sts',
      title: t('MTA-STS — buộc mã hoá TLS khi nhận thư'),
      level: rec ? (id ? 'pass' : 'warn') : nullMx || r.mx.length === 0 ? 'info' : 'warn',
      weight: nullMx || r.mx.length === 0 ? 0 : 5,
      summary: rec
        ? id
          ? t('Có bản ghi _mta-sts (id={id}). Tệp chính sách phải có tại https://mta-sts.{domain}/.well-known/mta-sts.txt.', { id, domain: r.domain })
          : t('Bản ghi _mta-sts thiếu thẻ id=.')
        : t('Chưa bật MTA-STS — kẻ tấn công trên đường truyền có thể hạ cấp kết nối SMTP về không mã hoá.'),
      body: rec && <Code>{rec}</Code>,
      advice: rec
        ? []
        : [
            tRich('Tạo TXT <code>_mta-sts.{domain}</code> = <code>v=STSv1; id=20250101</code> và đặt tệp chính sách (mode: testing → enforce) tại https://mta-sts.{domain}/.well-known/mta-sts.txt.', {
              code: (c) => <Code>{c}</Code>,
              domain: r.domain,
            }),
          ],
    })
  }

  // --- TLS-RPT ---
  {
    const rec = r.tlsRpt.find((x) => /^v=TLSRPTv1/i.test(x))
    const rua = rec ? parseTags(rec).get('rua') : undefined
    checks.push({
      id: 'tls-rpt',
      title: t('TLS-RPT — báo cáo lỗi mã hoá'),
      level: rec ? (rua ? 'pass' : 'warn') : nullMx || r.mx.length === 0 ? 'info' : 'warn',
      weight: nullMx || r.mx.length === 0 ? 0 : 3,
      summary: rec ? (rua ? t('Báo cáo gửi tới {rua}', { rua }) : t('Bản ghi thiếu thẻ rua=.')) : t('Chưa có TLS-RPT — bạn không biết khi thư tới bị lỗi TLS.'),
      body: rec && <Code>{rec}</Code>,
      advice: rec
        ? []
        : [
            tRich('Thêm TXT <code>_smtp._tls.{domain}</code> = <code>v=TLSRPTv1; rua=mailto:tls-reports@{domain}</code>', {
              code: (c) => <Code>{c}</Code>,
              domain: r.domain,
            }),
          ],
    })
  }

  // --- BIMI ---
  {
    const rec = r.bimi.find((x) => /^v=BIMI1/i.test(x))
    const tags = rec ? parseTags(rec) : null
    const enforced = r.dmarc.info && (r.dmarc.info.policy === 'quarantine' || r.dmarc.info.policy === 'reject')
    checks.push({
      id: 'bimi',
      title: t('BIMI — logo thương hiệu trong hộp thư'),
      level: rec ? (tags?.get('l') ? 'pass' : 'warn') : 'info',
      weight: 0,
      summary: rec
        ? t('Logo: {logo} · chứng chỉ VMC: {vmc}', { logo: tags?.get('l') || '—', vmc: tags?.get('a') || t('không có') })
        : t('Không có BIMI (tuỳ chọn). Gmail, Apple Mail, Yahoo hiện logo của bạn cạnh thư khi có BIMI + DMARC ở mức quarantine/reject.'),
      body: rec && <Code>{rec}</Code>,
      advice: !rec && enforced
        ? [
            tRich('Thêm TXT <code>default._bimi.{domain}</code> = <code>v=BIMI1; l=https://{domain}/logo.svg</code> (logo SVG Tiny PS; Gmail cần thêm chứng chỉ VMC/CMC).', {
              code: (c) => <Code>{c}</Code>,
              domain: r.domain,
            }),
          ]
        : [],
    })
  }

  return checks
}

function score(checks: Check[]): number {
  const scored = checks.filter((c) => c.weight > 0 && c.level !== 'info')
  const max = scored.reduce((s, c) => s + c.weight, 0)
  if (max === 0) return 0
  const got = scored.reduce((s, c) => s + (c.level === 'pass' ? c.weight : c.level === 'warn' ? c.weight / 2 : 0), 0)
  return Math.round((got / max) * 100)
}

export default function EmailSecurityPage() {
  const [input, setInput] = useState('')
  const [custom, setCustom] = useState('')
  const query = useAsync<Report>()

  const submit = () =>
    query.run(async () => {
      const domain = cleanHost(input.includes('@') ? input.split('@').pop() ?? '' : input)
      if (!domain || !isDomain(domain)) throw new Error(t('Nhập một tên miền, ví dụ example.com.'))
      const extra = custom
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase().replace(/\._domainkey.*$/, ''))
        .filter((s) => /^[a-z0-9._-]+$/.test(s))
      const selectors = [...new Set([...extra, ...DKIM_SELECTORS])]

      const mxP = resolve(domain, 'MX').then(
        (res) => ({
          list: res.answers
            .filter((a) => a.type === 'MX')
            .map((a) => {
              const [p, h = ''] = a.data.split(/\s+/)
              return { priority: Number(p), host: h.replace(/\.$/, '').toLowerCase() }
            })
            .sort((a, b) => a.priority - b.priority),
          error: res.status === 'NXDOMAIN' ? t('Tên miền không tồn tại (NXDOMAIN).') : null,
        }),
        (e: unknown) => ({ list: [] as Mx[], error: e instanceof Error ? e.message : String(e) }),
      )
      const spfP = buildSpfTree(domain, txt)
      const dmarcP = (async () => {
        try {
          let name = `_dmarc.${domain}`
          let records = (await txt(name)).filter(isDmarc)
          let inherited = false
          const org = orgDomain(domain)
          if (records.length === 0 && org !== domain) {
            name = `_dmarc.${org}`
            records = (await txt(name)).filter(isDmarc)
            inherited = records.length > 0
          }
          return { name, records, info: records[0] ? parseDmarc(records[0]) : null, inherited, error: null }
        } catch (e) {
          return { name: `_dmarc.${domain}`, records: [], info: null, inherited: false, error: e instanceof Error ? e.message : String(e) }
        }
      })()
      const dkimP = Promise.all(
        selectors.map(async (selector): Promise<DkimHit | null> => {
          try {
            const rec = (await txt(`${selector}._domainkey.${domain}`)).find(looksLikeDkim)
            return rec ? { selector, record: rec, info: parseDkim(rec) } : null
          } catch {
            return null
          }
        }),
      )
      const safeTxt = (name: string) => txt(name).catch(() => [] as string[])
      const [mx, spf, dmarc, dkim, mtaSts, tlsRpt, bimi] = await Promise.all([
        mxP,
        spfP,
        dmarcP,
        dkimP,
        safeTxt(`_mta-sts.${domain}`),
        safeTxt(`_smtp._tls.${domain}`),
        safeTxt(`default._bimi.${domain}`),
      ])
      if (mx.error && spf.error && spf.error !== 'none' && dmarc.error) throw new Error(mx.error)
      return {
        domain,
        mx: mx.list,
        mxError: mx.error,
        spf,
        dmarc,
        dkim: dkim.filter((x): x is DkimHit => x !== null),
        dkimTried: selectors,
        mtaSts,
        tlsRpt,
        bimi,
      }
    })

  const r = query.data
  const checks = r ? evaluate(r) : []
  const total = score(checks)
  const grade = total >= 90 ? t('Tốt') : total >= 70 ? t('Khá') : total >= 50 ? t('Trung bình') : t('Kém')
  const gradeColor = total >= 90 ? 'success' : total >= 50 ? 'warning' : 'error'
  const allAdvice = checks.flatMap((c) => (c.level === 'fail' || c.level === 'warn' ? c.advice : []))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra SPF, DKIM, DMARC')}
        description={t('Chấm điểm bảo mật email của một tên miền: MX, SPF (đếm lượt tra DNS), DMARC, DKIM, MTA-STS, TLS-RPT, BIMI — kèm hướng dẫn sửa.')}
        privacy="online"
        note={t('Tên miền bạn nhập được gửi thẳng từ trình duyệt tới resolver DNS-over-HTTPS (Cloudflare, dự phòng Google).')}
      />
      <QueryForm
        label={t('Tên miền hoặc địa chỉ email')}
        placeholder="example.com"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={query.loading}
      >
        <TextField
          size="small"
          label={t('Selector DKIM riêng (tuỳ chọn)')}
          placeholder="s2048, mykey"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          helperText={t('Ngoài các selector phổ biến, thử thêm các selector này (cách nhau bằng dấu phẩy). Xem giá trị s= trong header DKIM-Signature của một thư đã gửi.')}
          slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' }, inputLabel: { shrink: true } }}
        />
      </QueryForm>

      {query.loading && <LinearProgress />}
      {query.error && <Alert severity="error">{query.error}</Alert>}

      {r && (
        <>
          <Section title={tRich('Kết quả cho <code>{name}</code>', { code: (c) => <Code>{c}</Code>, name: toUnicodeHost(r.domain) })}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: { sm: 'center' } }}>
              <Box sx={{ textAlign: 'center', minWidth: 140 }}>
                <Typography sx={{ fontSize: '3rem', fontWeight: 800, lineHeight: 1, color: `${gradeColor}.main` }}>{total}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('điểm / 100 · {grade}', { grade })}
                </Typography>
              </Box>
              <Stack spacing={1} sx={{ flexGrow: 1, minWidth: 0 }}>
                <LinearProgress variant="determinate" value={total} color={gradeColor} sx={{ height: 10, borderRadius: 5 }} />
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {checks.map((c) => (
                    <Chip
                      key={c.id}
                      icon={<LevelIcon level={c.level} />}
                      label={c.id.toUpperCase()}
                      variant="outlined"
                      color={LEVEL_COLOR[c.level]}
                      component="a"
                      href={`#check-${c.id}`}
                      clickable
                    />
                  ))}
                </Stack>
              </Stack>
            </Stack>
          </Section>

          {allAdvice.length > 0 && (
            <Alert severity={checks.some((c) => c.level === 'fail') ? 'error' : 'warning'}>
              <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                {t('Nên làm:')}
              </Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
                {allAdvice.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </Box>
            </Alert>
          )}

          {checks.map((c) => (
            <Box key={c.id} id={`check-${c.id}`} sx={{ scrollMarginTop: 80 }}>
              <Section
                title={
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <LevelIcon level={c.level} fontSize="medium" />
                    <span>{c.title}</span>
                  </Stack>
                }
                action={<Chip size="small" color={LEVEL_COLOR[c.level]} label={LEVEL_LABEL[c.level]} />}
              >
                <Stack spacing={1.5}>
                  <Typography component="div" variant="body2">
                    {c.summary}
                  </Typography>
                  {c.body && <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{c.body}</Box>}
                  {c.advice.length > 0 && (
                    <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                        {t('Cách sửa')}
                      </Typography>
                      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {c.advice.map((a, i) => (
                          <Typography component="li" variant="body2" key={i}>
                            {a}
                          </Typography>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Stack>
              </Section>
            </Box>
          ))}

          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <CopyButton
              label={t('Chép báo cáo')}
              text={[
                `${r.domain}: ${total}/100 (${grade})`,
                ...checks.map((c) => `[${LEVEL_LABEL[c.level]}] ${c.title}`),
                ...(r.spf.record ? [`SPF: ${r.spf.record}`] : []),
                ...(r.dmarc.records[0] ? [`DMARC: ${r.dmarc.records[0]}`] : []),
                ...r.dkim.map((k) => `DKIM ${k.selector}: ${k.info.keyType}${k.info.bits ? ` ${k.info.bits}` : ''}`),
              ].join('\n')}
            />
          </Stack>
        </>
      )}
    </Stack>
  )
}
