import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from './load.mjs'

const { advancePomodoro } = await load('/src/tools/timer/pomodoro.ts')

test('bỏ qua phiên tập trung đầu tiên: nghỉ ngắn, vẫn chưa xong phiên nào', () => {
  assert.deepEqual(advancePomodoro('work', 0, 4, false), { next: 'short', done: 0 })
  assert.deepEqual(advancePomodoro('work', 0, 1, false), { next: 'short', done: 0 })
})

test('bỏ qua phiên tập trung không kích hoạt hoặc lặp lại nghỉ dài', () => {
  for (const done of [3, 4, 8]) {
    assert.deepEqual(advancePomodoro('work', done, 4, false), { next: 'short', done })
  }
})

test('chỉ phiên tập trung hết giờ mới được đếm và kích hoạt nghỉ dài theo cài đặt', () => {
  assert.deepEqual(advancePomodoro('work', 0, 4, true), { next: 'short', done: 1 })
  assert.deepEqual(advancePomodoro('work', 3, 4, true), { next: 'long', done: 4 })
  assert.deepEqual(advancePomodoro('work', 4, 4, true), { next: 'short', done: 5 })
  assert.deepEqual(advancePomodoro('work', 7, 4, true), { next: 'long', done: 8 })
  assert.deepEqual(advancePomodoro('work', 0, 1, true), { next: 'long', done: 1 })
  assert.deepEqual(advancePomodoro('work', 1, 2, true), { next: 'long', done: 2 })
})

test('hết giờ hoặc bỏ qua giờ nghỉ đều quay lại tập trung mà không tăng số phiên', () => {
  for (const phase of ['short', 'long']) {
    for (const finished of [false, true]) {
      assert.deepEqual(advancePomodoro(phase, 4, 4, finished), { next: 'work', done: 4 })
    }
  }
})
