import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import DownloadIcon from '@mui/icons-material/Download'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import { UAParser } from 'ua-parser-js'
import CopyButton from '../../components/CopyButton.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { KV } from '../network/common.tsx'

type Row = [string, string]

interface Group {
  title: string
  rows: Row[]
}

interface Feature {
  name: string
  ok: boolean
}

const yes = () => t('Có')
const no = () => t('Không')
const yn = (b: boolean) => (b ? yes() : no())
const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches

/** Mô-đun WebAssembly nhỏ nhất dùng lệnh SIMD (theo wasm-feature-detect) */
const WASM_SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])
/** Mô-đun dùng exception handling (try/catch) */
const WASM_EH = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 8, 1, 6, 0, 6, 64, 25, 11, 11])

function wasmValid(bytes: Uint8Array): boolean {
  try {
    return typeof WebAssembly === 'object' && WebAssembly.validate(bytes.buffer as ArrayBuffer)
  } catch {
    return false
  }
}

function webgl(): { version: string; vendor: string; renderer: string; maxTexture: string } | null {
  try {
    const canvas = document.createElement('canvas')
    const gl2 = canvas.getContext('webgl2')
    const gl = gl2 ?? canvas.getContext('webgl')
    if (!gl) return null
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const info = {
      version: gl2 ? 'WebGL 2' : 'WebGL 1',
      vendor: String(dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)),
      renderer: String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
      maxTexture: String(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return info
  } catch {
    return null
  }
}

function storageOk(kind: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const s = window[kind]
    const k = '__probe__'
    s.setItem(k, '1')
    s.removeItem(k)
    return true
  } catch {
    return false
  }
}

function features(): Feature[] {
  const w = window as unknown as Record<string, unknown>
  const n = navigator as unknown as Record<string, unknown>
  const css = (q: string) => typeof CSS !== 'undefined' && CSS.supports(q)
  return [
    { name: 'WebAssembly', ok: typeof WebAssembly === 'object' },
    { name: 'WebAssembly SIMD', ok: wasmValid(WASM_SIMD) },
    { name: 'WebAssembly Exceptions', ok: wasmValid(WASM_EH) },
    { name: 'WebGPU', ok: 'gpu' in navigator },
    { name: 'WebGL 2', ok: (() => { try { return Boolean(document.createElement('canvas').getContext('webgl2')) } catch { return false } })() },
    { name: 'WebCodecs', ok: 'VideoEncoder' in w },
    { name: 'WebRTC', ok: 'RTCPeerConnection' in w },
    { name: 'WebTransport', ok: 'WebTransport' in w },
    { name: 'WebSocket', ok: 'WebSocket' in w },
    { name: 'Service Worker', ok: 'serviceWorker' in navigator },
    { name: 'Web Worker', ok: 'Worker' in w },
    { name: 'SharedArrayBuffer', ok: typeof SharedArrayBuffer === 'function' },
    { name: 'Cross-origin isolated', ok: Boolean(w.crossOriginIsolated) },
    { name: 'OffscreenCanvas', ok: 'OffscreenCanvas' in w },
    { name: 'IndexedDB', ok: 'indexedDB' in w },
    { name: 'Origin Private File System', ok: Boolean(navigator.storage && 'getDirectory' in navigator.storage) },
    { name: 'File System Access', ok: 'showOpenFilePicker' in w },
    { name: 'Compression Streams', ok: 'CompressionStream' in w },
    { name: 'Clipboard API', ok: Boolean(navigator.clipboard) },
    { name: 'Web Share', ok: 'share' in navigator },
    { name: 'Notifications', ok: 'Notification' in w },
    { name: 'Push API', ok: 'PushManager' in w },
    { name: 'Geolocation', ok: 'geolocation' in navigator },
    { name: 'WebAuthn / Passkey', ok: 'PublicKeyCredential' in w },
    { name: 'Payment Request', ok: 'PaymentRequest' in w },
    { name: 'Web Bluetooth', ok: 'bluetooth' in n },
    { name: 'WebUSB', ok: 'usb' in n },
    { name: 'Web Serial', ok: 'serial' in n },
    { name: 'WebHID', ok: 'hid' in n },
    { name: 'Web MIDI', ok: 'requestMIDIAccess' in n },
    { name: 'WebXR', ok: 'xr' in n },
    { name: 'Gamepad', ok: 'getGamepads' in navigator },
    { name: 'Vibration', ok: 'vibrate' in navigator },
    { name: 'Screen Wake Lock', ok: 'wakeLock' in n },
    { name: 'Media Recorder', ok: 'MediaRecorder' in w },
    { name: 'Picture-in-Picture', ok: 'pictureInPictureEnabled' in document },
    { name: 'Speech Synthesis', ok: 'speechSynthesis' in w },
    { name: 'Speech Recognition', ok: 'SpeechRecognition' in w || 'webkitSpeechRecognition' in w },
    { name: 'View Transitions', ok: 'startViewTransition' in document },
    { name: 'Popover', ok: typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype },
    { name: 'CSS :has()', ok: css('selector(:has(a))') },
    { name: 'CSS Container Queries', ok: css('container-type: inline-size') },
    { name: 'CSS Nesting', ok: css('selector(&)') },
    { name: 'Intl.Segmenter', ok: typeof Intl === 'object' && 'Segmenter' in Intl },
  ]
}

function bytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${Math.round(n / 1024)} KB`
}

async function collect(): Promise<{ groups: Group[]; features: Feature[] }> {
  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean; type?: string }
    globalPrivacyControl?: boolean
    gpu?: { requestAdapter: () => Promise<{ info?: { vendor?: string; architecture?: string; description?: string } } | null> }
    getBattery?: () => Promise<{ level: number; charging: boolean }>
  }
  let ua = UAParser(navigator.userAgent)
  try {
    // Client Hints cho biết đúng Windows 11, model điện thoại… trên Chromium
    ua = await ua.withClientHints()
  } catch {
    // giữ kết quả từ chuỗi UA
  }
  const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' ') || '—'

  const dpr = window.devicePixelRatio || 1
  const tz = Intl.DateTimeFormat().resolvedOptions()
  const offsetMin = -new Date().getTimezoneOffset()
  const offset = `UTC${offsetMin >= 0 ? '+' : '−'}${String(Math.floor(Math.abs(offsetMin) / 60)).padStart(2, '0')}:${String(Math.abs(offsetMin) % 60).padStart(2, '0')}`

  const gl = webgl()
  let gpuInfo = ''
  if (nav.gpu) {
    try {
      const adapter = await nav.gpu.requestAdapter()
      const info = adapter?.info
      gpuInfo = info ? join(info.vendor, info.architecture, info.description) : adapter ? t('có') : t('không có adapter')
    } catch {
      gpuInfo = '—'
    }
  }

  let quota = '—'
  let persisted = '—'
  try {
    const est = await navigator.storage?.estimate()
    if (est?.quota) quota = t('{used} đã dùng / {quota}', { used: bytes(est.usage ?? 0), quota: bytes(est.quota) })
    if (navigator.storage?.persisted) persisted = yn(await navigator.storage.persisted())
  } catch {
    // bỏ qua
  }

  let battery: Row[] = []
  try {
    if (nav.getBattery) {
      const b = await nav.getBattery()
      battery = [[t('Pin'), `${Math.round(b.level * 100)}%${b.charging ? ` · ${t('đang sạc')}` : ''}`]]
    }
  } catch {
    battery = []
  }

  const c = nav.connection
  const groups: Group[] = [
    {
      title: t('Trình duyệt & hệ điều hành'),
      rows: [
        [t('Trình duyệt'), join(ua.browser.name, ua.browser.version)],
        [t('Engine'), join(ua.engine.name, ua.engine.version)],
        [t('Hệ điều hành'), join(ua.os.name, ua.os.version)],
        [t('Thiết bị'), join(ua.device.vendor, ua.device.model, ua.device.type ? `(${ua.device.type})` : undefined) === '—' ? t('Máy tính') : join(ua.device.vendor, ua.device.model, ua.device.type ? `(${ua.device.type})` : undefined)],
        [t('Kiến trúc CPU'), ua.cpu.architecture ?? '—'],
        ['User-Agent', navigator.userAgent],
      ],
    },
    {
      title: t('Màn hình'),
      rows: [
        [t('Độ phân giải'), `${screen.width} × ${screen.height} (${t('thực ≈ {w} × {h}', { w: Math.round(screen.width * dpr), h: Math.round(screen.height * dpr) })})`],
        [t('Khung trình duyệt (viewport)'), `${window.innerWidth} × ${window.innerHeight}`],
        [t('Tỉ lệ điểm ảnh (DPR)'), `${+dpr.toFixed(3)}`],
        [t('Độ sâu màu'), t('{bits} bit', { bits: screen.colorDepth })],
        [t('Gam màu'), mq('(color-gamut: rec2020)') ? 'Rec.2020' : mq('(color-gamut: p3)') ? 'Display P3' : 'sRGB'],
        ['HDR', yn(mq('(dynamic-range: high)'))],
        [t('Hướng'), screen.orientation?.type ?? '—'],
      ],
    },
    {
      title: t('Phần cứng'),
      rows: [
        [t('Số luồng CPU'), String(navigator.hardwareConcurrency ?? '—')],
        [t('Bộ nhớ RAM (ước lượng)'), nav.deviceMemory ? t('≥ {gb} GB (trình duyệt làm tròn, tối đa báo 8)', { gb: nav.deviceMemory }) : '—'],
        [t('Màn hình cảm ứng'), navigator.maxTouchPoints > 0 ? t('Có ({count} điểm)', { count: navigator.maxTouchPoints }) : no()],
        [t('Con trỏ chính'), mq('(pointer: coarse)') ? t('ngón tay (coarse)') : mq('(pointer: fine)') ? t('chuột / bút (fine)') : '—'],
        ['WebGL', gl ? gl.version : t('không hỗ trợ')],
        [t('GPU (WebGL)'), gl ? join(gl.vendor, '·', gl.renderer) : '—'],
        [t('Kích thước texture tối đa'), gl?.maxTexture ?? '—'],
        ...(nav.gpu ? ([[t('GPU (WebGPU)'), gpuInfo]] as Row[]) : []),
        ...battery,
      ],
    },
    {
      title: t('Ngôn ngữ & thời gian'),
      rows: [
        [t('Ngôn ngữ ưu tiên'), (navigator.languages ?? [navigator.language]).join(', ')],
        [t('Múi giờ'), `${tz.timeZone} (${offset})`],
        [t('Định dạng vùng (Intl)'), tz.locale],
        [t('Lịch / hệ số'), `${tz.calendar} / ${tz.numberingSystem}`],
        [t('Giờ máy'), new Date().toString()],
      ],
    },
    {
      title: t('Mạng'),
      rows: [
        [t('Trực tuyến'), yn(navigator.onLine)],
        ...(c
          ? ([
              [t('Loại kết nối (ước lượng)'), join(c.effectiveType, c.type ? `· ${c.type}` : undefined)],
              [t('Băng thông ước lượng'), c.downlink !== undefined ? `${c.downlink} Mbps` : '—'],
              [t('Độ trễ ước lượng'), c.rtt !== undefined ? `${c.rtt} ms` : '—'],
              [t('Tiết kiệm dữ liệu'), yn(Boolean(c.saveData))],
            ] as Row[])
          : ([[t('Network Information API'), t('không hỗ trợ (Firefox, Safari)')]] as Row[])),
      ],
    },
    {
      title: t('Lưu trữ & riêng tư'),
      rows: [
        ['Cookie', yn(navigator.cookieEnabled)],
        ['localStorage', yn(storageOk('localStorage'))],
        ['sessionStorage', yn(storageOk('sessionStorage'))],
        [t('Dung lượng cho trang'), quota],
        [t('Lưu trữ bền vững'), persisted],
        ['Do Not Track', navigator.doNotTrack === '1' ? t('Bật') : t('Tắt')],
        ['Global Privacy Control', nav.globalPrivacyControl ? t('Bật') : t('Tắt')],
        [t('Ngữ cảnh bảo mật (HTTPS)'), yn(window.isSecureContext)],
      ],
    },
    {
      title: t('Tuỳ chọn hiển thị'),
      rows: [
        [t('Giao diện'), mq('(prefers-color-scheme: dark)') ? t('Tối') : t('Sáng')],
        [t('Giảm chuyển động'), yn(mq('(prefers-reduced-motion: reduce)'))],
        [t('Tương phản cao'), yn(mq('(prefers-contrast: more)') || mq('(forced-colors: active)'))],
        [t('Giảm độ trong suốt'), yn(mq('(prefers-reduced-transparency: reduce)'))],
      ],
    },
  ]
  return { groups, features: features() }
}

function report(groups: Group[], feats: Feature[]): string {
  const lines: string[] = []
  for (const g of groups) {
    lines.push(`== ${g.title} ==`)
    for (const [k, v] of g.rows) lines.push(`${k}: ${v}`)
    lines.push('')
  }
  lines.push(`== ${t('Tính năng được hỗ trợ')} ==`)
  for (const f of feats) lines.push(`[${f.ok ? 'x' : ' '}] ${f.name}`)
  return lines.join('\n')
}

export default function BrowserInfoPage() {
  const [data, setData] = useState<{ groups: Group[]; features: Feature[] } | null>(null)

  useEffect(() => {
    let alive = true
    void collect().then((d) => alive && setData(d))
    return () => {
      alive = false
    }
  }, [])

  const text = data ? report(data.groups, data.features) : ''
  const supported = data?.features.filter((f) => f.ok).length ?? 0

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Thông tin trình duyệt & thiết bị')}
        description={t('Xem trình duyệt, hệ điều hành, màn hình, GPU, ngôn ngữ, múi giờ, mạng, lưu trữ và các tính năng web được hỗ trợ — chép thành báo cáo để gửi bộ phận hỗ trợ.')}
      />

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <CopyButton label={t('Chép báo cáo')} text={text} size="medium" />
        <Button startIcon={<DownloadIcon />} disabled={!text} onClick={() => downloadText(text, 'browser-info.txt')}>
          {t('Tải về .txt')}
        </Button>
      </Stack>

      {!data ? (
        <Typography color="text.secondary">{t('Đang đọc thông tin…')}</Typography>
      ) : (
        <>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '1fr 1fr' }, alignItems: 'start' }}>
            {data.groups.map((g) => (
              <Section key={g.title} title={g.title}>
                <KV
                  rows={g.rows.map(([k, v]) => [
                    k,
                    k === 'User-Agent' ? (
                      <Box component="span" key={k} sx={{ fontFamily: MONO, fontSize: '0.875rem' }}>
                        {v}
                      </Box>
                    ) : (
                      v
                    ),
                  ])}
                />
              </Section>
            ))}
          </Box>

          <Section title={t('Tính năng được hỗ trợ ({count}/{total})', { count: supported, total: data.features.length })}>
            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))' }}>
              {data.features.map((f) => (
                <Stack key={f.name} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  {f.ok ? <CheckCircleIcon color="success" fontSize="small" /> : <HighlightOffIcon color="error" fontSize="small" />}
                  <Typography variant="body2" color={f.ok ? 'text.primary' : 'text.secondary'}>
                    {f.name}
                  </Typography>
                </Stack>
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              {t('Kiểm tra bằng cách dò API có tồn tại không — một số tính năng còn cần quyền hoặc phần cứng mới dùng được.')}
            </Typography>
          </Section>
        </>
      )}
    </Stack>
  )
}
