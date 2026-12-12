import { marked, type Token } from 'marked'
import { language, t } from '../../i18n/index.ts'

/** Giải mã entity HTML (&amp; → &) bằng trình duyệt; <textarea> không chạy script. */
function decodeEntities(text: string): string {
  if (!text.includes('&')) return text
  const el = document.createElement('textarea')
  el.innerHTML = text.replace(/</g, '&lt;')
  return el.value
}

const stripTags = (html: string) => decodeEntities(html.replace(/<[^>]*>/g, ''))

function inline(tokens: Token[] | undefined): string {
  if (!tokens) return ''
  let out = ''
  for (const tok of tokens) {
    switch (tok.type) {
      case 'text':
        out += 'tokens' in tok && tok.tokens ? inline(tok.tokens) : decodeEntities(tok.text)
        break
      case 'escape':
      case 'codespan':
        out += decodeEntities(tok.text)
        break
      case 'br':
        out += '\n'
        break
      case 'link': {
        const text = inline(tok.tokens)
        const href = String(tok.href ?? '')
        out += href && href !== text && href !== `mailto:${text}` ? `${text} (${href})` : text
        break
      }
      case 'image':
        out += tok.text
        break
      case 'html':
        out += /^<br\s*\/?>$/i.test(tok.text.trim()) ? '\n' : ''
        break
      default:
        out += 'tokens' in tok && tok.tokens ? inline(tok.tokens) : 'text' in tok ? String(tok.text) : ''
    }
  }
  return out
}

const indentLines = (text: string, pad: string) =>
  text
    .split('\n')
    .map((line, i) => (i === 0 ? line : pad + line))
    .join('\n')

function blocks(tokens: Token[], tight = false): string {
  const parts: string[] = []
  for (const tok of tokens) {
    switch (tok.type) {
      case 'space':
        break
      case 'heading':
      case 'paragraph':
        parts.push(inline(tok.tokens))
        break
      case 'text':
        parts.push('tokens' in tok && tok.tokens ? inline(tok.tokens) : decodeEntities(tok.text))
        break
      case 'code':
        parts.push(tok.text)
        break
      case 'blockquote':
        parts.push(blocks(tok.tokens ?? []))
        break
      case 'hr':
        parts.push('────────────')
        break
      case 'list': {
        const start = typeof tok.start === 'number' ? tok.start : 1
        const items = (tok.items as Token[]).map((item, i) => {
          const marker = tok.ordered ? `${start + i}. ` : '• '
          const check = 'task' in item && item.task ? (item.checked ? '[x] ' : '[ ] ') : ''
          const body = blocks(('tokens' in item && item.tokens) || [], true)
          return marker + check + indentLines(body, ' '.repeat(marker.length))
        })
        parts.push(items.join('\n'))
        break
      }
      case 'table': {
        const row = (cells: { tokens: Token[] }[]) => cells.map((c) => inline(c.tokens)).join('\t')
        parts.push([row(tok.header), ...(tok.rows as { tokens: Token[] }[][]).map(row)].join('\n'))
        break
      }
      case 'html': {
        const text = stripTags(tok.text).trim()
        if (text) parts.push(text)
        break
      }
      default:
        if ('tokens' in tok && tok.tokens) parts.push(inline(tok.tokens))
        else if ('text' in tok) parts.push(String(tok.text))
    }
  }
  return parts.join(tight ? '\n' : '\n\n')
}

/** Markdown → văn bản thuần: bỏ mọi ký hiệu định dạng, giữ nội dung và cấu trúc đoạn. */
export function markdownToText(md: string): string {
  return blocks(marked.lexer(md)).trim() + '\n'
}

export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false, gfm: true })
}

/** Văn bản thuần → Markdown hiển thị y như bản gốc: thoát ký tự đặc biệt, giữ đoạn và chỗ xuống dòng. */
export function textToMarkdown(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const out = lines.map((raw, i) => {
    const indent = /^[ \t]*/.exec(raw)![0]
    let line = raw.slice(indent.length).replace(/\s+$/, '')
    if (line === '') return ''
    line = line
      .replace(/[\\`*_[\]<>|~]/g, '\\$&')
      .replace(/&(?=#?\w+;)/g, '&amp;')
      // Ký hiệu đầu dòng dễ bị hiểu thành tiêu đề / danh sách / trích dẫn
      .replace(/^(#{1,6})(?=\s|$)/, (m) => '\\' + m)
      .replace(/^([-+])(?=\s|$)/, '\\$1')
      .replace(/^(\d+)([.)])(?=\s|$)/, '$1\\$2')
      .replace(/^(=+|-+)$/, '\\$1')
    // Thụt đầu dòng ≥ 4 dấu cách sẽ thành khối code → đổi thành dấu cách cứng
    const pad = '&nbsp;'.repeat(indent.replace(/\t/g, '    ').length)
    // Dòng kế tiếp cùng đoạn → thêm 2 dấu cách cuối để giữ chỗ xuống dòng
    const next = lines[i + 1]
    const hardBreak = next !== undefined && next.trim() !== '' ? '  ' : ''
    return pad + line + hardBreak
  })
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

/** Bọc đoạn HTML thành một trang hoàn chỉnh, tự chứa (để xem trước và tải về). */
export function htmlDocument(body: string, title = t('Tài liệu')): string {
  return `<!doctype html>
<html lang="${language().code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</title>
<style>
  body { font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1f2328; background: #fff; max-width: 760px; margin: 0 auto; padding: 24px; }
  h1, h2 { border-bottom: 1px solid #d8dee4; padding-bottom: .3em; }
  pre { background: #f6f8fa; padding: 12px 16px; border-radius: 6px; overflow: auto; }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #f6f8fa; padding: .15em .35em; border-radius: 4px; }
  pre code { padding: 0; background: none; }
  blockquote { margin: 0; padding: 0 1em; color: #59636e; border-left: .25em solid #d1d9e0; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #d1d9e0; padding: 6px 13px; }
  img { max-width: 100%; }
  a { color: #0969da; }
</style>
</head>
<body>
${body}
</body>
</html>
`
}
