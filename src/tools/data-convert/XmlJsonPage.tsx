import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser'
import TransformPage, { type TransformMode } from '../encode/TransformPage.tsx'

const ATTR = '@_'

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<thu_vien ten="Thư viện Hà Nội">
  <sach id="1" con_hang="true">
    <ten>Dế Mèn phiêu lưu ký</ten>
    <tac_gia>Tô Hoài</tac_gia>
    <gia don_vi="VND">45000</gia>
  </sach>
  <sach id="2" con_hang="false">
    <ten>Số đỏ &amp; những truyện khác</ten>
    <tac_gia>Vũ Trọng Phụng</tac_gia>
    <gia don_vi="VND">60000</gia>
  </sach>
</thu_vien>`

const SAMPLE_JSON = `{
  "thu_vien": {
    "@_ten": "Thư viện Hà Nội",
    "sach": [
      { "@_id": 1, "ten": "Dế Mèn phiêu lưu ký", "gia": { "#text": 45000, "@_don_vi": "VND" } },
      { "@_id": 2, "ten": "Số đỏ & những truyện khác", "gia": { "#text": 60000, "@_don_vi": "VND" } }
    ]
  }
}`

function xmlToJson(input: string, typed: boolean): string {
  const valid = XMLValidator.validate(input)
  if (valid !== true) {
    const { msg, line, col } = valid.err
    throw new Error(`XML không hợp lệ (dòng ${line}, cột ${col}): ${msg}`)
  }
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: ATTR,
    parseTagValue: typed,
    parseAttributeValue: typed,
    ignoreDeclaration: true,
    ignorePiTags: true,
  })
  return JSON.stringify(parser.parse(input), null, 2)
}

function jsonToXml(input: string): string {
  let value: unknown
  try {
    value = JSON.parse(input)
  } catch (e) {
    throw new Error(`JSON không hợp lệ: ${e instanceof Error ? e.message : e}`, { cause: e })
  }
  // XML cần đúng một phần tử gốc
  const isObject = typeof value === 'object' && value !== null && !Array.isArray(value)
  const elementKeys = isObject ? Object.keys(value as object).filter((k) => !k.startsWith(ATTR) && k !== '#text') : []
  const single =
    isObject &&
    elementKeys.length === 1 &&
    Object.keys(value as object).length === 1 &&
    !Array.isArray((value as Record<string, unknown>)[elementKeys[0]])
  const rooted = single ? value : { root: Array.isArray(value) ? { item: value } : value }
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    attributeNamePrefix: ATTR,
    format: true,
    indentBy: '  ',
    suppressEmptyNode: true,
    suppressBooleanAttributes: false,
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(rooted)}`
}

export default function XmlJsonPage() {
  const [typed, setTyped] = useState(true)
  const modes: TransformMode[] = [
    {
      id: 'xml-json',
      label: 'XML → JSON',
      inputLabel: 'XML',
      outputLabel: 'JSON',
      sample: SAMPLE_XML,
      reverse: 'json-xml',
      accept: '.xml,text/xml,application/xml,text/plain',
      download: { name: 'du-lieu.json', mime: 'application/json;charset=utf-8' },
      noWrap: true,
      run: (s) => xmlToJson(s, typed),
    },
    {
      id: 'json-xml',
      label: 'JSON → XML',
      inputLabel: 'JSON',
      outputLabel: 'XML',
      sample: SAMPLE_JSON,
      reverse: 'xml-json',
      accept: '.json,application/json,text/plain',
      download: { name: 'du-lieu.xml', mime: 'application/xml;charset=utf-8' },
      noWrap: true,
      run: jsonToXml,
    },
  ]
  return (
    <TransformPage
      title="XML ↔ JSON"
      description="Chuyển XML thành JSON và ngược lại, giữ nguyên thuộc tính của thẻ."
      modes={modes}
      options={(modeId) => (
        <Stack spacing={1}>
          {modeId === 'xml-json' && (
            <FormControlLabel
              control={<Switch checked={typed} onChange={(e) => setTyped(e.target.checked)} />}
              label="Tự nhận số và true/false (tắt để giữ mọi giá trị là chuỗi)"
            />
          )}
          <Typography variant="body2" color="text.secondary">
            Thuộc tính của thẻ nằm ở khoá có tiền tố <code>@_</code>; chữ bên trong thẻ có thuộc tính nằm ở{' '}
            <code>#text</code>.
            {modeId === 'json-xml' && ' JSON không có đúng một khoá gốc sẽ được bọc trong thẻ <root>.'}
          </Typography>
        </Stack>
      )}
    />
  )
}
