/**
 * Đo tốc độ mạng bằng máy chủ đo tốc độ công khai của Cloudflare (speed.cloudflare.com, cho phép CORS):
 *  - Độ trễ: nhiều yêu cầu 0 byte liên tiếp, trừ thời gian máy chủ tự báo (Server-Timing), lấy trung vị;
 *    jitter = trung bình chênh lệch giữa hai lần đo liền nhau.
 *  - Tải xuống / tải lên: vài luồng song song chạy trong một khoảng thời gian cố định, mỗi luồng tự tăng
 *    kích thước gói khi gói xong quá nhanh. Bỏ phần khởi động đầu (TCP slow start) rồi lấy tổng byte
 *    chia thời gian của phần còn lại.
 */

const BASE = 'https://speed.cloudflare.com'
const DOWN_MAX = 50_000_000 // máy chủ từ chối gói ≥ 100 MB
const UP_MAX = 16_000_000

export type Phase = 'latency' | 'download' | 'upload' | 'done'

export interface Point {
  /** giây kể từ đầu pha */
  t: number
  mbps: number
}

export interface SpeedState {
  phase: Phase
  pings: number[]
  pingMs?: number
  jitterMs?: number
  /** Tốc độ tức thời đang đo (Mbps) */
  liveMbps?: number
  downMbps?: number
  upMbps?: number
  downSeries: Point[]
  upSeries: Point[]
  /** Mã trung tâm dữ liệu Cloudflare (vd SIN) và quốc gia của bạn theo Cloudflare */
  colo?: string
  country?: string
  /** Lượng dữ liệu đã dùng (byte) */
  usedBytes: number
}

export interface Options {
  signal: AbortSignal
  onUpdate: (s: SpeedState) => void
  /** Thời lượng mỗi pha đo băng thông (ms) */
  phaseMs?: number
  warmupMs?: number
  streams?: number
  pingCount?: number
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

const bust = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

/** Tổng thời gian xử lý phía máy chủ trong Server-Timing (ms), để trừ khỏi thời gian đo độ trễ. */
function serverMs(h: string | null): number {
  if (!h) return 0
  let sum = 0
  for (const part of h.split(',')) {
    if (!/cfSpeed(Edge|Worker)/.test(part)) continue
    const m = /dur=([\d.]+)/.exec(part)
    if (m) sum += Number(m[1])
  }
  return sum
}

async function measureLatency(o: Options, st: SpeedState) {
  const n = o.pingCount ?? 20
  // Yêu cầu đầu mở kết nối (DNS, TCP, TLS) — không tính
  await fetch(`${BASE}/__down?bytes=0&r=${bust()}`, { signal: o.signal, cache: 'no-store' }).then((r) => r.arrayBuffer())
  for (let i = 0; i < n; i++) {
    const t0 = performance.now()
    const r = await fetch(`${BASE}/__down?bytes=0&r=${bust()}`, { signal: o.signal, cache: 'no-store' })
    await r.arrayBuffer()
    const ms = Math.max(0.5, performance.now() - t0 - serverMs(r.headers.get('server-timing')))
    st.pings = [...st.pings, ms]
    st.pingMs = median(st.pings)
    if (st.pings.length > 1) {
      let d = 0
      for (let k = 1; k < st.pings.length; k++) d += Math.abs(st.pings[k] - st.pings[k - 1])
      st.jitterMs = d / (st.pings.length - 1)
    }
    o.onUpdate({ ...st })
  }
}

function uploadOnce(size: number, body: Uint8Array<ArrayBuffer>, signal: AbortSignal, onBytes: (n: number) => void) {
  // XHR thay vì fetch để có tiến độ tải lên từng phần → đồ thị mượt
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let sent = 0
    xhr.open('POST', `${BASE}/__up?r=${bust()}`)
    xhr.upload.onprogress = (e) => {
      onBytes(e.loaded - sent)
      sent = e.loaded
    }
    xhr.onload = () => {
      if (sent < size) onBytes(size - sent)
      resolve()
    }
    xhr.onerror = () => reject(new Error('upload failed'))
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'))
    const abort = () => xhr.abort()
    signal.addEventListener('abort', abort, { once: true })
    xhr.onloadend = () => signal.removeEventListener('abort', abort)
    xhr.send(body)
  })
}

