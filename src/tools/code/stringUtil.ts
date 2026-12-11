export interface StringParams {
  /** repeat: số lần; pad: độ dài đích; number: số bắt đầu */
  count: number
  /** repeat: chuỗi ngăn cách; pad: ký tự đệm; count: chuỗi cần đếm */
  text: string
  caseSensitive: boolean
  unique: boolean
}

export interface StringOp {
  id: string
  label: string
  group: 'Đảo & lặp' | 'Dọn khoảng trắng' | 'Biến đổi' | 'Trích xuất & đếm'
  hint: string
  /** Trường tham số cần hiện */
  needs?: { count?: string; text?: string; caseSensitive?: boolean; unique?: boolean }
  run: (input: string, p: StringParams) => string
}

export const MAX_OUTPUT = 2_000_000

const graphemes = (s: string): string[] => {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(s), (x) => x.segment)
  }
  return Array.from(s)
}

const mapLines = (s: string, fn: (line: string, i: number) => string) => s.split('\n').map(fn).join('\n')

const dedupe = (list: string[], on: boolean) => (on ? [...new Set(list)] : list)

/** Bỏ dấu tiếng Việt và mọi dấu phụ khác. */
const stripMarks = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')

export function slugify(s: string, sep = '-'): string {
  return stripMarks(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, sep)
    .replace(new RegExp(`^\\${sep}+|\\${sep}+$`, 'g'), '')
}

