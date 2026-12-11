export interface AudioFormat {
  id: string
  label: string
  ext: string
  mime: string
  /** Tham số chọn bộ mã hoá */
  codec: string[]
  /** Có chọn bitrate (nén mất dữ liệu) */
  lossy: boolean
}

/**
 * Chỉ gồm các bộ mã hoá có thật trong @ffmpeg/core 0.12.10 (đã kiểm bằng `ffmpeg -encoders`):
 * libmp3lame, aac, libvorbis, libopus, pcm_s16le, flac.
 */
export const AUDIO_FORMATS: AudioFormat[] = [
  { id: 'mp3', label: 'MP3', ext: 'mp3', mime: 'audio/mpeg', codec: ['-c:a', 'libmp3lame'], lossy: true },
  { id: 'm4a', label: 'M4A (AAC)', ext: 'm4a', mime: 'audio/mp4', codec: ['-c:a', 'aac', '-movflags', '+faststart'], lossy: true },
  { id: 'ogg', label: 'OGG (Vorbis)', ext: 'ogg', mime: 'audio/ogg', codec: ['-c:a', 'libvorbis'], lossy: true },
  { id: 'opus', label: 'Opus', ext: 'opus', mime: 'audio/ogg', codec: ['-c:a', 'libopus'], lossy: true },
  { id: 'wav', label: 'WAV', ext: 'wav', mime: 'audio/wav', codec: ['-c:a', 'pcm_s16le'], lossy: false },
  { id: 'flac', label: 'FLAC', ext: 'flac', mime: 'audio/flac', codec: ['-c:a', 'flac'], lossy: false },
]

export const BITRATES = [64, 96, 128, 192, 256, 320]

export function audioFormat(id: string): AudioFormat {
  return AUDIO_FORMATS.find((f) => f.id === id) ?? AUDIO_FORMATS[0]
}

/** Tham số mã hoá âm thanh đầy đủ cho một định dạng + bitrate (kbps). */
export function audioArgs(format: AudioFormat, bitrate: number): string[] {
  return [...format.codec, ...(format.lossy ? ['-b:a', `${bitrate}k`] : [])]
}

/** Codec nguồn → định dạng file chứa được nó mà không cần mã hoá lại. */
export function containerForCodec(codec: string): { ext: string; mime: string } | null {
  if (codec === 'aac' || codec === 'alac') return { ext: 'm4a', mime: 'audio/mp4' }
  if (codec === 'mp3') return { ext: 'mp3', mime: 'audio/mpeg' }
  if (codec === 'opus') return { ext: 'opus', mime: 'audio/ogg' }
  if (codec === 'vorbis') return { ext: 'ogg', mime: 'audio/ogg' }
  if (codec === 'flac') return { ext: 'flac', mime: 'audio/flac' }
  if (/^pcm_(s16le|s24le|s32le|u8|f32le)$/.test(codec)) return { ext: 'wav', mime: 'audio/wav' }
  return null
}
