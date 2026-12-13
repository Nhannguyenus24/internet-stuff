/// <reference lib="webworker" />
// Chạy C/C++ bằng JSCPP — trình thông dịch C++ viết bằng JavaScript (hỗ trợ một phần: iostream, cstdio,
// cmath, cstring, cctype, cstdlib, ctime, iomanip). Chạy trong worker để không treo trang và dừng được.
// @ts-expect-error — JSCPP không kèm khai báo kiểu
import JSCPP from 'JSCPP'

interface RunConfig {
  stdio: { write: (s: string) => void }
  maxTimeout?: number
  unsigned_overflow?: 'error' | 'warn' | 'ignore'
}
const runner = JSCPP as { run: (code: string, input: string, config: RunConfig) => number }

self.onmessage = (e: MessageEvent<{ code: string; stdin: string; lang: 'c' | 'cpp'; timeoutMs: number }>) => {
  const { code, stdin, timeoutMs } = e.data
  let buf = ''
  let last = Date.now()
  const flush = () => {
    if (buf) postMessage({ type: 'output', kind: 'out', text: buf, raw: true })
    buf = ''
    last = Date.now()
  }
  try {
    const exit = runner.run(code, stdin, {
      stdio: {
        write: (s) => {
          buf += s
          if (buf.length > 2000 || Date.now() - last > 50) flush()
        },
      },
      maxTimeout: timeoutMs,
      unsigned_overflow: 'warn',
    })
    flush()
    postMessage({ type: 'done', code: typeof exit === 'number' ? exit : 0 })
  } catch (err) {
    flush()
    const msg = err instanceof Error ? err.message : String(err)
    // JSCPP báo lỗi dạng "dòng:cột thông điệp"
    const m = /^(\d+):(\d+)\s+([\s\S]*)$/.exec(msg)
    postMessage({
      type: 'output',
      kind: 'err',
      text: m ? `${m[1]}:${m[2]} ${m[3]}` : msg,
    })
    postMessage({
      type: 'done',
      code: 1,
      compileError: /cannot find library|not (supported|defined)|unexpected|expected/i.test(msg),
    })
  }
}
