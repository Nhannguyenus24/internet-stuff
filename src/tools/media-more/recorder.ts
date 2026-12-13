/** Tiện ích chung cho quay màn hình và ghi âm bằng MediaRecorder. */

/** Chọn định dạng đầu tiên trình duyệt ghi được; '' = để trình duyệt tự chọn. */
export function pickMime(candidates: string[]): string {
  if (typeof MediaRecorder === 'undefined') return ''
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
}

export function extForMime(mime: string): string {
  if (mime.includes('mp4')) return mime.startsWith('audio') ? 'm4a' : 'mp4'
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('wav')) return 'wav'
  return 'webm'
}

/** "20261213-143005" — dùng đặt tên file */
export function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/**
 * Nhịp đồng hồ chạy trong Web Worker: setInterval/requestAnimationFrame ở trang chính bị trình duyệt
 * làm chậm (≈1 lần/giây) khi thẻ bị ẩn — đúng lúc người dùng chuyển sang cửa sổ đang quay.
 */
export function workerTicker(intervalMs: number, onTick: () => void): () => void {
  const src = 'let id;onmessage=(e)=>{clearInterval(id);if(e.data>0)id=setInterval(()=>postMessage(0),e.data)}'
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))
  const worker = new Worker(url)
  worker.onmessage = onTick
  worker.postMessage(intervalMs)
  return () => {
    worker.terminate()
    URL.revokeObjectURL(url)
  }
}

/** Đếm thời gian ghi, không tính lúc tạm dừng. */
export class Stopwatch {
  private acc = 0
  private since: number | null = null
  start() {
    this.acc = 0
    this.since = performance.now()
  }
  pause() {
    if (this.since !== null) this.acc += performance.now() - this.since
    this.since = null
  }
  resume() {
    if (this.since === null) this.since = performance.now()
  }
  get ms() {
    return this.acc + (this.since !== null ? performance.now() - this.since : 0)
  }
}

/** Mã hoá AudioBuffer thành WAV PCM 16-bit. */
export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels)
  const rate = buffer.sampleRate
  const frames = buffer.length
  const bytes = frames * channels * 2
  const view = new DataView(new ArrayBuffer(44 + bytes))
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  view.setUint32(4, 36 + bytes, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  str(36, 'data')
  view.setUint32(40, bytes, true)
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c))
  let o = 44
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]))
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true)
      o += 2
    }
  }
  return new Blob([view.buffer], { type: 'audio/wav' })
}

/** mm:ss hoặc h:mm:ss cho đồng hồ ghi âm / quay màn hình. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0')
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`
}

/**
 * Video/âm thanh ghi bằng MediaRecorder (WebM) không ghi độ dài vào file nên trình duyệt báo Infinity
 * và không tua được. Tua tới cuối một lần để trình duyệt tự tính độ dài.
 */
export function fixInfiniteDuration(el: HTMLMediaElement) {
  if (Number.isFinite(el.duration)) return
  const restore = () => {
    el.removeEventListener('durationchange', restore)
    if (Number.isFinite(el.duration)) el.currentTime = 0
    else el.addEventListener('durationchange', restore)
  }
  el.addEventListener('durationchange', restore)
  el.currentTime = Number.MAX_SAFE_INTEGER
}
