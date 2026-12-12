#!/usr/bin/env node
// Kiểm tra đa ngôn ngữ: quét mọi lời gọi t('…') / tRich('…') trong src/, rồi so với src/i18n/locales/*.json.
//   node scripts/i18n-check.mjs                     kiểm tra toàn bộ, thoát mã 1 nếu thiếu / lệch tham số
//   node scripts/i18n-check.mjs --dir src/tools/pdf  chỉ quét các thư mục chỉ định (lặp lại --dir được)
//   node scripts/i18n-check.mjs --catalog a.json     so với đúng một file bản dịch thay vì locales/*.json
//   node scripts/i18n-check.mjs --keys out.json      ghi danh sách khoá tìm được ra file
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const opt = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []))
const dirs = opt('--dir').length ? opt('--dir') : ['src']
const catalogFiles = opt('--catalog').length
  ? opt('--catalog')
  : fs.readdirSync('src/i18n/locales').filter((f) => f.endsWith('.json')).map((f) => path.join('src/i18n/locales', f))
const partial = opt('--dir').length > 0

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return walk(p)
    return /\.(ts|tsx)$/.test(e.name) ? [p] : []
  })
}

const CALL = /(?<![\w$.])t(?:Rich)?\(\s*/g
/** Đọc một chuỗi JS viết thẳng bắt đầu tại `i`; trả về null nếu không phải chuỗi viết thẳng. */
function readLiteral(src, i) {
  const q = src[i]
  if (q !== "'" && q !== '"' && q !== '`') return null
  let j = i + 1
  while (j < src.length && src[j] !== q) {
    if (src[j] === '\\') j++
    else if (q === '`' && src[j] === '$' && src[j + 1] === '{') return null
    j++
  }
  if (j >= src.length) return null
  const raw = src.slice(i, j + 1)
  // nối chuỗi ('a' + b) không được tính là chuỗi viết thẳng
  if (/^\s*\+/.test(src.slice(j + 1, j + 20))) return null
  try {
    return new Function(`return ${raw}`)()
  } catch {
    return null
  }
}

const keys = new Map() // key -> first location
const problems = []
for (const file of dirs.flatMap(walk)) {
  const src = fs.readFileSync(file, 'utf8')
  for (const m of src.matchAll(CALL)) {
    if (/function\s+$/.test(src.slice(Math.max(0, m.index - 12), m.index))) continue // định nghĩa hàm t / tRich
    const at = m.index + m[0].length
    const line = src.slice(0, m.index).split('\n').length
    if (/^\s*(\*|\/\/|\/\*)/.test(src.split('\n')[line - 1])) continue // ví dụ trong chú thích
    const key = readLiteral(src, at)
    if (key === null) problems.push(`${file}:${line}: tham số đầu của t() không phải chuỗi viết thẳng: ${src.slice(m.index, m.index + 60).split('\n')[0]}`)
    else if (!keys.has(key)) keys.set(key, `${file}:${line}`)
  }
}

for (const out of opt('--keys')) fs.writeFileSync(out, JSON.stringify([...keys.keys()], null, 1))

const marks = (s) => [...s.matchAll(/\{(\w+)\}|<(\/?\w+)>/g)].map((m) => m[0]).sort().join(' ')
let failed = problems.length > 0
for (const p of problems) console.log(p)
for (const file of catalogFiles) {
  const dict = JSON.parse(fs.readFileSync(file, 'utf8'))
  const missing = [...keys.keys()].filter((k) => !(k in dict))
  const unused = partial ? [] : Object.keys(dict).filter((k) => !keys.has(k))
  const mismatched = Object.entries(dict).filter(([k, v]) => typeof v !== 'string' || marks(k) !== marks(v))
  const empty = Object.entries(dict).filter(([, v]) => typeof v === 'string' && !v.trim())
  console.log(`${file}: ${Object.keys(dict).length} mục · thiếu ${missing.length} · thừa ${unused.length} · lệch tham số ${mismatched.length} · rỗng ${empty.length}`)
  for (const k of missing.slice(0, 40)) console.log(`  thiếu: ${JSON.stringify(k)}  (${keys.get(k)})`)
  for (const k of unused.slice(0, 20)) console.log(`  thừa: ${JSON.stringify(k)}`)
  for (const [k, v] of mismatched.slice(0, 40)) console.log(`  lệch tham số: ${JSON.stringify(k)} → ${JSON.stringify(v)}`)
  if (missing.length || mismatched.length || empty.length) failed = true
}
console.log(`${keys.size} khoá trong ${dirs.join(', ')}`)
process.exit(failed ? 1 : 0)
