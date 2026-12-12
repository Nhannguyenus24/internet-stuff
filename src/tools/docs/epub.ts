import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { blockText, type Block, type PdfText } from './pdfText.ts'
import { sanitizeCss, sanitizeTree } from './sanitize.ts'
import { language, t } from '../../i18n/index.ts'

// ───────────────────────── EPUB → HTML ─────────────────────────

export interface EpubContent {
  title: string
  author: string
  /** HTML phần thân đã làm sạch, mỗi chương một <section class="doc-chapter"> */
  body: string
  css: string
  chapters: number
  /** Ảnh/tài nguyên được nhúng */
  resources: number
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
}

/** Ghép đường dẫn tương đối trong file zip (không cho thoát ra ngoài gốc). */
function resolvePath(baseFile: string, ref: string): string {
  let rel = ref.split('#')[0].split('?')[0]
  try {
    rel = decodeURIComponent(rel)
  } catch {
    // giữ nguyên nếu mã hoá % bị lỗi
  }
  const parts = rel.startsWith('/') ? [] : baseFile.split('/').slice(0, -1)
  for (const seg of rel.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg && seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}

function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin)
}

const byLocalName = (root: Document | Element, name: string) =>
  [...root.getElementsByTagName('*')].filter((el) => el.localName === name)

function parseXml(text: string, what: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error(t('EPUB lỗi cấu trúc: không đọc được {what}.', { what }))
  }
  return doc
}

const XHTML_NS = 'http://www.w3.org/1999/xhtml'

