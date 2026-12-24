#!/usr/bin/env node
// Chạy sau `vite build`: sinh một file HTML cho MỖI công cụ × MỖI ngôn ngữ để công cụ tìm kiếm lập chỉ mục được.
//
//   dist/<lang>/index.html            trang chủ của ngôn ngữ đó            → /<lang>/
//   dist/<lang>/<nhóm>/<công-cụ>.html một công cụ                          → /<lang>/<nhóm>/<công-cụ>
//   dist/<lang>/tools/<nhóm>.html     trang riêng của một nhóm              → /<lang>/tools/<nhóm>
//   dist/404.html                     địa chỉ không tồn tại (trả mã 404)
//   dist/og/<lang>/….png              ảnh xem trước khi chia sẻ link (og:image), xem og-image.mjs
//   dist/sitemap.xml (mục lục) + dist/sitemap-<lang>.xml, dist/robots.txt
//
// Mỗi file là bản sao dist/index.html với <title>, mô tả, canonical, hreflang, Open Graph, JSON-LD riêng và một
// khối nội dung tĩnh (tiêu đề, mô tả, liên kết tới mọi công cụ) trong #root — React thay khối đó khi app chạy.
// <lastmod> trong sitemap là ngày commit gần nhất của file trang công cụ (cần lịch sử git đầy đủ, xem deploy.yml).
//
// Biến môi trường:
//   SITE_URL                   địa chỉ gốc của web, vd https://internet-stuff.pages.dev (dùng cho canonical + sitemap)
//   GOOGLE_SITE_VERIFICATION   mã xác minh Google Search Console (tuỳ chọn)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, loadEnv } from 'vite'
import { OG_FALLBACK, OG_LANGS, ogPng, ogSvg, pool } from './og-image.mjs'

const DIST = path.resolve(process.argv[2] ?? 'dist')
// Biến thật của môi trường (Cloudflare) thắng file .env / .env.local
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env }
const SITE_URL = (env.SITE_URL || 'https://internet-stuff.pages.dev').replace(/\/+$/, '')
const VERIFY = env.GOOGLE_SITE_VERIFICATION
const DEFAULT_LANG = 'en'

// Lấy danh sách công cụ + ngôn ngữ từ chính mã nguồn của app (không phải chép tay ở đây)
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
let tools, CATEGORIES, categoryPath, LANGUAGES, seo
try {
  ;({ tools } = await vite.ssrLoadModule('/src/tools/registry.tsx'))
  ;({ CATEGORIES, categoryPath } = await vite.ssrLoadModule('/src/tools/types.ts'))
  ;({ LANGUAGES } = await vite.ssrLoadModule('/src/i18n/index.ts'))
  seo = await vite.ssrLoadModule('/src/lib/seo.ts')
} finally {
  await vite.close()
}
/** Phần bên trong <svg> của biểu tượng MUI (viewBox 0 0 24 24), để vẽ lên ảnh xem trước. */
const iconBody = (el) => renderToStaticMarkup(el).match(/<svg[^>]*>([\s\S]*?)<\/svg>/)?.[1] ?? ''
// Khi nạp ngoài trình duyệt chưa có bản dịch nào, nên name/description ở đây chính là khoá tiếng Việt
const pages = tools.map((x) => ({ path: x.path, name: x.name, description: x.description, category: x.category, online: !!x.online, icon: iconBody(x.icon) }))
const groups = CATEGORIES.map((c) => ({ c, path: categoryPath(c), items: pages.filter((x) => x.category === c) })).filter((g) => g.items.length)

