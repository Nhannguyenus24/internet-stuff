#!/usr/bin/env node
// Deploy TAY lên Cloudflare Pages — chỉ dùng khi pipeline GitHub Actions (.github/workflows/deploy.yml) không chạy được.
// Bình thường chỉ cần push lên main: pipeline tự build, deploy và gắn tag.
//
//   npm run deploy                  tự chọn mức tăng từ các commit kể từ tag gần nhất (như pipeline)
//   npm run deploy -- --major       thay đổi rất lớn                    1.4.2 → 2.0.0
//   npm run deploy -- --minor       thêm / xoá / sửa tính năng          1.4.2 → 1.5.0
//   npm run deploy -- --patch       thay đổi nhỏ                        1.4.2 → 1.4.3
//   thêm --dry-run                  chỉ build với phiên bản mới, không deploy
//
// Phiên bản tính từ git tag vX.Y.Z gần nhất (scripts/version.mjs). Deploy thành công thì gắn tag trên máy;
// nhớ `git push origin vX.Y.Z` để pipeline lần sau tính tiếp từ đó.
import { spawnSync } from 'node:child_process'
import { nextVersion } from './version.mjs'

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

function run(cmd, args, env = {}) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) {
    console.error(`\n✗ "${cmd} ${args[0]}" lỗi (mã ${r.status}). Không gắn tag.`)
    process.exit(r.status ?? 1)
  }
}

const { previous, level, version: next } = nextVersion(levels[0] ?? 'auto')
console.log(`Phiên bản (${level}): ${previous ?? '(chưa có tag)'} → v${next}${dryRun ? ' (thử, không deploy)' : ''}`)

run('npm', ['run', 'build'], { APP_VERSION: next })
if (dryRun) {
  console.log(`\n✓ Đã build v${next} vào dist/. Không deploy, không gắn tag.`)
  process.exit(0)
}

run('npx', [
  'wrangler', 'pages', 'deploy', 'dist',
  `--project-name=${PROJECT}`,
  `--branch=${BRANCH}`,
  `--commit-message=v${next}`,
  '--commit-dirty=true',
], { WRANGLER_HIDE_BANNER: 'true' })

run('git', ['tag', '-a', `v${next}`, '-m', `v${next} (${level}, deploy tay)`])
console.log(`\n✓ Đã deploy v${next} lên production và gắn tag v${next} trên máy.`)
console.log(`  Đẩy tag lên GitHub: git push origin v${next}`)