/** Chép một nút (có thể thuộc tài liệu XML) sang tài liệu HTML, giữ nguyên SVG/MathML. */
function toHtmlNode(node: Node, out: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
    return out.createTextNode(node.nodeValue ?? '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const src = node as Element
  let el: Element
  try {
    el =
      !src.namespaceURI || src.namespaceURI === XHTML_NS
        ? out.createElement(src.localName)
        : out.createElementNS(src.namespaceURI, src.localName)
  } catch {
    return null
  }
  for (const attr of src.attributes) {
    if (attr.name === 'xmlns' || attr.name.startsWith('xmlns:')) continue
    try {
      el.setAttribute(attr.name, attr.value)
    } catch {
      // tên thuộc tính không hợp lệ trong HTML — bỏ qua
    }
  }
  for (const child of src.childNodes) {
    const copy = toHtmlNode(child, out)
    if (copy) el.appendChild(copy)
  }
  return el
}

export function readEpub(data: Uint8Array): EpubContent {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(data)
  } catch (e) {
    throw new Error(t('Không mở được file — file hỏng hoặc không phải EPUB.'), { cause: e })
  }
  if (files['META-INF/encryption.xml'] && files['META-INF/rights.xml']) {
    throw new Error(t('EPUB này có khoá bản quyền (DRM) nên không đọc được.'))
  }
  const containerFile = files['META-INF/container.xml']
  if (!containerFile) throw new Error(t('Không phải EPUB hợp lệ (thiếu META-INF/container.xml).'))
  const opfPath = byLocalName(parseXml(strFromU8(containerFile), 'container.xml'), 'rootfile')[0]?.getAttribute('full-path')
  if (!opfPath || !files[opfPath]) throw new Error(t('Không phải EPUB hợp lệ (không tìm thấy file OPF).'))
  const opf = parseXml(strFromU8(files[opfPath]), 'file OPF')

  const manifest = new Map<string, { path: string; type: string }>()
  const typeByPath = new Map<string, string>()
  for (const item of byLocalName(opf, 'item')) {
    const id = item.getAttribute('id')
    const href = item.getAttribute('href')
    if (!id || !href) continue
    const path = resolvePath(opfPath, href)
    const type = item.getAttribute('media-type') ?? ''
    manifest.set(id, { path, type })
    typeByPath.set(path, type)
  }

  let resources = 0
  const dataUrlCache = new Map<string, string | null>()
  const dataUrl = (path: string): string | null => {
    if (dataUrlCache.has(path)) return dataUrlCache.get(path)!
    const bytes = files[path]
    const ext = path.split('.').pop()?.toLowerCase() ?? ''
    const type = typeByPath.get(path) || MIME[ext] || ''
    const ok = bytes && /^(image|font)\/|^application\/(x-)?font|^application\/vnd\.ms-opentype/i.test(type)
    const url = ok ? `data:${type.startsWith('application/') ? MIME[ext] ?? 'font/ttf' : type};base64,${toBase64(bytes)}` : null
    if (url) resources++
    dataUrlCache.set(path, url)
    return url
  }

  const cssParts: string[] = []
  const seenCss = new Set<string>()
  const addCssFile = (path: string) => {
    if (seenCss.has(path) || !files[path]) return
    seenCss.add(path)
    addCss(strFromU8(files[path]), path)
  }
  const addCss = (css: string, basePath: string) => {
    const inlined = css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, ref: string) => {
      if (/^data:/i.test(ref)) return m
      const url = /^[a-z][a-z0-9+.-]*:/i.test(ref) ? null : dataUrl(resolvePath(basePath, ref))
      return url ? `url("${url}")` : 'none'
    })
    cssParts.push(sanitizeCss(inlined))
  }

  const out = document.implementation.createHTMLDocument('')
  let chapters = 0
  for (const ref of byLocalName(opf, 'itemref')) {
    const item = manifest.get(ref.getAttribute('idref') ?? '')
    if (!item || !files[item.path]) continue
    if (!/html|xml/i.test(item.type) && !/\.x?html?$/i.test(item.path)) continue
    const text = strFromU8(files[item.path])
    let doc = new DOMParser().parseFromString(text, 'application/xhtml+xml')
    if (doc.getElementsByTagName('parsererror').length > 0 || !doc.body) {
      doc = new DOMParser().parseFromString(text, 'text/html')
    }
    if (!doc.body) continue

    for (const link of byLocalName(doc, 'link')) {
      const href = link.getAttribute('href')
      if (href && /stylesheet/i.test(link.getAttribute('rel') ?? '')) addCssFile(resolvePath(item.path, href))
    }
    for (const style of byLocalName(doc, 'style')) {
      addCss(style.textContent ?? '', item.path)
      style.remove()
    }
    // Nhúng ảnh trước khi làm sạch (bước làm sạch chỉ giữ lại data:)
    for (const el of doc.body.querySelectorAll('*')) {
      for (const name of ['src', 'href', 'xlink:href']) {
        const value = el.getAttribute(name)
        if (!value || el.localName === 'a' || /^(data:|#)/i.test(value)) continue
        if (/^[a-z][a-z0-9+.-]*:/i.test(value)) continue
        const url = dataUrl(resolvePath(item.path, value))
        if (url) el.setAttribute(name, url)
      }
    }
    // Dựng lại thành cây HTML thật (XHTML tự đóng thẻ kiểu <a id="x"/> sẽ hỏng nếu chỉ chép chuỗi)
    const section = out.createElement('section')
    section.className = 'doc-chapter'
    for (const child of doc.body.childNodes) {
      const copy = toHtmlNode(child, out)
      if (copy) section.appendChild(copy)
    }
    sanitizeTree(section)
    out.body.appendChild(section)
    chapters++
  }
  if (chapters === 0) throw new Error(t('EPUB không có chương nào đọc được.'))

  const meta = (name: string) => byLocalName(opf, name)[0]?.textContent?.trim() ?? ''
  return {
    title: meta('title'),
    author: meta('creator'),
    body: out.body.innerHTML,
    css: cssParts.join('\n'),
    chapters,
    resources,
  }
}

// ───────────────────────── PDF text → EPUB ─────────────────────────

export interface EpubOptions {
  title: string
  author: string
  /** 'headings': tách chương theo tiêu đề lớn; 'pages': cứ N trang một chương */
  split: 'headings' | 'pages'
  pagesPerChapter: number
}

interface Chapter {
  title: string
  blocks: Block[]
  /** Chương chia theo số trang (không phải theo tiêu đề) */
  byPages?: boolean
}

/** Ký tự điều khiển (trừ tab/xuống dòng) không hợp lệ trong XML 1.0 */
const isXmlChar = (ch: string) => {
  const c = ch.charCodeAt(0)
  return c >= 0x20 || c === 0x09 || c === 0x0a || c === 0x0d
}

const xml = (s: string) =>
  [...s]
    .filter(isXmlChar)
    .join('')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export function splitChapters(pdf: PdfText, o: EpubOptions): Chapter[] {
  const chapters: Chapter[] = []
  if (o.split === 'headings') {
    const all = pdf.pages.flatMap((p) => p.blocks)
    // Tách theo cấp tiêu đề lớn nhất có mặt ít nhất 2 lần (thường là "Chương …")
    const count = (lv: number) => all.filter((b) => b.kind === 'heading' && b.level === lv).length
    const top = [1, 2].find((lv) => count(lv) >= 2)
    const isBreak = (b: Block) => b.kind === 'heading' && top !== undefined && (b.level ?? 3) <= top
    if (top !== undefined) {
      for (const b of all) {
        if (isBreak(b) || chapters.length === 0) {
          chapters.push({ title: isBreak(b) ? blockText(b) : t('Mở đầu'), blocks: [] })
        }
        chapters[chapters.length - 1].blocks.push(b)
      }
      return chapters.filter((c) => c.blocks.length > 0)
    }
  }
  const n = Math.max(1, Math.floor(o.pagesPerChapter) || 1)
  for (let i = 0; i < pdf.pages.length; i += n) {
    const group = pdf.pages.slice(i, i + n)
    const blocks = group.flatMap((p) => p.blocks)
    if (blocks.length === 0) continue
    const from = group[0].number
    const to = group[group.length - 1].number
    chapters.push({
      title: from === to ? t('Trang {from}', { from }) : t('Trang {from}–{to}', { from, to }),
      blocks,
      byPages: true,
    })
  }
  return chapters
}

function blockXhtml(b: Block): string {
  const inner = b.runs
    .map((r) => {
      let s = xml(r.text)
      if (r.italic) s = `<em>${s}</em>`
      if (r.bold && b.kind !== 'heading') s = `<strong>${s}</strong>`
      return s
    })
    .join('')
  const tag = b.kind === 'heading' ? `h${b.level ?? 3}` : 'p'
  return `<${tag}>${inner}</${tag}>`
}

export function buildEpub(pdf: PdfText, o: EpubOptions): Blob {
  const chapters = splitChapters(pdf, o)
  if (chapters.length === 0) throw new Error(t('PDF không có chữ để đưa vào EPUB.'))
  const title = o.title.trim() || t('Tài liệu')
  const author = o.author.trim()
  const lang = language().code
  const uuid = crypto.randomUUID()
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  const name = (i: number) => `ch${String(i + 1).padStart(3, '0')}.xhtml`

  const page = (heading: string, body: string, extraHead = '') => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
<meta charset="utf-8"/>
<title>${xml(heading)}</title>
<link rel="stylesheet" type="text/css" href="style.css"/>${extraHead}
</head>
<body>
${body}
</body>
</html>`

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">urn:uuid:${uuid}</dc:identifier>
<dc:title>${xml(title)}</dc:title>
<dc:language>${lang}</dc:language>${author ? `\n<dc:creator>${xml(author)}</dc:creator>` : ''}
<meta property="dcterms:modified">${modified}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="style.css" media-type="text/css"/>
${chapters.map((_, i) => `<item id="ch${i + 1}" href="${name(i)}" media-type="application/xhtml+xml"/>`).join('\n')}
</manifest>
<spine toc="ncx">
${chapters.map((_, i) => `<itemref idref="ch${i + 1}"/>`).join('\n')}
</spine>
</package>`

  const nav = page(
    t('Mục lục'),
    `<nav epub:type="toc" id="toc">
<h1>${xml(t('Mục lục'))}</h1>
<ol>
${chapters.map((c, i) => `<li><a href="${name(i)}">${xml(c.title)}</a></li>`).join('\n')}
</ol>
</nav>`,
  )

  const ncx = `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
<head><meta name="dtb:uid" content="urn:uuid:${uuid}"/></head>
<docTitle><text>${xml(title)}</text></docTitle>
<navMap>
${chapters
  .map(
    (c, i) =>
      `<navPoint id="np${i + 1}" playOrder="${i + 1}"><navLabel><text>${xml(c.title)}</text></navLabel><content src="${name(i)}"/></navPoint>`,
  )
  .join('\n')}
</navMap>
</ncx>`

  const css = `body { font-family: serif; line-height: 1.5; margin: 0 5%; }
h1, h2, h3 { line-height: 1.25; margin: 1.2em 0 0.5em; }
p { margin: 0 0 0.8em; text-align: justify; }
`

  const zip: Zippable = {
    // Chuẩn EPUB: mimetype phải là mục đầu tiên và không nén
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(`<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`),
    'OEBPS/content.opf': strToU8(opf),
    'OEBPS/nav.xhtml': strToU8(nav),
    'OEBPS/toc.ncx': strToU8(ncx),
    'OEBPS/style.css': strToU8(css),
  }
  chapters.forEach((c, i) => {
    zip[`OEBPS/${name(i)}`] = strToU8(page(c.title, c.blocks.map(blockXhtml).join('\n')))
  })
  const bytes = zipSync(zip, { level: 6 })
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/epub+zip' })
}
