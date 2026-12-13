/**
 * Lọc HTML theo danh sách cho phép (allow-list) bằng DOMParser: chỉ giữ các thẻ và thuộc tính định dạng vô hại.
 * Bỏ <script>, <style>, <iframe>, form, mọi thuộc tính on*, style, id/name (tránh DOM clobbering)
 * và liên kết javascript:/data: — để HTML sinh từ Markdown của người dùng hiện thẳng trong trang được.
 */

const ALLOWED_TAGS = new Set(
  (
    'a abbr article aside b bdi bdo blockquote br caption center cite code col colgroup dd del details dfn div dl dt em ' +
    'figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img input ins kbd li main mark nav ol p picture pre q rp rt ' +
    'ruby s samp section small source span strike strong sub summary sup table tbody td tfoot th thead time tr tt u ul var wbr'
  ).split(' '),
)

/** Thẻ bị bỏ cả nội dung bên trong (thẻ không có trong danh sách khác thì chỉ bỏ vỏ, giữ chữ). */
const DROP_WITH_CONTENT = new Set(
  'script style iframe frame frameset object embed applet noscript template textarea select option button form link meta base title head svg math audio video canvas'.split(
    ' ',
  ),
)

const GLOBAL_ATTRS = new Set(['title', 'lang', 'dir', 'class', 'align'])
const TAG_ATTRS: Record<string, string[]> = {
  a: ['href'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  source: ['srcset', 'type', 'media'],
  ol: ['start', 'type', 'reversed'],
  li: ['value'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
  col: ['span'],
  colgroup: ['span'],
  details: ['open'],
  input: ['type', 'checked', 'disabled'],
  q: ['cite'],
  blockquote: ['cite'],
  del: ['cite', 'datetime'],
  ins: ['cite', 'datetime'],
  time: ['datetime'],
  abbr: ['title'],
}

/** URL an toàn: http(s), mailto, tel, liên kết tương đối / neo. Ảnh nhận thêm data:image (trừ SVG). */
export function safeUrl(value: string, forImage = false): boolean {
  // Bỏ ký tự điều khiển và khoảng trắng mà trình duyệt lờ đi khi đọc scheme ("java\tscript:")
  // eslint-disable-next-line no-control-regex
  const v = value.replace(/[\u0000- \u007f-\u009f]/g, '').toLowerCase()
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(v)
  if (!scheme) return true
  if (['http', 'https', 'mailto', 'tel'].includes(scheme[1])) return true
  return forImage && /^data:image\/(png|jpe?g|gif|webp|avif|bmp);/.test(v)
}

function clean(node: Element, doc: Document) {
  for (const child of [...node.children]) {
    const tag = child.tagName.toLowerCase()
    if (DROP_WITH_CONTENT.has(tag)) {
      child.remove()
      continue
    }
    if (!ALLOWED_TAGS.has(tag) || (tag === 'input' && child.getAttribute('type')?.toLowerCase() !== 'checkbox')) {
      // Thẻ lạ: giữ phần nội dung (đã lọc), bỏ vỏ
      clean(child, doc)
      const frag = doc.createDocumentFragment()
      while (child.firstChild) frag.appendChild(child.firstChild)
      child.replaceWith(frag)
      continue
    }
    const allowed = TAG_ATTRS[tag] ?? []
    for (const attr of [...child.attributes]) {
      const name = attr.name.toLowerCase()
      if (!GLOBAL_ATTRS.has(name) && !allowed.includes(name)) {
        child.removeAttribute(attr.name)
        continue
      }
      if ((name === 'href' || name === 'src' || name === 'cite') && !safeUrl(attr.value, name === 'src')) {
        child.removeAttribute(attr.name)
      }
      if (name === 'srcset' && /[a-z][a-z0-9+.-]*:/i.test(attr.value) && !/^\s*https?:/i.test(attr.value)) {
        child.removeAttribute(attr.name)
      }
    }
    if (tag === 'a' && child.hasAttribute('href')) {
      const href = child.getAttribute('href') ?? ''
      if (!href.startsWith('#')) {
        child.setAttribute('target', '_blank')
        child.setAttribute('rel', 'noopener noreferrer nofollow')
      }
    }
    if (tag === 'input') child.setAttribute('disabled', '')
    clean(child, doc)
  }
}

/** Trả về HTML đã lọc. Chỉ chạy được trong trình duyệt (cần DOMParser). */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html')
  // Chú thích HTML (<!-- -->) bỏ hết
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT)
  const comments: Node[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) comments.push(n)
  for (const c of comments) c.parentNode?.removeChild(c)
  clean(doc.body, doc)
  return doc.body.innerHTML
}
