/** Sinh văn bản giữ chỗ: Lorem ipsum (Latin giả) hoặc tiếng Việt giả. */

export type LoremLang = 'latin' | 'vi'
export type LoremUnit = 'paragraphs' | 'sentences' | 'words'

export const LOREM_START = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit'

const LATIN = `lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore
magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis
aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non
proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci
a odio nullam varius turpis et commodo pharetra eros bibendum elit nec luctus magna felis sollicitudin mauris integer
lectus nunc vehicula vitae fermentum morbi accumsan cursus quam vestibulum ante primis faucibus ultrices posuere cubilia
curae donec semper libero viverra sapien ornare sagittis maecenas ligula massa porta suscipit justo aliquam erat volutpat
praesent dapibus neque fringilla tellus mattis pellentesque habitant tristique senectus netus malesuada fames turpis
egestas`
  .split(/\s+/)
  .filter(Boolean)

/** Cụm từ tiếng Việt thông dụng — ghép ngẫu nhiên nên đọc như văn bản thật nhưng không mang nghĩa cụ thể. */
const VI = `những người|trong|một|của|và|có|không|được|cho|với|này|đã|khi|đến|từ|như|để|lại|sẽ|ra|vào|nhiều|cũng|nhưng|
thì|đang|rất|làm|theo|về|mỗi năm|mỗi ngày|thời gian|cuộc sống|công việc|thành phố|gia đình|bạn bè|học sinh|mùa xuân|
con đường|ánh sáng|buổi sáng|câu chuyện|quê hương|ngôi nhà|dòng sông|cánh đồng|bầu trời|nụ cười|giấc mơ|hy vọng|
kỷ niệm|tương lai|thói quen|nhẹ nhàng|yên bình|rộng lớn|xanh mát|ấm áp|vui vẻ|chăm chỉ|giản dị|thân thiện|tươi sáng|
mới mẻ|lặng lẽ|đi về|nhìn thấy|lắng nghe|trò chuyện|viết|đọc|suy nghĩ|thấu hiểu|yêu thương|mong chờ|bắt đầu|tiếp tục|
chia sẻ|gặp gỡ|trở thành|mang theo|giữ gìn|phát triển|xây dựng|hôm nay|ngày mai|bên cạnh|phía trước|giữa|sau khi|
trước khi|luôn luôn|đôi khi|thường xuyên|dần dần|cùng nhau|một chút|thật sự|ai cũng|mọi người`
  .split('|')
  .map((w) => w.trim())
  .filter(Boolean)

const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

function words(lang: LoremLang, n: number): string[] {
  const pool = lang === 'vi' ? VI : LATIN
  const out: string[] = []
  while (out.length < n) {
    const w = pick(pool)
    if (w !== out[out.length - 1]) out.push(w)
  }
  return out
}

function sentence(lang: LoremLang): string {
  const ws = words(lang, rand(6, 14))
  // Thêm dấu phẩy ở giữa câu dài
  if (ws.length > 8 && Math.random() < 0.6) ws[rand(3, ws.length - 4)] += ','
  return cap(ws.join(' ')) + '.'
}

const paragraph = (lang: LoremLang) => Array.from({ length: rand(4, 7) }, () => sentence(lang)).join(' ')

export interface LoremOptions {
  lang: LoremLang
  unit: LoremUnit
  count: number
  /** Bắt đầu bằng "Lorem ipsum dolor sit amet…" (chỉ áp dụng cho Latin) */
  startWithLorem: boolean
  html: boolean
}

export function generateLorem(o: LoremOptions): string {
  const n = Math.max(1, Math.min(o.count, o.unit === 'words' ? 5000 : 200))
  const lorem = o.lang === 'latin' && o.startWithLorem
  if (o.unit === 'words') {
    let ws = words(o.lang, n)
    if (lorem) ws = [...LOREM_START.replace(',', '').toLowerCase().split(' '), ...ws].slice(0, n)
    const text = cap(ws.join(' ')) + '.'
    return o.html ? `<p>${text}</p>` : text
  }
  if (o.unit === 'sentences') {
    const ss = Array.from({ length: n }, () => sentence(o.lang))
    if (lorem) ss[0] = LOREM_START + '.'
    const text = ss.join(' ')
    return o.html ? `<p>${text}</p>` : text
  }
  const ps = Array.from({ length: n }, () => paragraph(o.lang))
  if (lorem) ps[0] = `${LOREM_START}, ${ps[0].charAt(0).toLowerCase()}${ps[0].slice(1)}`
  return o.html ? ps.map((p) => `<p>${p}</p>`).join('\n') : ps.join('\n\n')
}
