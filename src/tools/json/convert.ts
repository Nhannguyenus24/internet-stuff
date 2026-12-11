import { XMLBuilder } from 'fast-xml-parser'
import { stringify as yamlStringify } from 'yaml'

export type ConvertTarget = 'xml' | 'csv' | 'tsv' | 'yaml'

export const TARGETS: { id: ConvertTarget; label: string; ext: string; mime: string }[] = [
  { id: 'xml', label: 'XML', ext: 'xml', mime: 'application/xml' },
  { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv' },
  { id: 'tsv', label: 'TSV', ext: 'tsv', mime: 'text/tab-separated-values' },
  { id: 'yaml', label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
]

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Tên thẻ XML hợp lệ: bắt đầu bằng chữ/_ và không chứa ký tự lạ. */
export function xmlName(key: string): string {
  let name = key.replace(/[^\p{L}\p{N}_.-]/gu, '_')
  if (name === '' || !/^[\p{L}_]/u.test(name) || /^xml/i.test(name)) name = `_${name}`
  return name
}

function xmlSafe(value: unknown): unknown {
  if (Array.isArray(value)) {
    // mảng lồng mảng không biểu diễn được bằng thẻ lặp → bọc thêm <item>
    return value.map((v) => (Array.isArray(v) ? { item: xmlSafe(v) } : xmlSafe(v)))
  }
  if (isObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      let name = xmlName(k)
      while (name in out) name += '_'
      out[name] = xmlSafe(v)
    }
    return out
  }
  if (value === null) return ''
  return value
}

export function jsonToXml(value: unknown, indent: string): string {
  const keys = isObject(value) ? Object.keys(value) : []
  // Một khoá gốc duy nhất chứa đối tượng → dùng luôn làm thẻ gốc; còn lại bọc trong <root>
  const single = keys.length === 1 && isObject((value as Record<string, unknown>)[keys[0]])
  const doc = single ? xmlSafe(value) : { root: Array.isArray(value) ? { item: xmlSafe(value) } : xmlSafe(value) }
  const builder = new XMLBuilder({
    format: true,
    indentBy: indent === '' ? '  ' : indent,
    ignoreAttributes: true,
    suppressEmptyNode: false,
    processEntities: true,
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n${String(builder.build(doc)).trimEnd()}\n`
}

export function jsonToYaml(value: unknown, indent: string): string {
  const width = indent === '\t' || indent === '' ? 2 : indent.length
  return yamlStringify(value, { indent: width, lineWidth: 0 })
}

/** Trải đối tượng lồng nhau thành các cột kiểu a.b.c; mảng giữ nguyên dạng JSON trong ô. */
function flatten(value: unknown, prefix: string, out: Record<string, string>) {
  if (isObject(value)) {
    const entries = Object.entries(value)
    if (entries.length === 0 && prefix) out[prefix] = '{}'
    for (const [k, v] of entries) flatten(v, prefix ? `${prefix}.${k}` : k, out)
  } else if (Array.isArray(value)) {
    out[prefix] = JSON.stringify(value)
  } else {
    out[prefix] = value === null || value === undefined ? '' : String(value)
  }
}

function cell(text: string, delimiter: string): string {
  return text.includes(delimiter) || /["\n\r]/.test(text) || /^\s|\s$/.test(text)
    ? `"${text.replace(/"/g, '""')}"`
    : text
}

export function jsonToTable(value: unknown): { header: string[]; rows: string[][] } {
  const list = Array.isArray(value) ? value : [value]
  const records = list.map((item) => {
    const rec: Record<string, string> = {}
    if (isObject(item)) flatten(item, '', rec)
    else rec.value = Array.isArray(item) ? JSON.stringify(item) : item === null ? '' : String(item)
    return rec
  })
  const header: string[] = []
  const seen = new Set<string>()
  for (const rec of records) {
    for (const k of Object.keys(rec)) {
      if (!seen.has(k)) {
        seen.add(k)
        header.push(k)
      }
    }
  }
  return { header, rows: records.map((rec) => header.map((h) => rec[h] ?? '')) }
}

export function jsonToDelimited(value: unknown, delimiter: string): string {
  const { header, rows } = jsonToTable(value)
  return [header, ...rows].map((r) => r.map((c) => cell(c, delimiter)).join(delimiter)).join('\r\n') + '\r\n'
}

export function convert(value: unknown, target: ConvertTarget, indent: string): string {
  switch (target) {
    case 'xml':
      return jsonToXml(value, indent)
    case 'yaml':
      return jsonToYaml(value, indent)
    case 'csv':
      return jsonToDelimited(value, ',')
    case 'tsv':
      return jsonToDelimited(value, '\t')
  }
}
