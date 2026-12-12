/** Tiện ích cho Web Speech API (đọc văn bản và nhận dạng giọng nói). */

export interface Chunk {
  /** Vị trí bắt đầu trong văn bản gốc */
  start: number
  text: string
}

const MAX_CHUNK = 220

/**
 * Chia văn bản thành từng câu (và cắt nhỏ câu quá dài ở dấu phẩy / khoảng trắng) để mỗi lượt đọc ngắn —
 * Chrome tự dừng khi một lượt đọc kéo dài quá ~15 giây.
 */
export function chunkText(text: string): Chunk[] {
  const out: Chunk[] = []
  const re = /[^.!?…。！？\n]+[.!?…。！？]*["'”’)\]]*|\n+/g
  for (const m of text.matchAll(re)) {
    let start = m.index
    let s = m[0]
    // Bỏ khoảng trắng đầu
    const lead = s.length - s.trimStart().length
    start += lead
    s = s.slice(lead)
    while (s.length > MAX_CHUNK) {
      const window = s.slice(0, MAX_CHUNK)
      let cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '))
      if (cut < MAX_CHUNK / 3) cut = window.lastIndexOf(' ')
      if (cut <= 0) cut = MAX_CHUNK
      else cut += 1
      out.push({ start, text: s.slice(0, cut) })
      const rest = s.slice(cut)
      const skip = rest.length - rest.trimStart().length
      start += cut + skip
      s = rest.slice(skip)
    }
    if (s.trim()) out.push({ start, text: s })
  }
  return out
}

/** Từ bắt đầu tại `index` (dùng khi trình duyệt báo sự kiện boundary không kèm độ dài). */
export function wordLengthAt(text: string, index: number): number {
  const m = /^[\p{L}\p{N}\p{M}'’-]+/u.exec(text.slice(index))
  return m ? m[0].length : 0
}

// ---- Nhận dạng giọng nói: kiểu tối thiểu (chưa có trong lib.dom của TypeScript) ----

export interface RecognitionAlternative {
  transcript: string
  confidence: number
}
export interface RecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: RecognitionAlternative
}
export interface RecognitionEvent extends Event {
  readonly resultIndex: number
  readonly results: { readonly length: number; [index: number]: RecognitionResult }
}
export interface RecognitionErrorEvent extends Event {
  readonly error: string
}
export interface Recognition extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}
type RecognitionCtor = new () => Recognition

export function getRecognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** Viết hoa đầu câu và thêm dấu chấm cuối cho một đoạn vừa nhận dạng xong. */
export function tidySegment(segment: string, opts: { capitalize: boolean; period: boolean }, lang: string): string {
  let s = segment.trim()
  if (!s) return ''
  if (opts.capitalize) s = s.charAt(0).toLocaleUpperCase(lang) + s.slice(1)
  if (opts.period && !/[.!?…。！？,;:]$/.test(s)) s += /^(zh|ja)/.test(lang) ? '。' : '.'
  return s
}
