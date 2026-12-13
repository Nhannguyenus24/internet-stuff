// Đổi bảng mã tiếng Việt: TCVN3 (ABC), VNI-Windows, VIQR ↔ Unicode; Unicode dựng sẵn ↔ tổ hợp.
// Logic thuần — không phụ thuộc DOM/React/i18n.

export type Charset = 'tcvn3' | 'vni' | 'viqr'

// Thứ tự thanh trong mọi bảng: không dấu, huyền, hỏi, ngã, sắc, nặng
const TONE_MARKS = ['', '̀', '̉', '̃', '́', '̣']
const VOWELS = ['a', 'ă', 'â', 'e', 'ê', 'i', 'o', 'ô', 'ơ', 'u', 'ư', 'y']

/** Chữ Unicode dựng sẵn của nguyên âm v với thanh thứ i. */
const withTone = (v: string, i: number) => (v + TONE_MARKS[i]).normalize('NFC')

// TCVN 5712:1993 (VN3) — bảng chữ thường. Chữ HOA có dấu thanh dùng chung mã với chữ thường (font .VnTimeH).
const TCVN3: Record<string, string[]> = {
  a: ['a', 'µ', '¶', '·', '¸', '¹'],
  ă: ['¨', '»', '¼', '½', '¾', 'Æ'],
  â: ['©', 'Ç', 'È', 'É', 'Ê', 'Ë'],
  e: ['e', 'Ì', 'Î', 'Ï', 'Ð', 'Ñ'],
  ê: ['ª', 'Ò', 'Ó', 'Ô', 'Õ', 'Ö'],
  i: ['i', '×', 'Ø', 'Ü', 'Ý', 'Þ'],
  o: ['o', 'ß', 'á', 'â', 'ã', 'ä'],
  ô: ['«', 'å', 'æ', 'ç', 'è', 'é'],
  ơ: ['¬', 'ê', 'ë', 'ì', 'í', 'î'],
  u: ['u', 'ï', 'ñ', 'ò', 'ó', 'ô'],
  ư: ['­', 'õ', 'ö', '÷', 'ø', 'ù'],
  y: ['y', 'ú', 'û', 'ü', 'ý', 'þ'],
}
const TCVN3_UPPER: Record<string, string> = { Ă: '¡', Â: '¢', Ê: '£', Ô: '¤', Ơ: '¥', Ư: '¦', Đ: '§', đ: '®' }

// VNI-Windows — chữ gốc + ký tự dấu đứng sau (chữ HOA dùng ký tự dấu viết hoa).
const VNI_LOWER: Record<string, string[]> = {
  a: ['a', 'aø', 'aû', 'aõ', 'aù', 'aï'],
  ă: ['aê', 'aè', 'aú', 'aü', 'aé', 'aë'],
  â: ['aâ', 'aà', 'aå', 'aã', 'aá', 'aä'],
  e: ['e', 'eø', 'eû', 'eõ', 'eù', 'eï'],
  ê: ['eâ', 'eà', 'eå', 'eã', 'eá', 'eä'],
  i: ['i', 'ì', 'æ', 'ó', 'í', 'ò'],
  o: ['o', 'oø', 'oû', 'oõ', 'où', 'oï'],
  ô: ['oâ', 'oà', 'oå', 'oã', 'oá', 'oä'],
  ơ: ['ô', 'ôø', 'ôû', 'ôõ', 'ôù', 'ôï'],
  u: ['u', 'uø', 'uû', 'uõ', 'uù', 'uï'],
  ư: ['ö', 'öø', 'öû', 'öõ', 'öù', 'öï'],
  y: ['y', 'yø', 'yû', 'yõ', 'yù', 'î'],
}

// VIQR (RFC 1456)
const VIQR_BASE: Record<string, string> = { a: 'a', ă: 'a(', â: 'a^', e: 'e', ê: 'e^', i: 'i', o: 'o', ô: 'o^', ơ: 'o+', u: 'u', ư: 'u+', y: 'y' }
const VIQR_TONE = ['', '`', '?', '~', "'", '.']

interface Tables {
  /** Unicode → mã cũ */
  enc: Map<string, string>
  /** mã cũ → Unicode */
  dec: Map<string, string>
}

