/// <reference lib="webworker" />
// PHP 8.4 thật (php-wasm). Mã chạy PHP (~12 MB) tải từ jsDelivr ở lần chạy đầu, giữ lại cho các lần sau.
import { done, err, send, streamer, type RunRequest } from './protocol.ts'

export const PHP_WASM_BASE = 'https://cdn.jsdelivr.net/npm/php-wasm@0.2.0/'

interface PhpLike {
  binary: Promise<unknown>
  addEventListener(type: 'output' | 'error', fn: (e: CustomEvent<string[]>) => void): void
  inputString(s: string): void
  run(code: string): Promise<number>
  refresh(): Promise<unknown>
}

// bản "web" của php-wasm chạm vào document/window khi khởi tạo; trong worker cấp một bản giả tối thiểu
const g = self as unknown as Record<string, unknown>
g.window ??= self
g.document ??= {
  currentScript: null,
  body: null,
  getElementById: () => null,
  querySelector: () => null,
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {}, getContext: () => null, addEventListener() {} }),
}

let php: Promise<PhpLike> | null = null
let sink: { out: (s: string) => void; err: (s: string) => void } = { out() {}, err() {} }
let used = false

async function boot(): Promise<PhpLike> {
  send({ type: 'status', text: 'loading' })
  const { PhpWeb } = (await import(/* @vite-ignore */ PHP_WASM_BASE + 'PhpWeb.mjs')) as {
    PhpWeb: new (a: object) => PhpLike
  }
  const p = new PhpWeb({ version: '8.4' })
  p.addEventListener('output', (e) => sink.out(e.detail.join('')))
  p.addEventListener('error', (e) => sink.err(e.detail.join('')))
  await p.binary
  send({ type: 'status', text: 'ready' })
  return p
}

// định nghĩa STDIN/STDOUT/STDERR (bản nhúng không có sẵn) — viết trên cùng dòng để số dòng báo lỗi không lệch
const PRELUDE =
  '<?php if(!defined("STDIN"))define("STDIN",fopen("php://stdin","r"));if(!defined("STDOUT"))define("STDOUT",fopen("php://output","w"));if(!defined("STDERR"))define("STDERR",fopen("php://stderr","w")); ?>'

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { code, stdin } = e.data
  try {
    php ??= boot()
    const p = await php
    if (used) await p.refresh()
    used = true
    const so = streamer('out')
    const se = streamer('err')
    let fatal = false
    sink = {
      out: (s) => {
        if (/(Fatal|Parse) error:/.test(s)) fatal = true
        so.write(s)
      },
      err: (s) => se.write(s),
    }
    p.inputString(stdin)
    send({ type: 'status', text: 'running' })
    // như PHP thật: phần ngoài thẻ <?php … ?> được in nguyên văn
    await p.run(PRELUDE + code)
    so.flush()
    se.flush()
    done(fatal ? 255 : 0)
  } catch (ex) {
    php = null
    err(String(ex instanceof Error ? ex.message : ex))
    done(1)
  }
}
