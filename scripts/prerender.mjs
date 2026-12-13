#!/usr/bin/env node
// Chạy sau `vite build`: sinh một file HTML cho MỖI công cụ × MỖI ngôn ngữ để công cụ tìm kiếm lập chỉ mục được.
//
//   dist/<lang>/index.html            trang chủ của ngôn ngữ đó            → /<lang>/
//   dist/<lang>/<nhóm>/<công-cụ>.html một công cụ                          → /<lang>/<nhóm>/<công-cụ>
//   dist/sitemap.xml, dist/robots.txt
//
// Mỗi file là bản sao dist/index.html với <title>, mô tả, canonical, hreflang, Open Graph, JSON-LD riêng và một
// khối nội dung tĩnh (tiêu đề, mô tả, liên kết tới mọi công cụ) trong #root — React thay khối đó khi app chạy.
//
// Biến môi trường:
//   SITE_URL                   địa chỉ gốc của web, vd https://internet-stuff.pages.dev (dùng cho canonical + sitemap)
//   GOOGLE_SITE_VERIFICATION   mã xác minh Google Search Console (tuỳ chọn)
import fs from 'node:fs'
import path from 'node:path'
import { createServer, loadEnv } from 'vite'

const DIST = path.resolve(process.argv[2] ?? 'dist')
// Biến thật của môi trường (Cloudflare) thắng file .env / .env.local
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env }
const SITE_URL = (env.SITE_URL || 'https://internet-stuff.pages.dev').replace(/\/+$/, '')
const VERIFY = env.GOOGLE_SITE_VERIFICATION
const DEFAULT_LANG = 'en'

// Lấy danh sách công cụ + ngôn ngữ từ chính mã nguồn của app (không phải chép tay ở đây)
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
let tools, CATEGORIES, categorySlug, LANGUAGES, seo
try {
  ;({ tools } = await vite.ssrLoadModule('/src/tools/registry.tsx'))
  ;({ CATEGORIES, categorySlug } = await vite.ssrLoadModule('/src/tools/types.ts'))
  ;({ LANGUAGES } = await vite.ssrLoadModule('/src/i18n/index.ts'))
  seo = await vite.ssrLoadModule('/src/lib/seo.ts')
} finally {
  await vite.close()
}
// Khi nạp ngoài trình duyệt chưa có bản dịch nào, nên name/description ở đây chính là khoá tiếng Việt
const pages = tools.map((x) => ({ path: x.path, name: x.name, description: x.description, category: x.category }))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const shell = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
const url = (lang, p) => `${SITE_URL}/${lang}${p === '/' ? '/' : p}`

const HOME_H1 = 'Bộ công cụ làm mọi thứ'
const PRIVACY = 'Xử lý ngay trên máy bạn — dữ liệu không được tải lên đâu cả.'

function render(lang, dict, page) {
  const tr = (key, params) =>
    (dict[key] ?? (key.includes('@@') ? key.slice(0, key.indexOf('@@')) : key)).replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? String(params[k]) : m))
  const isHome = page === null
  const p = isHome ? '/' : page.path
  const title = isHome ? seo.homeTitle(tr) : seo.toolTitle(tr(page.name), tr)
  const description = isHome ? seo.homeDescription(pages.length, tr) : seo.toolDescription(tr(page.description), tr)
  const canonical = url(lang.code, p)
  // Tất cả công cụ › Nhóm › Công cụ (mục cuối là trang hiện tại, không có liên kết)
  const crumbs = isHome
    ? []
    : [
        { name: tr('Tất cả công cụ'), href: `/${lang.code}/` },
        { name: tr(page.category), href: `/${lang.code}/#${categorySlug(page.category)}` },
        { name: tr(page.name) },
      ]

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
    `<meta name="twitter:card" content="summary" />`,
    VERIFY ? `<meta name="google-site-verification" content="${esc(VERIFY)}" />` : '',
    `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': isHome ? 'WebSite' : 'WebApplication',
      name: isHome ? 'Internet Stuff' : tr(page.name),
      description,
      url: canonical,
      inLanguage: lang.code,
      ...(isHome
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
  const groups = CATEGORIES.map((c) => ({ c, items: pages.filter((x) => x.category === c) })).filter((g) => g.items.length)
  const related = isHome ? [] : pages.filter((x) => x.category === page.category && x.path !== page.path)
  const body = isHome
    ? `<h1>${esc(tr(HOME_H1))}</h1><p>${esc(description)}</p><ul>${seo.sellingPoints(tr).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` +
      groups.map((g) => `<h2 id="${categorySlug(g.c)}">${esc(tr(g.c))}</h2><ul>${g.items.map(link).join('')}</ul>`).join('')
    : `<nav aria-label="${esc(tr('Vị trí trang'))}"><ol style="list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.5rem">` +
      crumbs.map((c, i) => `<li>${i ? '› ' : ''}${c.href ? `<a href="${c.href}">${esc(c.name)}</a>` : `<span aria-current="page">${esc(c.name)}</span>`}</li>`).join('') +
      `</ol></nav><h1>${esc(tr(page.name))}</h1><p>${esc(tr(page.description))}</p><p>${esc(tr(PRIVACY))}</p>` +
      `<h2>${esc(tr(page.category))}</h2><ul>${related.map(link).join('')}</ul>` +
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

const today = new Date().toISOString().slice(0, 10)
const entries = [null, ...pages].flatMap((page) =>
  LANGUAGES.map((lang) => {
    const p = page ? page.path : '/'
    const alts = [...LANGUAGES.map((l) => [l.code, url(l.code, p)]), ['x-default', url(DEFAULT_LANG, p)]]
    return (
      `  <url>\n    <loc>${url(lang.code, p)}</loc>\n    <lastmod>${today}</lastmod>\n` +
      alts.map(([code, href]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${href}" />\n`).join('') +
      `    <priority>${page ? '0.8' : '1.0'}</priority>\n  </url>`
    )
  }),
)
fs.writeFileSync(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`,
)
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)

console.log(`prerender: ${count} trang (${pages.length + 1} × ${LANGUAGES.length} ngôn ngữ), sitemap ${entries.length} địa chỉ → ${SITE_URL}`)