function build(): Record<'tcvn3' | 'vni', Tables> {
  const tcvn: Tables = { enc: new Map(), dec: new Map() }
  const vni: Tables = { enc: new Map(), dec: new Map() }
  for (const v of VOWELS) {
    for (let i = 0; i < 6; i++) {
      const lo = withTone(v, i)
      const up = lo.toUpperCase()
      // TCVN3
      const tc = TCVN3[v][i]
      if (tc !== lo) {
        tcvn.enc.set(lo, tc)
        tcvn.dec.set(tc, lo)
      }
      if (up !== lo && i > 0) tcvn.enc.set(up, tc)
      // VNI
      const vl = VNI_LOWER[v][i]
      const vu = vl.toUpperCase()
      if (vl !== lo) {
        vni.enc.set(lo, vl)
        vni.dec.set(vl, lo)
      }
      if (vu !== up) {
        vni.enc.set(up, vu)
        vni.dec.set(vu, up)
        // Kiểu gõ lẫn hoa/thường: chữ gốc quyết định hoa hay thường
        if (vu.length === 2) {
          vni.dec.set(vu[0] + vl[1], up)
          if (!vni.dec.has(vl[0] + vu[1])) vni.dec.set(vl[0] + vu[1], lo)
        }
      }
    }
  }
  for (const [u, c] of Object.entries(TCVN3_UPPER)) {
    tcvn.enc.set(u, c)
    tcvn.dec.set(c, u)
  }
  vni.enc.set('đ', 'ñ')
  vni.enc.set('Đ', 'Ñ')
  vni.dec.set('ñ', 'đ')
  vni.dec.set('Ñ', 'Đ')
  return { tcvn3: tcvn, vni }
}

const TABLES = build()

function encodeWith(text: string, t: Tables): string {
  let out = ''
  for (const ch of text.normalize('NFC')) out += t.enc.get(ch) ?? ch
  return out
}

function decodeWith(text: string, t: Tables): string {
  let out = ''
  for (let i = 0; i < text.length; ) {
    const two = text.slice(i, i + 2)
    const hit2 = two.length === 2 ? t.dec.get(two) : undefined
    if (hit2) {
      out += hit2
      i += 2
      continue
    }
    const ch = text[i]
    out += t.dec.get(ch) ?? ch
    i++
  }
  return out
}

// ───────────────────────── VIQR ─────────────────────────

const VIQR_ENC = new Map<string, string>()
for (const v of VOWELS) {
  for (let i = 0; i < 6; i++) {
    const lo = withTone(v, i)
    const code = VIQR_BASE[v] + VIQR_TONE[i]
    if (code !== lo) {
      VIQR_ENC.set(lo, code)
      VIQR_ENC.set(lo.toUpperCase(), code[0].toUpperCase() + code.slice(1))
    }
  }
}
VIQR_ENC.set('đ', 'dd')
VIQR_ENC.set('Đ', 'DD')

const isVowel = (c: string) => /^[aeiouyăâêôơư]$/i.test(c)

