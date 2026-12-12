import { locale, t } from '../../i18n/index.ts'

export interface TreeNode {
  /** Tên thẻ / khoá / chỉ số */
  name?: string
  kind: 'element' | 'object' | 'array' | 'text' | 'comment' | 'cdata' | 'pi' | 'string' | 'number' | 'boolean' | 'null'
  attrs?: [string, string][]
  /** Giá trị hiển thị của nút lá */
  value?: string
  children?: TreeNode[]
}

const MAX_NODES = 50_000

export class TreeTooLargeError extends Error {
  constructor() {
    super(t('Tài liệu có hơn {max} nút — quá lớn để dựng cây.', { max: MAX_NODES.toLocaleString(locale()) }))
  }
}

export function xmlToTree(doc: XMLDocument): TreeNode {
  let count = 0
  const walk = (node: Node): TreeNode | null => {
    if (++count > MAX_NODES) throw new TreeTooLargeError()
    switch (node.nodeType) {
      case Node.ELEMENT_NODE: {
        const el = node as Element
        const children: TreeNode[] = []
        for (const child of el.childNodes) {
          const sub = walk(child)
          if (sub) children.push(sub)
        }
        return {
          kind: 'element',
          name: el.nodeName,
          attrs: [...el.attributes].map((a): [string, string] => [a.name, a.value]),
          children,
        }
      }
      case Node.TEXT_NODE: {
        const text = node.nodeValue ?? ''
        return text.trim() === '' ? null : { kind: 'text', value: text.trim() }
      }
      case Node.CDATA_SECTION_NODE:
        return { kind: 'cdata', value: node.nodeValue ?? '' }
      case Node.COMMENT_NODE:
        return { kind: 'comment', value: node.nodeValue ?? '' }
      case Node.PROCESSING_INSTRUCTION_NODE:
        return { kind: 'pi', value: `${node.nodeName} ${node.nodeValue ?? ''}`.trim() }
      default:
        return null
    }
  }
  const tops: TreeNode[] = []
  for (const child of doc.childNodes) {
    const top = walk(child)
    if (top) tops.push(top)
  }
  return tops.length === 1 ? tops[0] : { kind: 'array', name: t('tài liệu'), children: tops }
}

export function valueToTree(value: unknown, name?: string): TreeNode {
  let count = 0
  const walk = (v: unknown, key?: string): TreeNode => {
    if (++count > MAX_NODES) throw new TreeTooLargeError()
    if (v === null || v === undefined) return { kind: 'null', name: key, value: 'null' }
    if (Array.isArray(v)) return { kind: 'array', name: key, children: v.map((x, i) => walk(x, String(i))) }
    if (v instanceof Date) return { kind: 'string', name: key, value: v.toISOString() }
    if (typeof v === 'object') {
      return { kind: 'object', name: key, children: Object.entries(v).map(([k, x]) => walk(x, k)) }
    }
    if (typeof v === 'string') return { kind: 'string', name: key, value: v }
    if (typeof v === 'number' || typeof v === 'bigint') return { kind: 'number', name: key, value: String(v) }
    return { kind: 'boolean', name: key, value: String(v) }
  }
  return walk(value, name)
}
