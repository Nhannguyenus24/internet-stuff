#!/usr/bin/env node
// Cloudflare Pages chỉ nhận file tối đa 25 MiB; lõi FFmpeg (WASM) nặng ~31 MiB.
// Chạy sau `vite build`: cắt mọi file quá giới hạn trong dist/assets thành <tên>.part0, .part1, … và ghi số phần vào
// <tên>.parts. Lúc chạy, src/lib/assets.ts ghép các phần lại thành một Blob. File gốc bị xoá khỏi dist.
import fs from 'node:fs'
import path from 'node:path'

const DIR = path.resolve(process.argv[2] ?? 'dist', 'assets')
const LIMIT = 24 * 1024 * 1024
const PART = 20 * 1024 * 1024

for (const name of fs.readdirSync(DIR)) {
  const file = path.join(DIR, name)
  const { size } = fs.statSync(file)
  if (size <= LIMIT) continue
  const data = fs.readFileSync(file)
  const count = Math.ceil(size / PART)
  for (let i = 0; i < count; i++) fs.writeFileSync(`${file}.part${i}`, data.subarray(i * PART, (i + 1) * PART))
  fs.writeFileSync(`${file}.parts`, String(count))
  fs.rmSync(file)
  console.log(`split-assets: ${name} (${(size / 1048576).toFixed(1)} MiB) → ${count} phần`)
}
