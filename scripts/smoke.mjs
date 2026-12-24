#!/usr/bin/env node
// Mở từng trang công cụ của bản build trong Chrome thật, chặn hết mạng ngoài, và báo lỗi nếu trang hỏng.
//
//   npm run build && npm run smoke            mọi trang, tiếng Việt
//   npm run smoke -- --lang ar                ngôn ngữ khác
//   npm run smoke -- /pdf/merge /math/gpa     chỉ vài trang
//
// Một trang bị coi là hỏng khi: không hiện <h1>, hiện trang "không tìm thấy", hoặc có lỗi JavaScript không được bắt.
// Chrome tìm theo CHROME_PATH, rồi các vị trí quen thuộc. Không cần thư viện nào: nói chuyện thẳng qua giao thức DevTools.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { preview } from 'vite'

const args = process.argv.slice(2)
const at = args.indexOf('--lang')
const lang = at >= 0 ? args.splice(at, 2)[1] : 'vi'
const TABS = 4
const TIMEOUT = 30_000

const chrome = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => p && fs.existsSync(p))
if (!chrome) throw new Error('Không tìm thấy Chrome. Đặt biến CHROME_PATH.')
if (!fs.existsSync('dist/tools.json')) throw new Error('Chưa có dist/. Chạy `npm run build` trước.')

const toolPaths = JSON.parse(fs.readFileSync('dist/tools.json', 'utf8'))
const all = ['/', ...(Array.isArray(toolPaths) ? toolPaths : toolPaths.tools).map((x) => x.path)]
const queue = args.length ? args : all
const total = queue.length

const web = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' })
const origin = `http://127.0.0.1:${web.httpServer.address().port}`
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-'))
const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    // Máy chủ CI không cho Chrome dùng sandbox; chỉ mở trang của chính bản build này
    ...(process.env.CI ? ['--no-sandbox'] : []),
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
const debugPort = await new Promise((resolve, reject) => {
  let log = ''
  browser.stderr.on('data', (d) => {
    log += d
    const m = /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)
    if (m) resolve(m[1])
  })
  browser.on('exit', (code) => reject(new Error(`Chrome thoát sớm (${code})\n${log}`)))
})

async function openTab() {
  const info = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(info.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const waiting = new Map()
  const tab = { errors: [] }
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails
      tab.errors.push((d.exception?.description ?? d.text).split('\n').slice(0, 3).join(' '))
    }
    waiting.get(m.id)?.(m.result)
    waiting.delete(m.id)
  }
  tab.send = (method, params = {}) =>
    new Promise((r) => {
      waiting.set(++id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  await tab.send('Runtime.enable')
  await tab.send('Page.enable')
  return tab
}

const STATE = `(() => {
  const app = document.querySelector('#root main')
  return JSON.stringify({ path: location.pathname, h1: app?.querySelector('h1')?.textContent ?? '', robots: document.querySelector('meta[name=robots]')?.content ?? '' })
})()`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function check(tab, route) {
  const target = `/${lang}${route}`
  await tab.send('Page.navigate', { url: 'about:blank' })
  tab.errors.length = 0
  await tab.send('Page.navigate', { url: origin + target })
  const end = Date.now() + TIMEOUT
  let state = { path: '', h1: '', robots: '' }
  while (Date.now() < end) {
    await sleep(100)
    const r = await tab.send('Runtime.evaluate', { expression: STATE })
    if (r?.result?.value) state = JSON.parse(r.result.value)
    if (state.path.startsWith(target.replace(/\/$/, '')) && state.h1) break
  }
  await sleep(300) // chờ các effect sau lần vẽ đầu
  if (!state.h1) return [`không hiện nội dung sau ${TIMEOUT / 1000} giây`, ...tab.errors]
  if (/noindex/.test(state.robots)) return ['hiện trang "không tìm thấy"', ...tab.errors]
  return [...tab.errors]
}

const failed = []
let done = 0
try {
  await Promise.all(
    Array.from({ length: Math.min(TABS, total) }, async () => {
      const tab = await openTab()
      for (let route = queue.shift(); route; route = queue.shift()) {
        const problems = await check(tab, route)
        done++
        if (problems.length) {
          failed.push(route)
          console.log(`✗ /${lang}${route}\n    ${problems.join('\n    ')}`)
        }
      }
    }),
  )
} finally {
  browser.removeAllListeners('exit')
  const gone = new Promise((r) => browser.on('exit', r))
  browser.kill()
  await gone
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  await web.close()
}
console.log(`${done}/${total} trang (${lang}), ${failed.length} trang hỏng`)
process.exit(failed.length || done !== total ? 1 : 0)
