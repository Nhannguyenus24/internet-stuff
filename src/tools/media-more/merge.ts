import type { SourceInfo } from './info.ts'
import { even } from './probe.ts'

/** Kế hoạch ghép video (thuần, không phụ thuộc ffmpeg — để kiểm thử). */

export type MergeMode = 'auto' | 'copy' | 'encode'
export type MergeSize = 'first' | 1080 | 720 | 480

export interface MergeInput {
  path: string
  info: SourceInfo
  /** Độ dài trình duyệt đọc được (giây), dùng khi ffmpeg không biết (vd WebM ghi từ trình duyệt) */
  fallbackDuration: number
}

export interface MergeCommand {
  args: string[]
  /** Tên file danh sách concat cần ghi (chỉ khi ghép nhanh) */
  list?: { name: string; data: string }
  out: { name: string; ext: string; mime: string }
  copied: boolean
  totalSeconds: number
}

export class MergeIncompatible extends Error {}

function audioSig(i: SourceInfo): string {
  return i.audio ? `${i.audio.codec}/${i.audio.sampleRate}/${i.audio.channels}` : 'none'
}

/** Các clip có ghép nhanh (chép nguyên luồng) được không; trả về lý do nếu không. */
export function copyBlocker(infos: SourceInfo[]): 'video' | 'size' | 'fps' | 'audio' | null {
  const [a] = infos
  for (const b of infos.slice(1)) {
    if (!a.video || !b.video || a.video.codec !== b.video.codec || a.video.pixFmt !== b.video.pixFmt) return 'video'
    if (a.video.width !== b.video.width || a.video.height !== b.video.height) return 'size'
    if (Math.abs(a.video.fps - b.video.fps) > 0.01) return 'fps'
    if (audioSig(a) !== audioSig(b)) return 'audio'
  }
  return null
}

function copyContainer(info: SourceInfo): { ext: string; mime: string } {
  const v = info.video?.codec ?? ''
  const a = info.audio?.codec
  if (['h264', 'hevc', 'mpeg4'].includes(v) && (!a || a === 'aac' || a === 'mp3')) return { ext: 'mp4', mime: 'video/mp4' }
  if (['vp8', 'vp9', 'av1'].includes(v) && (!a || a === 'opus' || a === 'vorbis')) return { ext: 'webm', mime: 'video/webm' }
  return { ext: 'mkv', mime: 'video/x-matroska' }
}

const quote = (p: string) => `'${p.replace(/'/g, "'\\''")}'`

export function planMerge(inputs: MergeInput[], mode: MergeMode, size: MergeSize): MergeCommand {
  const infos = inputs.map((i) => i.info)
  const durations = inputs.map((i) => i.info.duration || i.fallbackDuration)
  const totalSeconds = durations.reduce((s, d) => s + d, 0)
  const blocker = copyBlocker(infos)
  if (mode === 'copy' && blocker) throw new MergeIncompatible(blocker)

  if (mode === 'copy' || (mode === 'auto' && !blocker)) {
    const c = copyContainer(infos[0])
    const list = `ffconcat version 1.0\n${inputs.map((i) => `file ${quote(i.path)}`).join('\n')}\n`
    const out = { name: `out.${c.ext}`, ...c }
    return {
      args: [
        '-f', 'concat', '-safe', '0', '-i', 'list.txt',
        '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy',
        ...(c.ext === 'mp4' ? ['-movflags', '+faststart', ...(infos[0].video?.codec === 'hevc' ? ['-tag:v', 'hvc1'] : [])] : []),
        out.name,
      ],
      list: { name: 'list.txt', data: list },
      out,
      copied: true,
      totalSeconds,
    }
  }

  // Mã hoá lại: đưa mọi clip về cùng khung hình (thêm viền đen nếu khác tỉ lệ), cùng fps, cùng kiểu âm thanh
  const first = infos[0].video!
  let w = even(first.width)
  let h = even(first.height)
  if (size !== 'first') {
    if (first.width >= first.height) {
      h = size
      w = even((size * first.width) / first.height)
    } else {
      w = size
      h = even((size * first.height) / first.width)
    }
  }
  const fps = first.fps > 0 && first.fps <= 60 ? Math.round(first.fps * 1000) / 1000 : 30
  const withAudio = infos.some((i) => i.audio)
  const parts: string[] = []
  const pads: string[] = []
  inputs.forEach((inp, i) => {
    parts.push(
      `[${i}:v:0]scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps},format=yuv420p,setpts=PTS-STARTPTS[v${i}]`,
    )
    pads.push(`[v${i}]`)
    if (withAudio) {
      if (inp.info.audio) {
        parts.push(`[${i}:a:0]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${i}]`)
      } else {
        // Clip không có tiếng: chèn khoảng lặng (concat tự bù phần còn thiếu nếu không biết độ dài)
        const d = durations[i] > 0 ? durations[i].toFixed(3) : '0.1'
        parts.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${d}[a${i}]`)
      }
      pads.push(`[a${i}]`)
    }
  })
  parts.push(`${pads.join('')}concat=n=${inputs.length}:v=1:a=${withAudio ? 1 : 0}${withAudio ? '[v][a]' : '[v]'}`)
  const out = { name: 'out.mp4', ext: 'mp4', mime: 'video/mp4' }
  return {
    args: [
      ...inputs.flatMap((i) => ['-i', i.path]),
      '-filter_complex', parts.join(';'),
      '-map', '[v]', ...(withAudio ? ['-map', '[a]'] : []),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
      ...(withAudio ? ['-c:a', 'aac', '-b:a', '160k'] : ['-an']),
      '-movflags', '+faststart',
      out.name,
    ],
    out,
    copied: false,
    totalSeconds,
  }
}