// Ngày sửa gần nhất của từng trang công cụ: trong khai báo công cụ ở src/tools tìm file trang — `import('./….tsx')`
// viết thẳng, hoặc `component: tên` với `const tên = lazy(() => import('./….tsx'))` — rồi lấy ngày commit cuối của
// file đó; không tìm ra thì lấy ngày sửa mới nhất trong thư mục của khai báo. Không có git / chưa commit → hôm nay.
const today = new Date().toISOString().slice(0, 10)
const fileDate = new Map()
try {
  const log = execFileSync('git', ['log', '--format=@%cs', '--name-only', '--', 'src/tools'], { encoding: 'utf8', maxBuffer: 64 << 20 })
  let date
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) date = line.slice(1)
    else if (line && !fileDate.has(line)) fileDate.set(line, date)
  }
} catch {
  console.warn('prerender: không đọc được git log — lastmod = hôm nay')
}
const toolDate = new Map()
for (const file of fs.readdirSync('src/tools', { recursive: true }).map((f) => path.join('src/tools', f)).filter((f) => f.endsWith('.tsx'))) {
  const src = fs.readFileSync(file, 'utf8')
  const decls = [...src.matchAll(/path: '(\/[^']+)'/g)]
  decls.forEach((m, i) => {
    const decl = src.slice(m.index, decls[i + 1]?.index ?? src.length)
    const name = decl.match(/component: (\w+)/)?.[1]
    const spec = decl.match(/import\('([^']+)'\)/)?.[1] ?? (name && src.match(new RegExp(`const ${name}\\b[^\\n]*import\\('([^']+)'\\)`))?.[1])
    const target = spec && path.join(path.dirname(file), spec).split(path.sep).join('/')
    const dir = path.dirname(file).split(path.sep).join('/') + '/'
    const dirDate = [...fileDate].filter(([f]) => f.startsWith(dir)).reduce((a, [, d]) => (d > a ? d : a), '')
    toolDate.set(m[1], (target ? fileDate.get(target) : dirDate) || today)
  })
}
const lastmod = (items) => items.map((x) => toolDate.get(x.path) ?? today).reduce((a, b) => (a > b ? a : b))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const shell = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
const url = (lang, p) => `${SITE_URL}/${lang}${p === '/' ? '/' : p}`

const HOME_H1 = 'Bộ công cụ làm mọi thứ'
const ogLang = (code) => (OG_LANGS.has(code) ? code : OG_FALLBACK)
/** Đường dẫn ảnh xem trước của một trang (`p` không có tiền tố ngôn ngữ). */
const ogPath = (code, p) => `/og/${ogLang(code)}${p === '/' ? '/index' : p}.png`
/** Ảnh cần vẽ: một ảnh cho mỗi trang × mỗi ngôn ngữ có font. */
const ogJobs = new Map()

const translator = (dict) => (key, params) =>
  (dict[key] ?? (key.includes('@@') ? key.slice(0, key.indexOf('@@')) : key)).replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? String(params[k]) : m))

/** `page` là null (trang chủ), một công cụ, hoặc một nhóm ({ c, path, items }). */
function render(lang, dict, page) {
  const tr = translator(dict)
  const isHome = page === null
  const group = page?.items ? page : null
  const tool = !isHome && !group ? page : null
  const p = isHome ? '/' : page.path
  const groupNames = group ? group.items.map((x) => tr(x.name)) : []
  const title = tool
    ? seo.toolTitle(tr(tool.name), tr)
    : group
      ? seo.categoryTitle(tr(group.c), group.items.length, tr)
      : seo.homeTitle(tr)
  const description = tool
    ? seo.toolDescription(tr(tool.description), tool.online, tr)
    : group
      ? seo.categoryDescription(groupNames, tr)
      : seo.homeDescription(pages.length, tr)
  const canonical = url(lang.code, p)
  const image = SITE_URL + ogPath(lang.code, p)
  if (OG_LANGS.has(lang.code)) {
    ogJobs.set(ogPath(lang.code, p), {
      title: tool ? tr(tool.name) : group ? tr(group.c) : tr(HOME_H1),
      subtitle: tool ? tr(tool.description) : description,
      kicker: tool ? tr(tool.category) : undefined,
      // Công cụ online: bỏ nhãn cuối ("File không rời khỏi máy")
      badges: tool?.online ? seo.sellingPoints(tr).slice(0, -1) : seo.sellingPoints(tr),
      icon: tool ? tool.icon : group ? group.items[0].icon : undefined,
    })
  }
  // Tất cả công cụ › Nhóm › Công cụ (mục cuối là trang hiện tại, không có liên kết)
  const groupOf = tool && groups.find((g) => g.c === tool.category)
  const crumbs = tool
    ? [
        { name: tr('Tất cả công cụ'), href: `/${lang.code}/` },
        { name: tr(tool.category), href: `/${lang.code}${groupOf.path}` },
        { name: tr(tool.name) },
      ]
    : group
      ? [{ name: tr('Tất cả công cụ'), href: `/${lang.code}/` }, { name: tr(group.c) }]
      : []

  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    ...LANGUAGES.map((l) => `<link rel="alternate" hreflang="${l.code}" href="${url(l.code, p)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${url(DEFAULT_LANG, p)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Internet Stuff" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:locale" content="${lang.code}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image" content="${image}" />`,
    VERIFY ? `<meta name="google-site-verification" content="${esc(VERIFY)}" />` : '',
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': tool ? 'WebApplication' : group ? 'CollectionPage' : 'WebSite',
      name: tool ? tr(tool.name) : group ? tr(group.c) : 'Internet Stuff',
      description,
      url: canonical,
      inLanguage: lang.code,
      image,
      ...(group
        ? {
            isPartOf: { '@type': 'WebSite', name: 'Internet Stuff', url: url(lang.code, '/') },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: group.items.length,
              itemListElement: group.items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: tr(x.name), url: url(lang.code, x.path) })),
            },
          }
        : {}),
      ...(!tool
        ? {}
        : {
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            isPartOf: { '@type': 'WebSite', name: 'Internet Stuff', url: url(lang.code, '/') },
          }),
    }).replace(/</g, '\\u003c')}</script>`,
    isHome
      ? ''
      : `<script type="application/ld+json">${JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, ...(c.href ? { item: SITE_URL + c.href } : {}) })),
        }).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean)

  // Nội dung tĩnh: thứ trình thu thập đọc được ngay cả khi chưa chạy JavaScript
  const link = (x) => `<li><a href="/${lang.code}${x.path}">${esc(tr(x.name))}</a> — ${esc(tr(x.description))}</li>`
  const groupLink = (g) => `<a href="/${lang.code}${g.path}">${esc(tr(g.c))}</a>`
  const nav =
    `<nav aria-label="${esc(tr('Vị trí trang'))}"><ol style="list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.5rem">` +
    crumbs.map((c, i) => `<li>${i ? '› ' : ''}${c.href ? `<a href="${c.href}">${esc(c.name)}</a>` : `<span aria-current="page">${esc(c.name)}</span>`}</li>`).join('') +
    `</ol></nav>`
  const otherGroups = `<h2>${esc(tr('Tất cả công cụ'))}</h2><ul>${groups.map((g) => `<li>${groupLink(g)}</li>`).join('')}</ul>`
  const body = isHome
    ? `<h1>${esc(tr(HOME_H1))}</h1><p>${esc(description)}</p><ul>${seo.sellingPoints(tr).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` +
      groups.map((g) => `<h2>${groupLink(g)}</h2><ul>${g.items.map(link).join('')}</ul>`).join('')
    : group
      ? nav + `<h1>${esc(seo.categoryHeading(tr(group.c), group.items.length, tr))}</h1><p>${esc(description)}</p>${group.items.some((x) => x.online) ? '' : `<p>${esc(seo.toolPrivacy(false, tr))}</p>`}` +
        `<ul>${group.items.map(link).join('')}</ul>` + otherGroups
      : nav + `<h1>${esc(tr(tool.name))}</h1><p>${esc(tr(tool.description))}</p><p>${esc(seo.toolPrivacy(tool.online, tr))}</p>` +
        `<h2>${groupLink(groupOf)}</h2><ul>${groupOf.items.filter((x) => x.path !== tool.path).map(link).join('')}</ul>` +
        `<p><a href="/${lang.code}/">${esc(tr('Tất cả công cụ'))}</a></p>`
  const staticRoot = `<div id="root"><main style="max-width:60rem;margin:0 auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6">${body}</main></div>`

  let html = shell
    .replace(/<html[^>]*>/, `<html lang="${lang.code}" dir="${lang.rtl ? 'rtl' : 'ltr'}">`)
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta name="description"[^>]*>\s*/, '')
    .replace('</head>', `  ${head.join('\n    ')}\n  </head>`)
    .replace(/<div id="root"><\/div>/, staticRoot)
  if (!html.includes(staticRoot)) throw new Error('Không tìm thấy <div id="root"></div> trong dist/index.html')
  return html
}

