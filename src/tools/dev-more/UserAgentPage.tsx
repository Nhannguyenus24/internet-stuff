import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { UAParser, type IResult } from 'ua-parser-js'
import { isAICrawler, isBot } from 'ua-parser-js/bot-detection'
import { Bots, CLIs, Crawlers, Emails, ExtraDevices, Fetchers, InApps, Libraries, MediaPlayers, Vehicles } from 'ua-parser-js/extensions'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { Code, KV, Section } from '../network/common.tsx'

const SAMPLES: { label: string; ua: string }[] = [
  {
    label: 'iPhone — Safari',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  },
  {
    label: 'Android — Chrome (Samsung Galaxy)',
    ua: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36',
  },
  {
    label: 'Windows — Edge',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70',
  },
  {
    label: 'macOS — Firefox',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0',
  },
  {
    label: 'iPad — Cốc Cốc',
    ua: 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) coc_coc_browser/130.0.6723.134 Mobile/15E148 Safari/604.1',
  },
  {
    label: 'Zalo (Android)',
    ua: 'Mozilla/5.0 (Linux; Android 13; 2201117TY Build/TKQ1.221114.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 Zalo android/12100689 ZaloTheme/light ZaloLanguage/vi',
  },
  {
    label: 'Smart TV — Samsung Tizen',
    ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.0 TV Safari/537.36',
  },
  {
    label: 'Googlebot',
    ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
  {
    label: 'GPTBot',
    ua: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  },
  {
    label: 'curl',
    ua: 'curl/8.7.1',
  },
]

const DEVICE_TYPES: Record<string, string> = {
  mobile: t('Điện thoại'),
  tablet: t('Máy tính bảng'),
  smarttv: t('Smart TV'),
  console: t('Máy chơi game'),
  wearable: t('Thiết bị đeo'),
  xr: t('Kính thực tế ảo (XR)'),
  embedded: t('Thiết bị nhúng'),
}

const BROWSER_TYPES: Record<string, string> = {
  crawler: t('Bot thu thập dữ liệu'),
  cli: t('Công cụ dòng lệnh'),
  email: t('Ứng dụng email'),
  fetcher: t('Bot lấy dữ liệu'),
  inapp: t('Trình duyệt trong ứng dụng'),
  mediaplayer: t('Trình phát media'),
  library: t('Thư viện lập trình'),
}

/** Nhận diện thêm bot, công cụ dòng lệnh, ứng dụng trong app, xe hơi… */
const EXTENSIONS = [Bots, CLIs, Crawlers, Emails, ExtraDevices, Fetchers, InApps, Libraries, MediaPlayers, Vehicles].flat()

const joinParts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' ')

interface UaData {
  brands?: { brand: string; version: string }[]
  mobile?: boolean
  platform?: string
  getHighEntropyValues?: (hints: string[]) => Promise<Record<string, unknown>>
}

const HINTS = ['architecture', 'bitness', 'formFactors', 'fullVersionList', 'model', 'platformVersion', 'uaFullVersion', 'wow64']

/** Giá trị Client Hints → chuỗi dễ đọc */
function hintText(v: unknown): string {
  if (Array.isArray(v)) {
    return v.map((x) => (x && typeof x === 'object' && 'brand' in x ? `${String(x.brand)} ${String((x as { version: string }).version)}` : String(x))).join(', ')
  }
  if (typeof v === 'boolean') return v ? t('Có') : t('Không')
  return v === undefined || v === '' ? '—' : String(v)
}

const HINT_LABELS: Record<string, string> = {
  brands: t('Thương hiệu (brands)'),
  mobile: t('Thiết bị di động'),
  platform: t('Nền tảng'),
  platformVersion: t('Phiên bản nền tảng'),
  architecture: t('Kiến trúc CPU'),
  bitness: t('Số bit'),
  model: t('Kiểu máy'),
  uaFullVersion: t('Phiên bản đầy đủ'),
  fullVersionList: t('Danh sách phiên bản đầy đủ'),
  wow64: t('Chạy 32 bit trên Windows 64 bit (WoW64)'),
  formFactors: t('Dạng thiết bị'),
}

