/** Dựng tham số ffmpeg cho công cụ đổi tốc độ / xoay / lật / tắt tiếng (thuần, để kiểm thử). */

export type Rotation = 0 | 90 | 180 | 270

export interface SpeedOptions {
  speed: number
  /** Xoay theo chiều kim đồng hồ */
  rotate: Rotation
  flipH: boolean
  flipV: boolean
  mute: boolean
}

/** atempo chỉ nhận 0.5–2 mỗi lần (bản ffmpeg cũ) nên nối nhiều bộ lọc: 4× = 2×2, 0.25× = 0.5×0.5 */
export function atempoChain(speed: number): string {
  const parts: string[] = []
  let s = speed
  while (s > 2 + 1e-9) {
    parts.push('atempo=2')
    s /= 2
  }
  while (s < 0.5 - 1e-9) {
    parts.push('atempo=0.5')
    s /= 0.5
  }
  if (Math.abs(s - 1) > 1e-9 || parts.length === 0) parts.push(`atempo=${+s.toFixed(6)}`)
  return parts.join(',')
}

export function videoFilters(o: SpeedOptions, srcFps: number): string[] {
  const f: string[] = []
  if (o.rotate === 90) f.push('transpose=clock')
  else if (o.rotate === 270) f.push('transpose=cclock')
  else if (o.rotate === 180) f.push('hflip', 'vflip')
  if (o.flipH) f.push('hflip')
  if (o.flipV) f.push('vflip')
  if (o.speed !== 1) {
    f.push(`setpts=PTS/${o.speed}`)
    // Tua nhanh làm số khung hình/giây tăng theo — giới hạn 60 để file không phình to vô ích
    const outFps = srcFps > 0 ? srcFps * o.speed : 0
    if (o.speed > 1 && (outFps > 60 || outFps === 0)) f.push(`fps=${srcFps > 0 ? Math.min(60, +(outFps).toFixed(3)) : 30}`)
  }
  return f
}

export function isIdentity(o: SpeedOptions): boolean {
  return o.speed === 1 && o.rotate === 0 && !o.flipH && !o.flipV && !o.mute
}

/** Chỉ tắt tiếng: chép nguyên hình, khỏi mã hoá lại. */
export function onlyMute(o: SpeedOptions): boolean {
  return o.mute && o.speed === 1 && o.rotate === 0 && !o.flipH && !o.flipV
}

export function buildSpeedArgs(
  o: SpeedOptions,
  input: string,
  info: { video?: { fps: number }; audio?: { codec: string } },
  out: string,
): string[] {
  if (onlyMute(o)) {
    const faststart = /\.(mp4|m4v|mov)$/i.test(out) ? ['-movflags', '+faststart'] : []
    return ['-i', input, '-map', '0:v:0', '-c:v', 'copy', '-an', ...faststart, out]
  }
  // H.264 4:2:0 cần cạnh chẵn (video gốc cạnh lẻ hiếm gặp nhưng có)
  const vf = [...videoFilters(o, info.video?.fps ?? 0), 'scale=trunc(iw/2)*2:trunc(ih/2)*2']
  const withAudio = !o.mute && !!info.audio
  const audio = !withAudio
    ? ['-an']
    : o.speed === 1 && info.audio?.codec === 'aac'
      ? ['-c:a', 'copy']
      : [...(o.speed !== 1 ? ['-af', atempoChain(o.speed)] : []), '-c:a', 'aac', '-b:a', '160k']
  return [
    '-i', input,
    '-map', '0:v:0', ...(withAudio ? ['-map', '0:a:0'] : []),
    '-vf', vf.join(','),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    ...audio,
    // Xoay bằng bộ lọc rồi thì bỏ thông tin xoay cũ trong file, kẻo trình phát xoay thêm lần nữa
    '-metadata:s:v:0', 'rotate=0',
    '-movflags', '+faststart',
    out,
  ]
}