let count = 0
for (const lang of LANGUAGES) {
  const file = path.join('src/i18n/locales', `${lang.code}.json`)
  const dict = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
  const write = (rel, html) => {
    const out = path.join(DIST, lang.code, rel)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, html)
    count++
  }
  write('index.html', render(lang, dict, null))
  for (const g of groups) write(`${g.path.slice(1)}.html`, render(lang, dict, g))
  for (const page of pages) write(`${page.path.slice(1)}.html`, render(lang, dict, page))
}

// Trang gốc "/" chỉ để chuyển hướng theo ngôn ngữ trình duyệt: không cho lập chỉ mục, nhưng có liên kết cho trình thu thập
const rootLinks = LANGUAGES.map((l) => `<li><a href="/${l.code}/" hreflang="${l.code}" lang="${l.code}">${esc(l.name)}</a></li>`).join('')
fs.writeFileSync(
  path.join(DIST, 'index.html'),
  shell
    .replace(
      '</head>',
      `  <meta name="robots" content="noindex, follow" />\n    <link rel="canonical" href="${url(DEFAULT_LANG, '/')}" />\n` +
        // Search Console xác minh đúng địa chỉ đã khai báo, thường là trang gốc "/"
        (VERIFY ? `    <meta name="google-site-verification" content="${esc(VERIFY)}" />\n` : '') +
        '  </head>',
    )
    .replace(/<div id="root"><\/div>/, `<div id="root"><noscript><ul>${rootLinks}</ul></noscript></div>`),
)

