/// <reference lib="webworker" />
// Ruby 4 thật (ruby.wasm, CRuby biên dịch sang WebAssembly). File .wasm (~30 MB, nén còn ít hơn) tải từ
// jsDelivr ở lần chạy đầu và được giữ trong worker cho các lần sau.
import { RubyVM } from '@ruby/wasm-wasi'
import { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI } from '@bjorn3/browser_wasi_shim'
import { done, err, send, streamer, type RunRequest } from './protocol.ts'

export const RUBY_WASM = 'https://cdn.jsdelivr.net/npm/@ruby/4.0-wasm-wasi@2.10.1/dist/ruby+stdlib.wasm'
let mod: Promise<WebAssembly.Module> | null = null

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { main, files, stdin } = e.data
  if (!mod) {
    send({ type: 'status', text: 'loading' })
    mod = WebAssembly.compileStreaming(fetch(RUBY_WASM))
    try {
      await mod
    } catch (ex) {
      mod = null
      err(String(ex instanceof Error ? ex.message : ex))
      return done(1)
    }
    send({ type: 'status', text: 'ready' })
  }
  const enc = new TextEncoder()
  const so = streamer('out')
  const se = streamer('err')
  const d1 = new TextDecoder()
  const d2 = new TextDecoder()
  const dir = new Map(files.map((f) => [f.name, new File(enc.encode(f.content))]))
  const fds = [
    new OpenFile(new File(enc.encode(stdin))),
    new ConsoleStdout((b) => so.write(d1.decode(b, { stream: true }))),
    new ConsoleStdout((b) => se.write(d2.decode(b, { stream: true }))),
    new PreopenDirectory('/app', dir),
  ]
  let exit = 0
  try {
    const wasi = new WASI([], [], fds, { debug: false })
    const { vm } = await RubyVM.instantiateModule({ module: await mod, wasip1: wasi })
    send({ type: 'status', text: 'running' })
    vm.eval('$stdout.sync = true; $stderr.sync = true; Dir.chdir("/app"); $LOAD_PATH.unshift("/app")')
    try {
      vm.eval(`load ${JSON.stringify('/app/' + main)}`)
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex)
      if (/\(SystemExit\)/.test(msg.split('\n')[0])) {
        const st = /status:? ?(\d+)/.exec(msg)
        exit = st ? Number(st[1]) : 0
      } else {
        so.flush()
        // bỏ các khung nội bộ của trình chạy, rút gọn đường dẫn
        err(
          msg
            .split('\n')
            .filter((l) => !/Kernel\.(eval|load)|^-e:|^eval:|<internal:/.test(l))
            .join('\n')
            .replace(/\/app\//g, ''),
        )
        exit = 1
      }
    }
  } catch (ex) {
    err(String(ex instanceof Error ? ex.message : ex))
    exit = 1
  }
  so.flush()
  se.flush()
  done(exit)
}