async function measureBandwidth(kind: 'download' | 'upload', o: Options, st: SpeedState): Promise<number> {
  const duration = o.phaseMs ?? 10_000
  const warmup = o.warmupMs ?? 2_000
  const streams = o.streams ?? (kind === 'download' ? 6 : 4)
  const cap = kind === 'download' ? 300_000_000 : 120_000_000 // không tiêu quá nhiều dữ liệu di động
  const ctrl = new AbortController()
  const stopOuter = () => ctrl.abort()
  o.signal.addEventListener('abort', stopOuter, { once: true })

  const t0 = performance.now()
  let bytes = 0
  let warmBytes = -1
  let warmAt = 0
  const history: { t: number; b: number }[] = [{ t: t0, b: 0 }]
  const series: Point[] = []
  const bodies = new Map<number, Uint8Array<ArrayBuffer>>()
  const add = (n: number) => {
    bytes += n
    st.usedBytes += n
  }

  let stopped = false
  const stop = () => {
    stopped = true
    ctrl.abort()
  }

  const sampler = setInterval(() => {
    const now = performance.now()
    history.push({ t: now, b: bytes })
    if (warmBytes < 0 && now - t0 >= warmup) {
      warmBytes = bytes
      warmAt = now
    }
    // Tốc độ tức thời: trung bình trượt trong 1 giây gần nhất
    let i = history.length - 1
    while (i > 0 && now - history[i - 1].t <= 1000) i--
    const from = history[Math.max(0, i - 1)]
    const live = now > from.t ? ((bytes - from.b) * 8) / ((now - from.t) / 1000) / 1e6 : 0
    series.push({ t: (now - t0) / 1000, mbps: live })
    st.liveMbps = live
    if (kind === 'download') st.downSeries = [...series]
    else st.upSeries = [...series]
    o.onUpdate({ ...st })
    if (now - t0 >= duration || bytes >= cap) stop()
  }, 200)

  const worker = async (idx: number) => {
    let size = kind === 'download' ? 1_000_000 : 250_000
    // Rải các luồng ra một chút để không cùng bắt tay một lúc
    await new Promise((r) => setTimeout(r, idx * 60))
    while (!stopped) {
      const start = performance.now()
      try {
        if (kind === 'download') {
          const r = await fetch(`${BASE}/__down?bytes=${size}&r=${bust()}`, { signal: ctrl.signal, cache: 'no-store' })
          if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`)
          const reader = r.body.getReader()
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            add(value.byteLength)
          }
        } else {
          let body = bodies.get(size)
          if (!body) {
            body = new Uint8Array(size)
            bodies.set(size, body)
          }
          await uploadOnce(size, body, ctrl.signal, add)
        }
      } catch (e) {
        if (stopped || ctrl.signal.aborted) return
        throw e
      }
      const took = performance.now() - start
      if (took < 800) size = Math.min(size * 2, kind === 'download' ? DOWN_MAX : UP_MAX)
    }
  }

  try {
    await Promise.all(Array.from({ length: streams }, (_, i) => worker(i)))
  } finally {
    clearInterval(sampler)
    o.signal.removeEventListener('abort', stopOuter)
  }
  if (o.signal.aborted) throw new DOMException('Aborted', 'AbortError')
  const end = performance.now()
  // Đo quá nhanh (đường truyền rất nhanh, chạm giới hạn dữ liệu trước khi hết khởi động) → lấy cả pha
  const useWarm = warmBytes >= 0 && end - warmAt > 500
  const b = useWarm ? bytes - warmBytes : bytes
  const s = (useWarm ? end - warmAt : end - t0) / 1000
  return s > 0 ? (b * 8) / s / 1e6 : 0
}

async function locate(signal: AbortSignal): Promise<{ colo?: string; country?: string }> {
  try {
    const txt = await fetch(`${BASE}/cdn-cgi/trace`, { signal, cache: 'no-store' }).then((r) => r.text())
    const get = (k: string) => new RegExp(`^${k}=(.+)$`, 'm').exec(txt)?.[1]?.trim()
    return { colo: get('colo'), country: get('loc') }
  } catch {
    return {}
  }
}

export async function runSpeedTest(o: Options): Promise<SpeedState> {
  const st: SpeedState = { phase: 'latency', pings: [], downSeries: [], upSeries: [], usedBytes: 0 }
  o.onUpdate({ ...st })
  Object.assign(st, await locate(o.signal))
  await measureLatency(o, st)

  st.phase = 'download'
  st.liveMbps = 0
  o.onUpdate({ ...st })
  st.downMbps = await measureBandwidth('download', o, st)

  st.phase = 'upload'
  st.liveMbps = 0
  o.onUpdate({ ...st })
  st.upMbps = await measureBandwidth('upload', o, st)

  st.phase = 'done'
  st.liveMbps = undefined
  o.onUpdate({ ...st })
  return st
}

/** Hiển thị Mbps gọn: 0,85 · 12,3 · 245 */
export function fmtMbps(v: number, locale: string): string {
  const digits = v < 1 ? 2 : v < 100 ? 1 : 0
  return v.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits })
}
