import { useEffect, useRef, useState } from 'react'

/** "1:02:03", "02:03" hoặc kèm phần trăm giây "02:03.45". Âm thì coi như 0. */
export function formatClock(ms: number, opts: { centis?: boolean; forceHours?: boolean } = {}): string {
  const total = Math.max(0, ms)
  // Đồng hồ đếm ngược làm tròn lên (còn 0,2 giây vẫn hiện 00:01); bấm giờ thì cắt xuống.
  const secs = opts.centis ? Math.floor(total / 1000) : Math.ceil(total / 1000)
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  let out = h > 0 || opts.forceHours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
  if (opts.centis) out += `.${pad(Math.floor((total % 1000) / 10))}`
  return out
}

/**
 * Gọi lại component đều đặn khi `active`. Dùng một Web Worker nhỏ làm nhịp vì trình duyệt bóp chậm
 * setInterval của tab nền (có khi tới 1 phút/lần) nhưng không bóp worker. Thời gian thật luôn tính
 * bằng Date.now() nên nhịp có trễ cũng không làm sai đồng hồ.
 */
export function useTicker(active: boolean, intervalMs = 100, onTick?: (now: number) => void): number {
  const [now, setNow] = useState(() => Date.now())
  const cb = useRef(onTick)
  useEffect(() => {
    cb.current = onTick
  })
  useEffect(() => {
    if (!active) return
    const tick = () => {
      const n = Date.now()
      setNow(n)
      cb.current?.(n)
    }
    tick()
    let worker: Worker | null = null
    let url = ''
    try {
      url = URL.createObjectURL(
        new Blob([`setInterval(function(){postMessage(0)},${intervalMs})`], { type: 'text/javascript' }),
      )
      worker = new Worker(url)
      worker.onmessage = tick
    } catch {
      worker = null
    }
    const id = worker ? 0 : window.setInterval(tick, intervalMs)
    // Quay lại tab thì cập nhật ngay, không chờ nhịp kế tiếp
    document.addEventListener('visibilitychange', tick)
    return () => {
      worker?.terminate()
      if (url) URL.revokeObjectURL(url)
      if (id) window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [active, intervalMs])
  return now
}

/** Đặt tiêu đề tab khi `title` khác null; trả lại tiêu đề cũ khi thôi. */
export function useDocumentTitle(title: string | null) {
  const original = useRef<string | null>(null)
  useEffect(() => {
    if (title === null) return
    if (original.current === null) original.current = document.title
    document.title = title
  }, [title])
  useEffect(() => {
    if (title !== null) return
    if (original.current !== null) {
      document.title = original.current
      original.current = null
    }
  }, [title])
  useEffect(
    () => () => {
      if (original.current !== null) document.title = original.current
    },
    [],
  )
}

// ---------- Âm báo ----------

let ctx: AudioContext | null = null

/** Gọi trong lúc người dùng bấm nút (Bắt đầu…) để trình duyệt cho phép phát âm thanh về sau. */
export function primeAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

/**
 * Chuông báo: các tiếng "bíp bíp bíp" lặp lại trong `seconds` giây. Trả về hàm tắt chuông.
 * `volume` từ 0 đến 1.
 */
export function playAlarm(seconds = 8, volume = 0.6): () => void {
  primeAudio()
  if (!ctx) return () => {}
  const ac = ctx
  const master = ac.createGain()
  master.gain.value = volume
  master.connect(ac.destination)
  const start = ac.currentTime + 0.05
  for (let k = 0; k < seconds; k++) {
    for (let b = 0; b < 3; b++) {
      const t0 = start + k + b * 0.18
      const osc = ac.createOscillator()
      const g = ac.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      g.gain.setValueAtTime(0, t0)
      g.gain.linearRampToValueAtTime(1, t0 + 0.01)
      g.gain.setValueAtTime(1, t0 + 0.11)
      g.gain.linearRampToValueAtTime(0, t0 + 0.13)
      osc.connect(g)
      g.connect(master)
      osc.start(t0)
      osc.stop(t0 + 0.14)
    }
  }
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    master.gain.cancelScheduledValues(ac.currentTime)
    master.gain.setValueAtTime(0, ac.currentTime)
    master.disconnect()
  }
}

/** Một tiếng "ting" ngắn (chuyển pha Pomodoro…). */
export function playChime(volume = 0.5) {
  primeAudio()
  if (!ctx) return
  const ac = ctx
  const t0 = ac.currentTime + 0.02
  ;[660, 990].forEach((f, i) => {
    const osc = ac.createOscillator()
    const g = ac.createGain()
    osc.frequency.value = f
    g.gain.setValueAtTime(0, t0 + i * 0.2)
    g.gain.linearRampToValueAtTime(volume, t0 + i * 0.2 + 0.01)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.2 + 0.6)
    osc.connect(g)
    g.connect(ac.destination)
    osc.start(t0 + i * 0.2)
    osc.stop(t0 + i * 0.2 + 0.65)
  })
}

// ---------- Thông báo hệ thống ----------

export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied'

export const notifyState = (): NotifyState =>
  typeof Notification === 'undefined' ? 'unsupported' : (Notification.permission as NotifyState)

/** Hiện thông báo của hệ điều hành nếu đã được cho phép; không thì thôi. */
export function notify(title: string, body: string) {
  if (notifyState() !== 'granted') return
  try {
    const n = new Notification(title, { body, tag: 'internet-stuff-timer' })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    // Một số trình duyệt di động chỉ cho thông báo qua service worker — bỏ qua
  }
}

/** Đọc / ghi cài đặt nhỏ vào localStorage, lỗi thì dùng mặc định. */
export function loadJSON<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const v = JSON.parse(raw) as unknown
    return v && typeof v === 'object' ? { ...fallback, ...(v as Partial<T>) } : fallback
  } catch {
    return fallback
  }
}

export function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // hết chỗ / chế độ riêng tư — bỏ qua
  }
}

/** Khung chứa đồng hồ: khi toàn màn hình thì nền phủ kín và căn giữa. */
export const clockFrameSx = {
  bgcolor: 'background.paper',
  borderRadius: 2,
  p: { xs: 2, sm: 3 },
  '&:fullscreen': {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 0,
  },
} as const
