import assert from 'node:assert/strict'
import { test } from 'node:test'
import { load } from './load.mjs'

const calc = await load('/src/tools/everyday/calc.ts')
const { num } = await load('/src/tools/finance/money.ts')
const { defaultVat } = await load('/src/tools/vn-calc/tariffs.ts')
const { observancesOn } = await load('/src/tools/datetime-extra/holidays.ts')
const { solarToLunar } = await load('/src/tools/datetime-extra/lunar.ts')
const { videoFilters } = await load('/src/tools/media-more/speed.ts')
const { sniffImage } = await load('/src/tools/image/sniff.ts')
const { flipAxis } = await load('/src/tools/image/util.ts')
const { encodeShare, decodeShare } = await load('/src/tools/json/share.ts')

test('chia tiền nhóm: ai chuyển cho ai', () => {
  const r = calc.settle(
    ['A', 'B', 'C'],
    [
      { amount: 300000, payer: 'A', sharers: ['A', 'B', 'C'] },
      { amount: 100000, payer: 'B', sharers: ['B', 'C'] },
    ],
    0,
  )
  assert.deepEqual(r.transfers, [
    { from: 'C', to: 'A', amount: 150000 },
    { from: 'B', to: 'A', amount: 50000 },
  ])
})

test('chia tiền nhóm: luôn hết nợ và ít hơn số người lượt chuyển', () => {
  // Số giả ngẫu nhiên có hạt cố định để lần nào chạy cũng như nhau
  let seed = 42
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 1000; k++) {
    const people = Array.from({ length: 2 + (k % 7) }, (_, i) => `p${i}`)
    const expenses = Array.from({ length: 1 + (k % 9) }, () => ({
      amount: Math.ceil(rand() * 1e6),
      payer: people[Math.floor(rand() * people.length)],
      sharers: people.filter(() => rand() < 0.6),
    }))
    const r = calc.settle(people, expenses, 0)
    assert.ok(r.transfers.length < people.length)
    const left = Object.fromEntries(r.people.map((p) => [p.name, p.paid - p.share]))
    for (const x of r.transfers) {
      left[x.from] += x.amount
      left[x.to] -= x.amount
    }
    assert.ok(Object.values(left).every((v) => v === 0))
  }
})

test('giá bán đạt đúng mức lãi, và báo sai khi không thể đạt', () => {
  const price = calc.priceFor(80000, 20, 10, 5000)
  assert.ok(Math.abs(calc.profitOf(80000, price, 10, 5000).margin - 20) < 1e-9)
  assert.ok(Number.isNaN(calc.priceFor(1, 60, 40, 0)))
})

test('ô tiền: 850.000 là tám trăm năm mươi nghìn, 0.125 vẫn là số lẻ', () => {
  for (const [text, want] of [['850.000', 850000], ['1.200.000', 1200000], ['0.125', 0.125], ['12,5', 12.5]]) {
    assert.equal(num(text), want, text)
  }
})

test('VAT chọn sẵn đổi từ 8% sang 10% sau 31/12/2026', () => {
  assert.equal(defaultVat('2026-12-31'), 8)
  assert.equal(defaultVat('2027-01-01'), 10)
})

test('lễ Giáng sinh là ngày 25/12', () => {
  const on = (d) => observancesOn({ y: 2026, m: 12, d }, solarToLunar(d, 12, 2026)).map((o) => o.name)
  assert.deepEqual(on(24), [])
  assert.deepEqual(on(25), ['Lễ Giáng sinh'])
})

test('video: xoay trước rồi mới lật (bản xem trước dựa vào thứ tự này)', () => {
  const o = { speed: 1, rotate: 90, flipH: true, flipV: false, mute: false }
  assert.deepEqual(videoFilters(o, 25), ['transpose=clock', 'hflip'])
})

test('ảnh: trục lật trên màn hình đổi chỗ khi xoay 90° hoặc 270°', () => {
  for (const angle of [90, 270]) {
    assert.equal(flipAxis(angle, 'h'), 'flipV')
    assert.equal(flipAxis(angle, 'v'), 'flipH')
  }
  for (const angle of [0, 180]) {
    assert.equal(flipAxis(angle, 'h'), 'flipH')
    assert.equal(flipAxis(angle, 'v'), 'flipV')
  }
})

test('link chia sẻ JSON nén rồi mở lại đúng nguyên văn', async () => {
  const text = '{"tên":"Nguyễn ✓","n":[1,2,3]}'
  const data = await encodeShare(text)
  assert.match(data, /^[\w-]+$/)
  assert.equal(await decodeShare(data), text)
})

test('nhận dạng SVG, kể cả khi có chú thích và DOCTYPE, không treo với file ác ý', { timeout: 5000 }, () => {
  const sniff = (text) => sniffImage(new TextEncoder().encode(text))?.ext
  assert.equal(sniff('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'svg')
  assert.equal(sniff('\ufeff<?xml version="1.0"?>\n<!-- a --><!-- b -->\n<!DOCTYPE svg PUBLIC "x" "y">\n<svg>'), 'svg')
  assert.equal(sniff('<html><svg>'), undefined)
  assert.equal(sniff('<!-- chưa đóng'), undefined)
  // Biểu thức chính quy cũ chạy gần như vô tận với chuỗi này
  assert.equal(sniff(`<!--${'--><!--'.repeat(290)}`), undefined)
})
