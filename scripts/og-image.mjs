// Ảnh xem trước 1200×630 hiện khi chia sẻ link lên Facebook, Zalo, X, Slack… (thẻ og:image). Dùng trong prerender.mjs.
//
// Vẽ bằng SVG rồi chuyển sang PNG với resvg. Không đo được bề rộng chữ thật nên xuống dòng theo bề rộng ước lượng — đủ
// cho tên công cụ và một câu mô tả. resvg ghép chữ Ả Rập / Devanagari với chữ Latin chưa đúng (vỡ chữ, mất dấu cách),
// còn font Trung/Nhật nặng hàng chục MB, nên các ngôn ngữ đó dùng ảnh tiếng Anh.
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderAsync } from '@resvg/resvg-js'

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'og-fonts')
const FONT_FILES = [
  'NotoSans-Regular.ttf',
  'NotoSans-Bold.ttf',
  'DejaVuSans.ttf', // mũi tên ↔ → mà Noto Sans không có
  'DejaVuSans-Bold.ttf',
].map((f) => path.join(FONT_DIR, f))

/** Ngôn ngữ có font để vẽ; ngôn ngữ khác dùng ảnh của OG_FALLBACK. */
export const OG_LANGS = new Set(['vi', 'en', 'es', 'fr', 'pt', 'ru'])
export const OG_FALLBACK = 'en'

const W = 1200
const H = 630
const PAD = 80
const C = { bg: '#f6f3ec', primary: '#1b5fa8', text: '#1b222c', muted: '#454f5e', success: '#256b2a', accent: '#fbbf24' }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/**
 * Font cho một dòng chữ. Noto Sans không có mũi tên (↔ →); resvg không tự tìm font dự phòng và ghép <tspan> thì mất
 * chữ đậm, nên dòng nào có mũi tên thì vẽ cả dòng bằng DejaVu Sans (cũng đủ tiếng Việt, Kirin).
 */
const font = (s) => (/[\u2190-\u21ff]/.test(s) ? "'DejaVu Sans'" : "'Noto Sans'")

/** Bề rộng ước lượng của chuỗi, tính theo em (DejaVu rộng hơn Noto Sans chừng 15%). */
const em = (s, bold) =>
  [...s].reduce((n, c) => n + (c === ' ' ? 0.27 : /[A-ZÀ-Ỹ]/.test(c) ? 0.68 : 0.56) + (bold ? 0.03 : 0), 0) * (font(s).includes('DejaVu') ? 1.15 : 1)

/** Chia chữ thành tối đa `max` dòng, mỗi dòng rộng tối đa `width` px; dòng cuối thừa thì thêm "…". */
function wrap(text, size, width, max, bold) {
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && em(next, bold) * size > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  if (lines.length > max) {
    lines.length = max
    lines[max - 1] = lines[max - 1].replace(/[\s,.;:–-]*\S*$/, '') + '…'
  }
  return lines
}

/**
 * @param {object} o
 * @param {string} o.title      tên công cụ / nhóm
 * @param {string} o.subtitle   mô tả ngắn
 * @param {string} [o.kicker]   dòng nhỏ phía trên tiêu đề (tên nhóm)
 * @param {string[]} o.badges   các điểm mạnh ở chân ảnh
 * @param {string} [o.icon]     phần bên trong <svg viewBox="0 0 24 24"> của biểu tượng
 * @returns {string} SVG
 */
export function ogSvg({ title, subtitle, kicker, badges, icon }) {
  const ICON = 150
  const textX = icon ? PAD + ICON + 48 : PAD
  const textW = W - textX - PAD

  let titleSize = 72
  let titleLines = wrap(title, titleSize, textW, 2, true)
  if (titleLines.length > 1 || em(titleLines[0], true) * titleSize > textW) {
    titleSize = 60
    titleLines = wrap(title, titleSize, textW, 2, true)
  }
  const subSize = 32
  const subLines = wrap(subtitle, subSize, W - 2 * PAD, 3 - (titleLines.length - 1), false)

  // Khối giữa: [nhóm] + tiêu đề, căn giữa theo chiều dọc với ô biểu tượng
  const kickerH = kicker ? 44 : 0
  const titleH = titleLines.length * titleSize * 1.18
  const blockTop = 150
  const blockH = Math.max(icon ? ICON : 0, kickerH + titleH)
  const textTop = blockTop + (blockH - kickerH - titleH) / 2
  const subTop = blockTop + blockH + 44
  const text = (x, y, size, color, s, bold) =>
    `<text x="${x}" y="${y}" font-family="${font(s)}"${bold ? ' font-weight="700"' : ''} font-size="${size}" fill="${color}">${esc(s)}</text>`

  const parts = [
    `<rect width="${W}" height="${H}" fill="${C.bg}"/>`,
    `<rect y="${H - 12}" width="${W}" height="12" fill="${C.primary}"/>`,
    // Logo (giống favicon.svg) + tên web
    `<g transform="translate(${PAD} 56) scale(1.5)"><rect width="32" height="32" rx="8" fill="${C.primary}"/><path d="M9 9h6v6H9zM17 9h6v6h-6zM9 17h6v6H9z" fill="#fff"/><circle cx="20" cy="20" r="3" fill="${C.accent}"/></g>`,
    text(PAD + 64, 92, 30, C.text, 'Internet Stuff', true),
  ]
  if (icon) {
    const iy = blockTop + (blockH - ICON) / 2
    parts.push(
      `<rect x="${PAD}" y="${iy}" width="${ICON}" height="${ICON}" rx="36" fill="${C.primary}"/>`,
      `<g transform="translate(${PAD + 27} ${iy + 27}) scale(4)" fill="#fff">${icon}</g>`,
    )
  }
  if (kicker) parts.push(text(textX, textTop + 30, 28, C.primary, kicker, true))
  titleLines.forEach((l, i) => parts.push(text(textX, textTop + kickerH + titleSize * (0.95 + i * 1.18), titleSize, C.text, l, true)))
  subLines.forEach((l, i) => parts.push(text(PAD, subTop + subSize * (0.95 + i * 1.4), subSize, C.muted, l)))
  // Chân ảnh: các điểm mạnh, mỗi cái một dấu ✓
  let bx = PAD
  for (const b of badges) {
    const w = 44 + em(b, true) * 24
    if (bx + w > W - PAD) break
    parts.push(
      `<circle cx="${bx + 12}" cy="${H - 76}" r="12" fill="${C.success}"/>`,
      `<path d="M${bx + 6} ${H - 76}l4 5l9 -10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
      text(bx + 32, H - 67, 24, C.success, b, true),
    )
    bx += w + 28
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`
}

const OPTS = { font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Noto Sans' }, fitTo: { mode: 'original' } }

/** SVG → PNG. */
export const ogPng = async (svg) => (await renderAsync(svg, OPTS)).asPng()

/** Chạy `fn` cho từng phần tử, tối đa `n` việc cùng lúc. */
export async function pool(items, fn, n = os.availableParallelism?.() ?? 4) {
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++])
  }))
}
