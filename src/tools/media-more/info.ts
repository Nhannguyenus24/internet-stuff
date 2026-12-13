/** Đọc thông tin luồng từ log `ffmpeg -i` (không phụ thuộc lõi WASM để kiểm thử được). */

export interface SourceInfo {
  /** Giây; 0 nếu không rõ */
  duration: number
  /** Kích thước khi hiển thị (đã tính góc xoay ghi trong file) */
  video?: { codec: string; width: number; height: number; fps: number; pixFmt: string }
  audio?: { codec: string; sampleRate: number; channels: string }
}

/** Tách theo dấu phẩy nằm ngoài ngoặc: "h264 (High), yuv420p(tv, bt709), 1920x1080" → 3 phần */
function splitTop(s: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    else if (ch === ')') depth = Math.max(0, depth - 1)
    if (ch === ',' && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out
}

export function parseSourceInfo(lines: string[]): SourceInfo {
  const info: SourceInfo = { duration: 0 }
  let rotation = 0
  for (const line of lines) {
    if (/^Output #/.test(line)) break
    const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(line)
    if (d && !info.duration) info.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])
    const r = /rotation of (-?[\d.]+) degrees/.exec(line) ?? /^\s*rotate\s*:\s*(-?\d+)/.exec(line)
    if (r && info.video && !rotation) rotation = Math.round(Number(r[1]))
    if (!/Stream #\d+:\d+/.test(line)) continue
    const v = /Video: (\w+)/.exec(line)
    const size = /[, ](\d{2,5})x(\d{2,5})[, [\]]/.exec(`${line} `)
    if (v && size && !info.video && !line.includes('attached pic')) {
      const fps = /([\d.]+) fps/.exec(line) ?? /([\d.]+) tbr/.exec(line)
      const pixFmt = /^\s*(\w+)/.exec(splitTop(line.slice(line.indexOf('Video:') + 6))[1] ?? '')?.[1] ?? ''
      info.video = { codec: v[1], pixFmt, width: Number(size[1]), height: Number(size[2]), fps: fps ? Number(fps[1]) : 0 }
    }
    const a = /Audio: (\w+)[^,]*, (\d+) Hz, ([\w.()]+)/.exec(line) ?? /Audio: (\w+)/.exec(line)
    if (a && !info.audio) info.audio = { codec: a[1], sampleRate: Number(a[2] ?? 0), channels: a[3] ?? '' }
  }
  if (info.video && Math.abs(rotation) % 180 === 90) {
    info.video = { ...info.video, width: info.video.height, height: info.video.width }
  }
  return info
}
