import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bump, levelFromMessages } from '../scripts/version.mjs'

test('mức tăng phiên bản đọc từ dòng tiêu đề commit', () => {
  assert.equal(levelFromMessages(['Sửa lỗi nhỏ']), 'patch')
  assert.equal(levelFromMessages(['Sửa lỗi', 'Thêm công cụ [minor]']), 'minor')
  assert.equal(levelFromMessages(['feat(pdf): tách trang']), 'minor')
  assert.equal(levelFromMessages(['feat!: đổi địa chỉ']), 'major')
  assert.equal(levelFromMessages(['Sửa lỗi\n\nnhắc tới [major] trong thân']), 'patch')
})

test('tăng số phiên bản', () => {
  assert.equal(bump('2.13.4', 'patch'), '2.13.5')
  assert.equal(bump('2.13.4', 'minor'), '2.14.0')
  assert.equal(bump('2.13.4', 'major'), '3.0.0')
})