// Có 404.html thì Cloudflare Pages trả mã 404 cho địa chỉ không tồn tại (không có thì trả trang gốc với mã 200 —
// "soft 404"). Vẫn là vỏ của app: link cũ thiếu mã ngôn ngữ (/json/format) được chuyển đúng chỗ, còn lại hiện NotFound.
fs.writeFileSync(
  path.join(DIST, '404.html'),
  shell
    .replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')
    .replace(/<div id="root"><\/div>/, `<div id="root"><noscript><h1>404</h1><ul>${rootLinks}</ul></noscript></div>`),
)

// Sitemap: mỗi ngôn ngữ một file (gọn, và Search Console báo số trang đã lập chỉ mục theo từng file) + một file mục lục
const sitemapPages = [
  { path: '/', date: lastmod(pages) },
  ...groups.map((g) => ({ path: g.path, date: lastmod(g.items) })),
  ...pages.map((x) => ({ path: x.path, date: lastmod([x]) })),
]
const alternates = (p) =>
  [...LANGUAGES.map((l) => [l.code, url(l.code, p)]), ['x-default', url(DEFAULT_LANG, p)]]
    .map(([code, href]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${href}" />\n`)
    .join('')
for (const lang of LANGUAGES) {
  const entries = sitemapPages.map((x) => `  <url>\n    <loc>${url(lang.code, x.path)}</loc>\n    <lastmod>${x.date}</lastmod>\n${alternates(x.path)}  </url>`)
  fs.writeFileSync(
    path.join(DIST, `sitemap-${lang.code}.xml`),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`,
  )
}
const newest = sitemapPages[0].date
fs.writeFileSync(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    LANGUAGES.map((l) => `  <sitemap>\n    <loc>${SITE_URL}/sitemap-${l.code}.xml</loc>\n    <lastmod>${newest}</lastmod>\n  </sitemap>`).join('\n') +
    `\n</sitemapindex>\n`,
)
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)

// Danh mục công cụ cho MCP server (functions/mcp.ts, công cụ find_tools): tên/mô tả tiếng Việt + tiếng Anh, từ khoá
{
  const en = translator(JSON.parse(fs.readFileSync('src/i18n/locales/en.json', 'utf8')))
  const catalog = tools.map((x) => ({
    path: x.path,
    category: x.category,
    category_en: en(x.category),
    name: x.name,
    name_en: en(x.name),
    description: x.description,
    description_en: en(x.description),
    keywords: x.keywords ?? [],
  }))
  fs.writeFileSync(path.join(DIST, 'tools.json'), JSON.stringify({ languages: LANGUAGES.map((l) => l.code), tools: catalog }))
}

// Ảnh xem trước: vẽ song song, mỗi ảnh ~15 ms
const t0 = Date.now()
await pool([...ogJobs], async ([rel, job]) => {
  const out = path.join(DIST, rel)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, await ogPng(ogSvg(job)))
})
console.log(`prerender: ${ogJobs.size} ảnh xem trước (${((Date.now() - t0) / 1000).toFixed(1)} s)`)

console.log(`prerender: ${count} trang (${sitemapPages.length} × ${LANGUAGES.length} ngôn ngữ), sitemap ${sitemapPages.length * LANGUAGES.length} địa chỉ → ${SITE_URL}`)