function toViqr(text: string): string {
  const s = text.normalize('NFC')
  let out = ''
  const chars = [...s]
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const code = VIQR_ENC.get(ch)
    out += code ?? ch
    // Dấu câu đứng ngay sau nguyên âm sẽ bị đọc thành dấu thanh → thêm "\" phía trước
    const next = chars[i + 1]
    if (next && /[aeiouyAEIOUY]/.test(ch.normalize('NFD')[0]) && /^[(^+'`?~.\\]$/.test(next)) out += '\\'
  }
  return out
}

const VIQR_MOD: Record<string, Record<string, string>> = {
  a: { '(': 'ă', '^': 'â' },
  e: { '^': 'ê' },
  o: { '^': 'ô', '+': 'ơ', '*': 'ơ' },
  u: { '+': 'ư', '*': 'ư' },
}
const VIQR_TONE_INDEX: Record<string, number> = { '`': 1, '?': 2, '~': 3, "'": 4, '.': 5 }

function fromViqr(text: string): string {
  let out = ''
  const n = text.length
  for (let i = 0; i < n; i++) {
    const ch = text[i]
    // đ / Đ: "dd" ở đầu từ
    if ((ch === 'd' || ch === 'D') && (text[i + 1] === 'd' || text[i + 1] === 'D') && !/\p{L}/u.test(text[i - 1] ?? '')) {
      out += ch === 'D' ? 'Đ' : 'đ'
      i++
      continue
    }
    if (!isVowel(ch)) {
      out += ch
      continue
    }
    const lower = ch.toLowerCase()
    let base = lower
    let j = i + 1
    const mod = VIQR_MOD[lower]?.[text[j]]
    if (mod) {
      base = mod
      j++
    }
    let tone = 0
    const tc = text[j]
    if (tc && tc in VIQR_TONE_INDEX) {
      const after = text[j + 1] ?? ''
      // "." và "?" cuối câu: chỉ coi là dấu thanh khi chữ tiếp theo vẫn thuộc câu (chữ cái, hoặc khoảng trắng rồi chữ thường)
      const ambiguous = tc === '.' || tc === '?'
      const rest = text.slice(j + 1, j + 4)
      if (!ambiguous || after === '\\' || /^\p{L}/u.test(after) || /^[ \t]+\p{Ll}/u.test(rest) || /^[,;:]/.test(after)) {
        tone = VIQR_TONE_INDEX[tc]
        j++
      }
    }
    let res = withTone(base, tone)
    if (ch !== lower) res = res.toUpperCase()
    out += res
    // "\" ngay sau → giữ nguyên ký tự kế tiếp
    if (text[j] === '\\' && /[(^+*'`?~.\\]/.test(text[j + 1] ?? '')) {
      out += text[j + 1]
      j += 2
    }
    i = j - 1
  }
  return out
}

// ───────────────────────── API ─────────────────────────

export function toUnicode(text: string, from: Charset): string {
  if (from === 'viqr') return fromViqr(text)
  return decodeWith(text, TABLES[from])
}

export function fromUnicode(text: string, to: Charset): string {
  if (to === 'viqr') return toViqr(text)
  return encodeWith(text, TABLES[to])
}

const VI_CHARS = new Set<string>()
for (const v of VOWELS) for (let i = 0; i < 6; i++) {
  VI_CHARS.add(withTone(v, i))
  VI_CHARS.add(withTone(v, i).toUpperCase())
}
VI_CHARS.add('đ')
VI_CHARS.add('Đ')

/** Độ "giống tiếng Việt Unicode" của một đoạn văn: cộng điểm chữ có dấu, trừ điểm ký tự lạ và từ lẫn HOA/thường. */
export function vietnameseScore(text: string): number {
  let score = 0
  for (const ch of text) {
    if (/[a-zA-Z]/.test(ch)) continue
    if (VI_CHARS.has(ch)) score += 1
    else if (/[ -ɏ]/.test(ch)) score -= 3
  }
  // "ViƯt" — chữ HOA chen giữa chữ thường là dấu hiệu giải mã sai
  score -= 2 * (text.match(/\p{Ll}\p{Lu}/gu)?.length ?? 0)
  return score
}

/** Đoán bảng mã của đoạn văn bị lỗi font; null nếu có vẻ đã là Unicode (hoặc không đoán được). */
export function detectCharset(text: string): Charset | null {
  const sample = text.slice(0, 20000)
  const base = vietnameseScore(sample)
  let best: Charset | null = null
  let bestScore = base
  for (const cs of ['vni', 'tcvn3', 'viqr'] as const) {
    const converted = toUnicode(sample, cs)
    if (converted === sample) continue
    const s = vietnameseScore(converted)
    if (s > bestScore) {
      best = cs
      bestScore = s
    }
  }
  return best
}

// ───────────────────────── Unicode dựng sẵn / tổ hợp ─────────────────────────

export type UnicodeForm = 'nfc' | 'nfd' | 'tohop'

const TONE_RE = /[̣̀́̃̉]/g

/**
 * 'nfc': dựng sẵn (mỗi chữ một mã). 'nfd': tách hết dấu (ê = e + ◌̂ ; ế = e + ◌̂ + ◌́).
 * 'tohop': kiểu "Unicode tổ hợp" của Unikey/Windows-1258 — giữ ă â ê ô ơ ư, chỉ tách dấu thanh.
 */
export function toUnicodeForm(text: string, form: UnicodeForm): string {
  if (form === 'nfc') return text.normalize('NFC')
  if (form === 'nfd') return text.normalize('NFD')
  let out = ''
  for (const ch of text.normalize('NFC')) {
    const d = ch.normalize('NFD')
    const tones = d.match(TONE_RE)
    if (!tones) {
      out += ch
      continue
    }
    out += d.replace(TONE_RE, '').normalize('NFC') + tones.join('')
  }
  return out
}
