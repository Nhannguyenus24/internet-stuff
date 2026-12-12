#!/usr/bin/env node
// Tính phiên bản app từ git tag (nguồn sự thật duy nhất) — dùng chung cho pipeline CI và `npm run deploy`.
//
//   node scripts/version.mjs                 in phiên bản kế tiếp (tự chọn mức tăng từ các commit mới)
//   node scripts/version.mjs --level minor   ép mức tăng: auto | major | minor | patch
//   node scripts/version.mjs --github        ghi thêm "version=…", "level=…", "tag=…" vào $GITHUB_OUTPUT
//
// Mức tăng tự động — lấy mức CAO NHẤT trong các commit kể từ tag gần nhất (chỉ đọc dòng tiêu đề commit):
//   major  tiêu đề có [major] hoặc kiểu conventional có "!" (vd. "feat!: …"), hoặc một dòng "BREAKING CHANGE: …"
//   minor  tiêu đề có [minor], hoặc bắt đầu bằng "feat:" / "feat(…):"
//   patch  mọi trường hợp còn lại (có thể ghi rõ [patch])
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const LEVELS = ['patch', 'minor', 'major']

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

/** Tag phiên bản gần nhất dạng vX.Y.Z (theo semver, không theo ngày), hoặc null. */
export function latestTag() {
  let tags = []
  try {
    tags = git('tag', '--list', 'v*').split('\n')
  } catch {
    return null
  }
  const parsed = tags
    .map((t) => /^v(\d+)\.(\d+)\.(\d+)$/.exec(t.trim()))
    .filter(Boolean)
    .map((m) => ({ tag: m[0], v: m.slice(1).map(Number) }))
    .sort((a, b) => a.v[0] - b.v[0] || a.v[1] - b.v[1] || a.v[2] - b.v[2])
  return parsed.at(-1)?.tag ?? null
}

export function bump(version, level) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!m) throw new Error(`Phiên bản không đúng dạng x.y.z: ${version}`)
  const [major, minor, patch] = m.slice(1).map(Number)
  if (level === 'major') return `${major + 1}.0.0`
  if (level === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

/**
 * Mức tăng suy ra từ các commit. Dấu [major]/[minor]/[patch] và tiền tố conventional chỉ được đọc ở DÒNG TIÊU ĐỀ,
 * để phần thân commit có thể nhắc tới chúng (vd. khi giải thích quy tắc) mà không bị hiểu nhầm.
 * "BREAKING CHANGE:" chỉ tính khi đứng đầu một dòng (footer theo chuẩn conventional commits).
 */
export function levelFromMessages(messages) {
  const subjects = messages.map((m) => m.split('\n')[0])
  if (
    subjects.some((s) => /\[major\]/i.test(s) || /^\w+(\([^)]*\))?!:/.test(s)) ||
    messages.some((m) => /^BREAKING[ -]CHANGE:/m.test(m))
  )
    return 'major'
  if (subjects.some((s) => /\[minor\]/i.test(s) || /^feat(\([^)]*\))?:/i.test(s))) return 'minor'
  return 'patch'
}

/** Các commit kể từ `tag` (hoặc toàn bộ lịch sử nếu chưa có tag). */
export function commitsSince(tag) {
  const range = tag ? [`${tag}..HEAD`] : ['HEAD']
  const out = git('log', '--format=%B%x1e', ...range)
  return out
    .split('\x1e')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function nextVersion(forced = 'auto') {
  const tag = latestTag()
  const base = tag ? tag.slice(1) : JSON.parse(fs.readFileSync('package.json', 'utf8')).version
  const commits = commitsSince(tag)
  const level = forced && forced !== 'auto' ? forced : levelFromMessages(commits)
  if (!LEVELS.includes(level)) throw new Error(`Mức tăng không hợp lệ: ${level} (auto | major | minor | patch)`)
  return { previous: tag, base, level, version: bump(base, level), commits: commits.length }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2)
  const i = args.indexOf('--level')
  const forced = i >= 0 ? args[i + 1] : 'auto'
  const r = nextVersion(forced)
  console.error(
    `Tag trước: ${r.previous ?? '(chưa có)'} · ${r.commits} commit mới · mức ${r.level} → v${r.version}`,
  )
  console.log(r.version)
  if (args.includes('--github') && process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${r.version}\nlevel=${r.level}\ntag=v${r.version}\n`)
  }
}
