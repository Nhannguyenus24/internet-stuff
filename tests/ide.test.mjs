import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from './load.mjs'

const { downloadName } = await load('/src/tools/ide/runner.ts')

test('IDE download: keep alternative extensions of the selected language', () => {
  for (const [name, lang] of [
    ['util.h', 'c'],
    ['a.mjs', 'js'],
    ['a.cjs', 'js'],
    ['x.hpp', 'cpp'],
    ['x.cc', 'cpp'],
    ['x.cxx', 'cpp'],
    ['module.mts', 'ts'],
    ['script.bash', 'bash'],
    ['util.H', 'c'],
    ['a.MJS', 'js'],
  ]) {
    assert.equal(downloadName(name, lang), name, name)
  }
})

test('IDE download: retain the default extension and add it when needed', () => {
  assert.equal(downloadName('main.c', 'c'), 'main.c')
  assert.equal(downloadName('main.PY', 'python'), 'main.PY')
  assert.equal(downloadName('main', 'python'), 'main.py')
  assert.equal(downloadName('source.unknown', 'cpp'), 'source.unknown.cpp')
  assert.equal(downloadName('main.js', 'ts'), 'main.js.ts')
  assert.equal(downloadName('notes.txt', null), 'notes.txt')
})