export function countOccurrences(haystack: string, needle: string, caseSensitive: boolean): number {
  if (!needle) return 0
  const h = caseSensitive ? haystack : haystack.toLocaleLowerCase('vi')
  const n = caseSensitive ? needle : needle.toLocaleLowerCase('vi')
  let count = 0
  for (let i = h.indexOf(n); i >= 0; i = h.indexOf(n, i + n.length)) count++
  return count
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g
const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/g
const NUMBER = /-?\d+(?:[.,]\d+)*/g

const extract = (s: string, re: RegExp, unique: boolean, clean: (m: string) => string = (m) => m) =>
  dedupe((s.match(re) ?? []).map(clean), unique).join('\n')

export const STRING_OPS: StringOp[] = [
  {
    id: 'reverse',
    label: 'Đảo ngược chuỗi',
    group: 'Đảo & lặp',
    hint: 'Đảo thứ tự ký tự; chữ có dấu và emoji không bị vỡ.',
    run: (s) => graphemes(s).reverse().join(''),
  },
  {
    id: 'reverse-words',
    label: 'Đảo thứ tự từ',
    group: 'Đảo & lặp',
    hint: 'Đảo thứ tự các từ trong từng dòng.',
    run: (s) => mapLines(s, (l) => l.split(/(\s+)/).reverse().join('')),
  },
  {
    id: 'reverse-lines',
    label: 'Đảo thứ tự dòng',
    group: 'Đảo & lặp',
    hint: 'Dòng cuối lên đầu.',
    run: (s) => s.split('\n').reverse().join('\n'),
  },
  {
    id: 'repeat',
    label: 'Lặp lại chuỗi',
    group: 'Đảo & lặp',
    hint: 'Lặp văn bản N lần, có thể chèn chuỗi ngăn cách (\\n = xuống dòng).',
    needs: { count: 'Số lần', text: 'Ngăn cách' },
    run: (s, p) => {
      const n = Math.max(0, Math.floor(p.count))
      const sep = p.text.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
      if ((s.length + sep.length) * n > MAX_OUTPUT) throw new Error('Kết quả quá dài (hơn 2 triệu ký tự) — hãy giảm số lần lặp.')
      return Array.from({ length: n }, () => s).join(sep)
    },
  },
  {
    id: 'trim',
    label: 'Cắt khoảng trắng đầu/cuối dòng',
    group: 'Dọn khoảng trắng',
    hint: 'Bỏ khoảng trắng thừa ở đầu và cuối mỗi dòng.',
    run: (s) => mapLines(s, (l) => l.trim()),
  },
  {
    id: 'collapse-spaces',
    label: 'Gộp khoảng trắng thừa',
    group: 'Dọn khoảng trắng',
    hint: 'Nhiều dấu cách / tab liên tiếp thành một dấu cách, đồng thời cắt đầu cuối dòng.',
    run: (s) => mapLines(s, (l) => l.replace(/[ \t ]+/g, ' ').trim()),
  },
  {
    id: 'remove-line-breaks',
    label: 'Bỏ xuống dòng',
    group: 'Dọn khoảng trắng',
    hint: 'Nối mọi dòng thành một dòng, cách nhau một dấu cách.',
    run: (s) =>
      s
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .join(' '),
  },
  {
    id: 'remove-empty-lines',
    label: 'Bỏ dòng trống',
    group: 'Dọn khoảng trắng',
    hint: 'Xoá các dòng rỗng hoặc chỉ có khoảng trắng.',
    run: (s) =>
      s
        .split('\n')
        .filter((l) => l.trim() !== '')
        .join('\n'),
  },
  {
    id: 'remove-all-spaces',
    label: 'Bỏ toàn bộ khoảng trắng',
    group: 'Dọn khoảng trắng',
    hint: 'Xoá mọi dấu cách, tab và xuống dòng.',
    run: (s) => s.replace(/\s+/g, ''),
  },
  {
    id: 'pad-start',
    label: 'Đệm bên trái',
    group: 'Biến đổi',
    hint: 'Thêm ký tự đệm vào đầu mỗi dòng cho đủ độ dài (vd 7 → 007).',
    needs: { count: 'Độ dài', text: 'Ký tự đệm' },
    run: (s, p) => mapLines(s, (l) => l.padStart(Math.min(1000, Math.floor(p.count)), p.text || ' ')),
  },
  {
    id: 'pad-end',
    label: 'Đệm bên phải',
    group: 'Biến đổi',
    hint: 'Thêm ký tự đệm vào cuối mỗi dòng cho đủ độ dài.',
    needs: { count: 'Độ dài', text: 'Ký tự đệm' },
    run: (s, p) => mapLines(s, (l) => l.padEnd(Math.min(1000, Math.floor(p.count)), p.text || ' ')),
  },
  {
    id: 'slugify',
    label: 'Tạo slug (URL thân thiện)',
    group: 'Biến đổi',
    hint: 'Bỏ dấu tiếng Việt, viết thường, nối bằng gạch ngang — mỗi dòng một slug.',
    run: (s) => mapLines(s, (l) => slugify(l)),
  },
  {
    id: 'number-lines',
    label: 'Đánh số dòng',
    group: 'Biến đổi',
    hint: 'Thêm số thứ tự vào đầu mỗi dòng.',
    needs: { count: 'Bắt đầu từ', text: 'Ngăn cách' },
    run: (s, p) => {
      const lines = s.split('\n')
      const start = Math.floor(p.count)
      const width = String(start + lines.length - 1).length
      return lines.map((l, i) => `${String(start + i).padStart(width, ' ')}${p.text || '. '}${l}`).join('\n')
    },
  },
  {
    id: 'count',
    label: 'Đếm số lần xuất hiện',
    group: 'Trích xuất & đếm',
    hint: 'Đếm một chuỗi con xuất hiện bao nhiêu lần (không tính chồng lấn).',
    needs: { text: 'Chuỗi cần đếm', caseSensitive: true },
    run: (s, p) => {
      if (!p.text) return 'Nhập chuỗi cần đếm ở ô phía trên.'
      const total = countOccurrences(s, p.text, p.caseSensitive)
      const perLine = s
        .split('\n')
        .map((l, i) => [i + 1, countOccurrences(l, p.text, p.caseSensitive)] as const)
        .filter(([, c]) => c > 0)
      return [`"${p.text}" xuất hiện ${total} lần.`, ...perLine.slice(0, 200).map(([n, c]) => `  dòng ${n}: ${c}`)].join('\n')
    },
  },
  {
    id: 'extract-emails',
    label: 'Trích địa chỉ email',
    group: 'Trích xuất & đếm',
    hint: 'Lấy mọi địa chỉ email trong văn bản, mỗi địa chỉ một dòng.',
    needs: { unique: true },
    run: (s, p) => extract(s, EMAIL, p.unique),
  },
  {
    id: 'extract-urls',
    label: 'Trích đường dẫn (URL)',
    group: 'Trích xuất & đếm',
    hint: 'Lấy mọi liên kết http/https, bỏ dấu câu dính ở cuối.',
    needs: { unique: true },
    run: (s, p) => extract(s, URL_RE, p.unique, (m) => m.replace(/[.,;:!?)\]}]+$/, '')),
  },
  {
    id: 'extract-numbers',
    label: 'Trích các con số',
    group: 'Trích xuất & đếm',
    hint: 'Lấy mọi con số (kể cả số âm, số thập phân), mỗi số một dòng.',
    needs: { unique: true },
    run: (s, p) => extract(s, NUMBER, p.unique),
  },
]
