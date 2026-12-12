import { language } from '../../i18n/index.ts'
/**
 * Làm sạch HTML không tin cậy (từ DOCX/EPUB) trước khi đưa vào iframe xem trước.
 * Đây là lớp thứ nhất; iframe còn bị sandbox (không allow-scripts) và có CSP chặn mọi kết nối mạng.
 */

const DROP = 'script,iframe,frame,frameset,object,embed,applet,base,meta,link,form,input,button,select,textarea,audio,video,source,track,noscript,template,portal'
const URL_ATTRS = ['src', 'href', 'xlink:href', 'poster', 'background', 'action', 'formaction', 'data', 'srcset']

const isSafeResource = (v: string) => /^data:(image|font|application\/(x-)?font|application\/vnd\.ms-fontobject)/i.test(v.trim())

/** Bỏ @import và mọi url() không phải data: trong CSS. */
export function sanitizeCss(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, u: string) => (isSafeResource(u) ? m : 'none'))
    .replace(/expression\s*\(/gi, '(')
    .replace(/<\/style/gi, '')
}

/** Sửa tại chỗ một cây DOM: bỏ phần tử/thuộc tính chạy được mã hoặc gọi ra mạng. */
export function sanitizeTree(root: Element | Document) {
  root.querySelectorAll(DROP).forEach((el) => el.remove())
  root.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value
      if (name.startsWith('on') || name === 'srcdoc' || name === 'ping') {
        el.removeAttribute(attr.name)
      } else if (name === 'style') {
        el.setAttribute(attr.name, sanitizeCss(value))
      } else if (URL_ATTRS.includes(name)) {
        const isAnchor = el.localName === 'a' && name.endsWith('href')
        // Liên kết: chỉ giữ neo trong trang. Tài nguyên: chỉ giữ data: (ảnh đã nhúng).
        const ok = isAnchor ? value.startsWith('#') : isSafeResource(value)
        if (!ok) el.removeAttribute(attr.name)
      }
    }
    if (el.localName === 'a') el.removeAttribute('target')
    if (el.localName === 'style') el.textContent = sanitizeCss(el.textContent ?? '')
  })
  // Ảnh trỏ ra mạng đã bị gỡ src → bỏ hẳn để không hiện biểu tượng ảnh vỡ
  root.querySelectorAll('img:not([src])').forEach((el) => el.remove())
}

export function sanitizeHtmlFragment(html: string): string {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html')
  sanitizeTree(doc.body)
  return doc.body.innerHTML
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface PrintLayout {
  paper: 'A4' | 'Letter' | 'A5'
  marginMm: number
  fontPt: number
}

/** Dựng tài liệu HTML hoàn chỉnh để xem trước và in thành PDF. `body`/`css` phải đã được làm sạch. */
export function buildPrintDocument(title: string, body: string, css: string, layout: PrintLayout): string {
  return `<!doctype html>
<html lang="${language().code}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'">
<title>${escapeHtml(title)}</title>
<style>
${css}
</style>
<style>
@page { size: ${layout.paper}; margin: ${layout.marginMm}mm; }
html { background: #fff; color: #111; }
body { font-family: "Times New Roman", Times, "Noto Serif", serif; font-size: ${layout.fontPt}pt; line-height: 1.5; margin: 0 auto; padding: 24px; max-width: 800px; overflow-wrap: break-word; }
img, svg { max-width: 100%; height: auto; }
table { border-collapse: collapse; max-width: 100%; }
td, th { border: 1px solid #999; padding: 4px 8px; vertical-align: top; }
h1, h2, h3, h4 { line-height: 1.25; break-after: avoid; }
p { margin: 0 0 0.7em; }
pre { white-space: pre-wrap; }
.doc-chapter + .doc-chapter { break-before: page; margin-top: 3em; }
@media print { body { padding: 0; max-width: none; } .doc-chapter + .doc-chapter { margin-top: 0; } }
</style>
</head>
<body>
${body}
</body>
</html>`
}
