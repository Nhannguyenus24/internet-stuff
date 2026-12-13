/** HTML → Markdown bằng Turndown, thêm luật GFM (bảng, gạch ngang, danh sách việc) và dọn HTML dán từ Google Docs / Word. */
import TurndownService from 'turndown'

export interface HtmlMdOptions {
  headingStyle: 'atx' | 'setext'
  bulletListMarker: '-' | '*' | '+'
  codeBlockStyle: 'fenced' | 'indented'
  fence: '```' | '~~~'
  emDelimiter: '_' | '*'
  strongDelimiter: '**' | '__'
  linkStyle: 'inlined' | 'referenced'
  gfm: boolean
}

export const DEFAULT_OPTIONS: HtmlMdOptions = {
  headingStyle: 'atx',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  fence: '```',
  emDelimiter: '_',
  strongDelimiter: '**',
  linkStyle: 'inlined',
  gfm: true,
}

const cellText = (content: string) =>
  content
    .replace(/\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()

function tableOf(node: Node): HTMLTableElement | null {
  let n: Node | null = node.parentNode
  while (n && n.nodeName !== 'TABLE') n = n.parentNode
  return n as HTMLTableElement | null
}

/** Bảng đổi được sang GFM: không gộp ô, không lồng bảng. */
function convertible(table: HTMLTableElement): boolean {
  if (table.querySelector('table')) return false
  for (const cell of table.querySelectorAll('td, th')) {
    if (Number(cell.getAttribute('colspan') ?? 1) > 1 || Number(cell.getAttribute('rowspan') ?? 1) > 1) return false
  }
  return table.rows.length > 0
}

function alignOf(cell: Element): string {
  const a = (cell.getAttribute('align') ?? (cell as HTMLElement).style?.textAlign ?? '').toLowerCase()
  return a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---'
}

function addGfm(td: TurndownService) {
  td.addRule('strikethrough', {
    filter: ['del', 's', 'strike' as keyof HTMLElementTagNameMap],
    replacement: (content) => (content.trim() ? `~~${content}~~` : content),
  })
  td.addRule('taskListItem', {
    filter: (node) => node.nodeName === 'INPUT' && (node as HTMLInputElement).type === 'checkbox' && node.parentNode?.nodeName === 'LI',
    replacement: (_content, node) => ((node as HTMLInputElement).checked || (node as HTMLElement).hasAttribute('checked') ? '[x] ' : '[ ] '),
  })
  td.addRule('tableCell', {
    filter: (node) => (node.nodeName === 'TD' || node.nodeName === 'TH') && Boolean(tableOf(node)) && convertible(tableOf(node)!),
    replacement: (content, node) => {
      const first = node.parentNode?.firstElementChild === node
      return `${first ? '| ' : ' '}${cellText(content)} |`
    },
  })
  td.addRule('tableRow', {
    filter: (node) => node.nodeName === 'TR' && Boolean(tableOf(node)) && convertible(tableOf(node)!),
    replacement: (content, node) => {
      const table = tableOf(node)!
      const isHeader = table.rows[0] === node
      let out = '\n' + content
      if (isHeader) {
        // Hàng đầu luôn làm tiêu đề (GFM bắt buộc có hàng tiêu đề)
        const cells = [...(node as HTMLTableRowElement).cells]
        out += '\n|' + cells.map((c) => ` ${alignOf(c)} |`).join('')
      }
      // Hàng thiếu ô so với tiêu đề → thêm ô trống cho đều cột
      const width = table.rows[0].cells.length
      const missing = width - (node as HTMLTableRowElement).cells.length
      if (!isHeader && missing > 0) out += '  |'.repeat(missing)
      return out
    },
  })
  td.addRule('tableSection', {
    filter: (node) => ['THEAD', 'TBODY', 'TFOOT'].includes(node.nodeName) && Boolean(tableOf(node)) && convertible(tableOf(node)!),
    replacement: (content) => content,
  })
  td.addRule('table', {
    filter: (node) => node.nodeName === 'TABLE' && convertible(node as HTMLTableElement),
    replacement: (content, node) => {
      const caption = (node as HTMLTableElement).caption?.textContent?.trim()
      const body = content.replace(/\n{2,}/g, '\n').trim()
      return `\n\n${caption ? `${caption}\n\n` : ''}${body}\n\n`
    },
  })
  td.addRule('tableCaption', { filter: ['caption'], replacement: () => '' })
  // Bảng gộp ô / lồng nhau: giữ nguyên HTML (GFM chấp nhận HTML thô)
  td.keep((node) => node.nodeName === 'TABLE' && !convertible(node as HTMLTableElement))
}

/** Google Docs / Word ghi đậm-nghiêng bằng style thay vì thẻ; Google Docs còn bọc cả trang trong <b style="font-weight:normal">. */
function addPasteCleanup(td: TurndownService, o: HtmlMdOptions) {
  td.addRule('gdocsWrapper', {
    filter: (node) => (node.nodeName === 'B' || node.nodeName === 'STRONG') && /font-weight:\s*(normal|[1-5]00)\b/i.test((node as HTMLElement).getAttribute('style') ?? ''),
    replacement: (content) => content,
  })
  td.addRule('styledSpan', {
    filter: (node) => {
      if (node.nodeName !== 'SPAN') return false
      const st = (node as HTMLElement).getAttribute('style') ?? ''
      return /font-weight:\s*(bold|[6-9]00)\b/i.test(st) || /font-style:\s*italic/i.test(st) || /text-decoration[^;]*line-through/i.test(st)
    },
    replacement: (content, node) => {
      if (!content.trim()) return content
      const st = (node as HTMLElement).getAttribute('style') ?? ''
      const lead = /^\s*/.exec(content)![0]
      const trail = /\s*$/.exec(content)![0]
      let core = content.trim()
      if (/font-style:\s*italic/i.test(st)) core = `${o.emDelimiter}${core}${o.emDelimiter}`
      if (/font-weight:\s*(bold|[6-9]00)\b/i.test(st)) core = `${o.strongDelimiter}${core}${o.strongDelimiter}`
      if (o.gfm && /text-decoration[^;]*line-through/i.test(st)) core = `~~${core}~~`
      return lead + core + trail
    },
  })
}

export function htmlToMarkdown(html: string, o: HtmlMdOptions = DEFAULT_OPTIONS): string {
  const td = new TurndownService({
    headingStyle: o.headingStyle,
    bulletListMarker: o.bulletListMarker,
    codeBlockStyle: o.codeBlockStyle,
    fence: o.fence,
    emDelimiter: o.emDelimiter,
    strongDelimiter: o.strongDelimiter,
    linkStyle: o.linkStyle,
    hr: '---',
  })
  td.remove(['script', 'style', 'noscript', 'template', 'meta', 'link', 'title', 'head', 'iframe', 'object', 'embed'])
  // Mục danh sách: một dấu cách sau ký hiệu ("- mục") thay vì ba như mặc định của Turndown
  td.addRule('listItem', {
    filter: 'li',
    replacement: (content, node, opts) => {
      const parent = node.parentNode as HTMLElement | null
      let prefix = `${opts.bulletListMarker} `
      if (parent?.nodeName === 'OL') {
        const start = Number(parent.getAttribute('start') ?? 1) || 1
        prefix = `${start + Array.prototype.indexOf.call(parent.children, node)}. `
      }
      const indent = ' '.repeat(prefix.length)
      const body = content
        .replace(/^\n+/, '')
        .replace(/\n+$/, '\n')
        .replace(/^(\[[ x]\]) +/, '$1 ')
        .replace(/\n/gm, `\n${indent}`)
      return prefix + body + (node.nextSibling && !/\n$/.test(body) ? '\n' : '')
    },
  })
  addPasteCleanup(td, o)
  if (o.gfm) addGfm(td)
  // Bỏ phần đầu/cuối mà Word, trình duyệt thêm khi chép (<!--StartFragment-->, <o:p>)
  const cleaned = html.replace(/<!--(?:Start|End)Fragment-->/g, '').replace(/<\/?o:p>/g, '')
  return td
    .turndown(cleaned)
    .replace(/[ \t]+$/gm, (m) => (m === '  ' ? m : ''))
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .concat('\n')
}
