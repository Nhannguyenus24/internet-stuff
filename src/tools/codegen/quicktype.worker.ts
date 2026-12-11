import { InputData, jsonInputForTargetLanguage, quicktype } from 'quicktype-core'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import type { GenerateRequest, GenerateResult } from './languages.ts'

const ctx = self as unknown as Worker

/** Vị trí (dòng, cột) của lỗi JSON.parse nếu trình duyệt có báo "position N". */
function jsonErrorPosition(source: string, message: string): { line?: number; column?: number } {
  const m = /position (\d+)/.exec(message)
  if (!m) return {}
  const before = source.slice(0, Number(m[1]))
  const line = before.split('\n').length
  return { line, column: before.length - before.lastIndexOf('\n') }
}

/** XML → JSON: thuộc tính và thẻ con thành trường; thẻ lặp lại thành mảng; bỏ lớp thẻ gốc. */
function xmlToJson(source: string): { ok: true; json: string } | Extract<GenerateResult, { ok: false }> {
  const valid = XMLValidator.validate(source)
  if (valid !== true) {
    return { ok: false, message: `XML không hợp lệ: ${valid.err.msg}`, line: valid.err.line, column: valid.err.col }
  }
  const parsed: unknown = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    textNodeName: 'text',
    ignoreDeclaration: true,
    ignorePiTags: true,
    parseTagValue: true,
    parseAttributeValue: true,
  }).parse(source)
  let value = parsed
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value)
    if (keys.length === 1) value = (value as Record<string, unknown>)[keys[0]]
  }
  if (value === '' || value === undefined) return { ok: false, message: 'XML không có dữ liệu để suy ra kiểu.' }
  return { ok: true, json: JSON.stringify(value) }
}

async function generate(req: GenerateRequest): Promise<GenerateResult> {
  let json = req.source
  if (req.format === 'xml') {
    const converted = xmlToJson(req.source)
    if (!converted.ok) return converted
    json = converted.json
  } else {
    try {
      JSON.parse(json)
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return { ok: false, message: `JSON không hợp lệ: ${message}`, ...jsonErrorPosition(json, message) }
    }
  }

  // Tên ngôn ngữ và tuỳ chọn đến từ danh sách cố định trong languages.ts
  const lang = req.lang as Parameters<typeof jsonInputForTargetLanguage>[0]
  const jsonInput = jsonInputForTargetLanguage(lang)
  await jsonInput.addSource({ name: req.typeName, samples: [json] })
  const inputData = new InputData()
  inputData.addInput(jsonInput)

  const infer = req.inferSpecial
  const result = await quicktype({
    inputData,
    lang,
    rendererOptions: req.rendererOptions,
    inferEnums: infer,
    inferDateTimes: infer,
    inferUuids: infer,
    inferIntegerStrings: infer,
    inferBooleanStrings: infer,
    inferMaps: infer,
  } as unknown as Parameters<typeof quicktype>[0])
  return { ok: true, code: result.lines.join('\n') }
}

ctx.onmessage = async (ev: MessageEvent<GenerateRequest & { id: number }>) => {
  let result: GenerateResult
  try {
    result = await generate(ev.data)
  } catch (e) {
    result = { ok: false, message: `Không sinh được mã: ${e instanceof Error ? e.message : String(e)}` }
  }
  ctx.postMessage({ id: ev.data.id, result })
}
