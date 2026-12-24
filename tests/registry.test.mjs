// Quy ước khi thêm công cụ: id/đường dẫn không trùng và có tài liệu trong docs/tools.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { load } from './load.mjs'

const { tools } = await load('/src/tools/registry.tsx')
const { CATEGORY_IDS } = await load('/src/tools/types.ts')

const repeated = (list) => list.filter((x, i) => list.indexOf(x) !== i)

test('mỗi công cụ có đường dẫn và id riêng', () => {
  assert.deepEqual(repeated(tools.map((x) => x.path)), [])
  assert.deepEqual(repeated(tools.map((x) => x.id)), [])
  for (const x of tools) assert.match(x.path, /^(\/[a-z0-9-]+)+$/)
})

test('README và mục lục tài liệu ghi đúng số công cụ', () => {
  assert.ok(fs.readFileSync('README.md', 'utf8').includes(`**${tools.length} everyday tools`), `README.md: cần ghi ${tools.length}`)
  assert.ok(fs.readFileSync('docs/tools/README.md', 'utf8').includes(`\n${tools.length} công cụ`), `docs/tools/README.md: cần ghi ${tools.length}`)
})

for (const [category, id] of Object.entries(CATEGORY_IDS)) {
  test(`docs/tools/${id}.md khớp với nhóm ${category}`, () => {
    const md = fs.readFileSync(`docs/tools/${id}.md`, 'utf8')
    const documented = [...md.matchAll(/^## (.+)\n\n`([^`]+)` · (?:🔒|🌐)/gm)].map((m) => `${m[2]} ${m[1]}`)
    const declared = tools.filter((x) => x.category === category).map((x) => `${x.path} ${x.name}`)
    assert.deepEqual(documented.sort(), declared.sort())
    assert.equal(md.match(/^## /gm).length, declared.length, 'có mục ## không đúng mẫu')
  })
}
