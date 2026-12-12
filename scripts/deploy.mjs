#!/usr/bin/env node
// Deploy lên Cloudflare Pages, mỗi lần tăng phiên bản theo semver MAJOR.MINOR.PATCH:
//
//   npm run deploy -- --major   thay đổi rất lớn (làm lại giao diện, đổi cấu trúc URL…)  1.4.2 → 2.0.0
//   npm run deploy -- --minor   thêm / xoá / sửa tính năng                               1.4.2 → 1.5.0
//   npm run deploy -- --patch   thay đổi nhỏ (sửa lỗi, chỉnh chữ, màu…) — mặc định        1.4.2 → 1.4.3
//   thêm --dry-run              chỉ build với phiên bản mới, không deploy, không đổi package.json
//
// Phiên bản mới chỉ được ghi vào package.json khi deploy THÀNH CÔNG, nên lần deploy lỗi không làm nhảy số.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'

const PROJECT = 'internet-stuff'
const BRANCH = 'main'
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const levels = ['major', 'minor', 'patch'].filter((l) => args.includes(`--${l}`))
const unknown = args.filter((a) => !['--dry-run', '--major', '--minor', '--patch'].includes(a))
if (levels.length > 1 || unknown.length > 0) {
  console.error('Dùng: npm run deploy -- [--major | --minor | --patch] [--dry-run]')
  process.exit(2)
}
const level = levels[0] ?? 'patch'

function bump(version, kind) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!m) throw new Error(`"version" trong package.json không đúng dạng x.y.z: ${version}`)
  const [major, minor, patch] = m.slice(1).map(Number)
  if (kind === 'major') return `${major + 1}.0.0`
  if (kind === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

function run(cmd, args, env = {}) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) {
    console.error(`\n✗ "${cmd} ${args[0]}" lỗi (mã ${r.status}). Phiên bản giữ nguyên.`)
    process.exit(r.status ?? 1)
  }
}

/** Ghi "version" vào package.json và hai chỗ tương ứng trong package-lock.json. */
function writeVersion(next) {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  pkg.version = next
  fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n')
  if (fs.existsSync('package-lock.json')) {
    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'))
    lock.version = next
    if (lock.packages?.['']) lock.packages[''].version = next
    fs.writeFileSync('package-lock.json', JSON.stringify(lock, null, 2) + '\n')
  }
}

const current = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const next = bump(current, level)
console.log(`Phiên bản (${level}): ${current} → ${next}${dryRun ? ' (thử, không deploy)' : ''}`)

run('npm', ['run', 'build'], { APP_VERSION: next })
if (dryRun) {
  console.log(`\n✓ Đã build v${next} vào dist/. Không deploy, package.json giữ ${current}.`)
  process.exit(0)
}

run('npx', [
  'wrangler', 'pages', 'deploy', 'dist',
  `--project-name=${PROJECT}`,
  `--branch=${BRANCH}`,
  `--commit-message=v${next}`,
  '--commit-dirty=true',
], { WRANGLER_HIDE_BANNER: 'true' })

writeVersion(next)
console.log(`\n✓ Đã deploy v${next} lên production. package.json đã cập nhật ${current} → ${next}.`)