export default function UserAgentPage() {
  const own = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const [ua, setUa] = useState(own)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const [hinted, setHinted] = useState<IResult | null>(null)
  const [highEntropy, setHighEntropy] = useState<Record<string, unknown> | null>(null)

  const uaData = (navigator as Navigator & { userAgentData?: UaData }).userAgentData
  const isOwn = ua.trim() === own.trim()

  // Client Hints chỉ có cho chính trình duyệt đang mở trang (Chrome, Edge, Opera… — không có trên Safari, Firefox)
  useEffect(() => {
    let alive = true
    uaData
      ?.getHighEntropyValues?.(HINTS)
      .then((v) => alive && setHighEntropy(v))
      .catch(() => undefined)
    Promise.resolve(new UAParser(own, EXTENSIONS).getResult().withClientHints())
      .then((r) => alive && setHinted(r))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [own, uaData])

  const result = useMemo(() => (ua.trim() ? new UAParser(ua.trim(), EXTENSIONS).getResult() : null), [ua])
  const r = isOwn && hinted ? hinted : result
  const bot = result ? isBot(result) : false
  const aiBot = result ? isAICrawler(result) : false

  const rows: [string, ReactNode][] = r
    ? [
        [
          t('Trình duyệt'),
          <span key="b">
            {joinParts(r.browser.name, r.browser.version) || '—'}
            {r.browser.type && BROWSER_TYPES[r.browser.type] && (
              <Chip size="small" label={BROWSER_TYPES[r.browser.type]} sx={{ ml: 1 }} />
            )}
          </span>,
        ],
        [t('Phiên bản chính'), r.browser.major || '—'],
        [t('Engine hiển thị'), joinParts(r.engine.name, r.engine.version) || '—'],
        [t('Hệ điều hành'), joinParts(r.os.name, r.os.version) || '—'],
        [
          t('Loại thiết bị'),
          r.device.type
            ? (DEVICE_TYPES[r.device.type] ?? r.device.type)
            : bot
              ? t('Không áp dụng (bot)')
              : t('Máy tính (UA không ghi loại thiết bị)'),
        ],
        [t('Hãng / kiểu máy'), joinParts(r.device.vendor, r.device.model) || '—'],
        [t('Kiến trúc CPU'), r.cpu.architecture || '—'],
      ]
    : []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Phân tích User-Agent')}
        description={t('Đọc chuỗi User-Agent để biết trình duyệt, engine, hệ điều hành, loại thiết bị và CPU. Mặc định là trình duyệt bạn đang dùng.')}
      />

      <CodeField
        label="User-Agent"
        value={ua}
        onChange={setUa}
        minRows={3}
        maxRows={8}
        placeholder="Mozilla/5.0 (…)"
        actions={
          <>
            <Button size="small" disabled={isOwn} onClick={() => setUa(own)}>
              {t('UA của tôi')}
            </Button>
            <Button size="small" endIcon={<ExpandMoreIcon />} onClick={(e) => setMenu(e.currentTarget)}>
              {t('Mẫu')}
            </Button>
            <Button size="small" color="inherit" disabled={!ua} onClick={() => setUa('')}>
              {t('Xoá')}
            </Button>
          </>
        }
      />
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {SAMPLES.map((s) => (
          <MenuItem
            key={s.label}
            onClick={() => {
              setUa(s.ua)
              setMenu(null)
            }}
          >
            {s.label}
          </MenuItem>
        ))}
      </Menu>

      {r && (
        <Section
          title={t('Kết quả phân tích')}
          action={
            isOwn ? <Chip color="primary" variant="outlined" label={t('Trình duyệt của bạn')} /> : undefined
          }
        >
          <Stack spacing={2}>
            {bot && (
              <Alert severity="info">
                {aiBot ? t('Đây là bot thu thập dữ liệu cho AI.') : t('Đây là bot / công cụ tự động, không phải người dùng thật.')}
              </Alert>
            )}
            <KV rows={rows} />
            {isOwn && hinted && result && joinParts(hinted.os.name, hinted.os.version) !== joinParts(result.os.name, result.os.version) && (
              <Typography variant="body2" color="text.secondary">
                {t('Đã chính xác hoá bằng Client Hints (chuỗi UA gốc ghi: {os}).', { os: joinParts(result.os.name, result.os.version) || '—' })}
              </Typography>
            )}
          </Stack>
        </Section>
      )}

      {isOwn && (
        <Section title={t('Client Hints của trình duyệt (navigator.userAgentData)')}>
          {uaData ? (
            <KV
              rows={[
                [HINT_LABELS.brands, <Code key="brands">{hintText(uaData.brands)}</Code>],
                [HINT_LABELS.mobile, hintText(uaData.mobile)],
                [HINT_LABELS.platform, <Code key="platform">{hintText(uaData.platform)}</Code>],
                ...HINTS.filter((h) => highEntropy && h in highEntropy).map(
                  (h): [string, ReactNode] => [HINT_LABELS[h] ?? h, <Code key={h}>{hintText(highEntropy?.[h])}</Code>],
                ),
              ]}
            />
          ) : (
            <Typography color="text.secondary">
              {t('Trình duyệt này không hỗ trợ User-Agent Client Hints (thường gặp ở Safari và Firefox) — chỉ có chuỗi User-Agent ở trên.')}
            </Typography>
          )}
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {t('Chrome, Edge đã "đóng băng" một phần chuỗi User-Agent (vd. luôn ghi Windows NT 10.0, Android 10; K). Client Hints cho biết thông tin thật như Windows 11, kiểu máy Android, phiên bản đầy đủ.')}
            </Typography>
          </Box>
        </Section>
      )}
    </Stack>
  )
}
