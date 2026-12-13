import { infoOf, type Lang, type LangInfo } from './langs.ts'
import type { RunRequest, WorkerMsg } from './workers/protocol.ts'

export type OutKind = 'out' | 'err' | 'sys'
export type Emit = (kind: OutKind, text: string, raw?: boolean) => void

export interface RunResult {
  code: number | null
  ms: number
  /** Dừng vì hết giờ / người dùng bấm dừng */
  stopped?: 'timeout' | 'user'
}

export interface RunHandle {
  done: Promise<RunResult>
  stop: () => void
}

export interface SourceFile {
  name: string
  content: string
}

/** Cách chạy C/C++: trình thông dịch trên máy (JSCPP) hay GCC thật qua wandbox.org */
export type CEngine = 'local' | 'gcc'

export const TIME_LIMIT_MS = 15_000
/** Biên dịch online (Rust, Scala…) có thể mất cả chục giây */
export const REMOTE_LIMIT_MS = 90_000
export const PYODIDE_VERSION = '314.0.8'
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`
export const WANDBOX = 'https://wandbox.org'

// ---------- Python (Pyodide) ----------
// Worker dạng module nạp Pyodide bằng import() từ CDN (importScripts chéo nguồn bị chặn ở một số trình duyệt).
const PY_WORKER = `
let py = null;
async function boot() {
  if (py) return py;
  postMessage({ type: 'status', text: 'loading' });
  const { loadPyodide } = await import(${JSON.stringify(PYODIDE_URL + 'pyodide.mjs')});
  py = await loadPyodide({ indexURL: ${JSON.stringify(PYODIDE_URL)} });
  py.setStdout({ batched: (s) => postMessage({ type: 'output', kind: 'out', text: s }) });
  py.setStderr({ batched: (s) => postMessage({ type: 'output', kind: 'err', text: s }) });
  py.runPython("import os, sys; os.makedirs('/home/pyodide/project', exist_ok=True); os.chdir('/home/pyodide/project'); sys.path.insert(0, '/home/pyodide/project')");
  postMessage({ type: 'status', text: 'ready' });
  return py;
}
self.onmessage = async (e) => {
  const { files, main, stdin } = e.data;
  let exit = 0;
  try {
    const py = await boot();
    for (const f of files) {
      if (!f.name.endsWith('.py') && !/\\.(txt|csv|json|md)$/.test(f.name)) continue;
      py.FS.writeFile('/home/pyodide/project/' + f.name, f.content);
      const mod = f.name.replace(/\\.py$/, '');
      py.runPython('import sys; sys.modules.pop(' + JSON.stringify(mod) + ', None)');
    }
    let given = false;
    py.setStdin({ stdin: () => { if (given) return null; given = true; return stdin; } });
    const code = files.find((f) => f.name === main).content;
    const before = new Set(Object.keys(py.loadedPackages));
    await py.loadPackagesFromImports(code, { messageCallback: () => {} });
    const added = Object.keys(py.loadedPackages).filter((p) => !before.has(p));
    if (added.length) postMessage({ type: 'status', text: 'packages', packages: added });
    postMessage({ type: 'status', text: 'running' });
    const globals = py.globals.get('dict')();
    globals.set('__name__', '__main__');
    globals.set('__file__', main);
    try {
      await py.runPythonAsync(code, { globals, filename: main });
    } finally {
      globals.destroy();
    }
  } catch (err) {
    const msg = String(err && err.message || err);
    if (/SystemExit/.test(msg)) {
      const m = /SystemExit: (\\d+)/.exec(msg);
      exit = m ? Number(m[1]) : 0;
    } else {
      // bỏ các khung bên trong Pyodide, giữ phần traceback của chương trình
      const lines = msg.split('\\n');
      const i = lines.findIndex((l) => l.includes('File "' + main + '"'));
      postMessage({ type: 'output', kind: 'err', text: (i > 0 ? ['Traceback (most recent call last):', ...lines.slice(i)] : lines).join('\\n').trim() });
      exit = 1;
    }
  }
  postMessage({ type: 'done', code: exit });
};
`

// ---------- worker ----------

/** Ngôn ngữ có trình chạy nặng (tải từ CDN) → giữ worker lại giữa các lần chạy */
type Persistent = 'python' | 'ruby' | 'php'
const persistent = new Map<Persistent, { worker: Worker; ready: boolean }>()

function createWorker(lang: Lang): Worker {
  switch (lang) {
    case 'python': {
      const url = URL.createObjectURL(new Blob([PY_WORKER], { type: 'text/javascript' }))
      return new Worker(url, { type: 'module' })
    }
    case 'ruby':
      return new Worker(new URL('./workers/rubyWorker.ts', import.meta.url), { type: 'module' })
    case 'php':
      return new Worker(new URL('./workers/phpWorker.ts', import.meta.url), { type: 'module' })
    case 'lua':
      return new Worker(new URL('./workers/luaWorker.ts', import.meta.url), { type: 'module' })
    case 'sql':
      return new Worker(new URL('./workers/sqlWorker.ts', import.meta.url), { type: 'module' })
    case 'c':
    case 'cpp':
      return new Worker(new URL('./workers/cppWorker.ts', import.meta.url), { type: 'module' })
    default:
      return new Worker(new URL('./workers/jsWorker.ts', import.meta.url), { type: 'module' })
  }
}

const isPersistent = (lang: Lang): lang is Persistent => lang === 'python' || lang === 'ruby' || lang === 'php'

// ---------- Wandbox (biên dịch online) ----------

interface WandboxCompiler {
  name: string
  language: string
  version: string
}

let compilers: Promise<WandboxCompiler[]> | null = null

function listCompilers() {
  compilers ??= fetch(`${WANDBOX}/api/list.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<WandboxCompiler[]>
    })
    .catch((e: unknown) => {
      compilers = null
      throw e
    })
  return compilers
}

async function pickCompiler(info: LangInfo) {
  const all = (await listCompilers()).filter((c) => c.language === info.wandbox && !/head|nightly|beta/i.test(c.name))
  return (info.prefer && all.find((c) => c.name.startsWith(info.prefer!))) || all[0] || null
}

/** Chỉnh nhẹ mã nguồn cho hợp cách Wandbox đặt tên file (prog.java…) mà không đổi số dòng */
function adaptSource(lang: Lang, code: string) {
  if (lang === 'java')
    return code.replace(/^public\s+((?:final\s+|abstract\s+)*)(class|interface|enum|record)\b/gm, '$1$2')
  return code
}

const BUSY = /Resource temporarily unavailable|OCI runtime|catatonit/i

interface WandboxResult {
  status?: string
  signal?: string
  compiler_output?: string
  compiler_error?: string
  program_output?: string
  program_error?: string
}

// ---------- chạy ----------

export interface RunTexts {
  compiling: (file: string) => string
  compiled: (ms: number) => string
  loading: (what: string, size: string) => string
  ready: (what: string, ms: number) => string
  packages: (list: string) => string
  remoteSending: (compiler: string) => string
  remoteBusy: string
  remoteRateLimited: string
  remoteFailed: (msg: string) => string
  remoteNoCompiler: string
  signal: (sig: string) => string
  /** cho SQL */
  sql: { rows: string; shown: string; changed: string }
}

const LOAD_INFO: Partial<Record<Lang, [string, string]>> = {
  python: ['Python', 'Pyodide, ~10 MB'],
  ruby: ['Ruby', 'ruby.wasm, ~10 MB'],
  php: ['PHP', 'php-wasm, ~5 MB'],
}

export function runCode(
  lang: Lang,
  files: SourceFile[],
  main: string,
  stdin: string,
  emit: Emit,
  texts: RunTexts,
  cEngine: CEngine = 'local',
): RunHandle {
  const info = infoOf(lang)
  let finish!: (r: RunResult) => void
  const done = new Promise<RunResult>((r) => (finish = r))
  let start = performance.now()
  let timer = 0
  let finished = false
  const end = (r: Omit<RunResult, 'ms'>) => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    finish({ ...r, ms: performance.now() - start })
  }
  let stopImpl: (why: 'timeout' | 'user') => void = (why) => end({ code: null, stopped: why })
  const stop = (why: 'timeout' | 'user') => stopImpl(why)
  const arm = (limit = TIME_LIMIT_MS) => {
    clearTimeout(timer)
    start = performance.now()
    timer = window.setTimeout(() => stop('timeout'), limit)
  }
  const source = files.find((f) => f.name === main)?.content ?? ''

  // ----- online: Wandbox -----
  if (isOnline(lang, cEngine)) {
    const ctrl = new AbortController()
    stopImpl = (why) => {
      ctrl.abort()
      end({ code: null, stopped: why })
    }
    arm(REMOTE_LIMIT_MS)
    void (async () => {
      try {
        const compiler = await pickCompiler(info)
        if (!compiler) {
          emit('err', texts.remoteNoCompiler)
          return end({ code: 1 })
        }
        emit('sys', texts.remoteSending(`${compiler.language} · ${compiler.name}`))
        // file khác cùng ngôn ngữ (header .h, module…) gửi kèm
        const others = files
          .filter((f) => f.name !== main && (f.name.endsWith('.' + info.ext) || /\.(h|hpp|txt)$/.test(f.name)))
          .map((f) => ({ file: f.name, code: f.content }))
        const body = JSON.stringify({
          compiler: compiler.name,
          code: adaptSource(lang, source),
          codes: others,
          stdin,
          save: false,
          'compiler-option-raw': lang === 'cpp' ? '-std=gnu++20\n-O2' : lang === 'c' ? '-O2' : '',
          // Java mặc định in ASCII trên máy chủ → chữ có dấu thành '?'
          'runtime-option-raw': lang === 'java' ? '-Dstdout.encoding=UTF-8\n-Dstderr.encoding=UTF-8' : '',
        })
        let res: WandboxResult | null = null
        for (let attempt = 0; attempt < 3 && !res; attempt++) {
          const r = await fetch(`${WANDBOX}/api/compile.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body,
            signal: ctrl.signal,
          })
          if (r.status === 429) {
            emit('err', texts.remoteRateLimited)
            return end({ code: 1 })
          }
          if (!r.ok) throw new Error(`HTTP ${r.status}`)
          const j = (await r.json()) as WandboxResult
          // máy chủ quá tải tạm thời → đợi chút rồi thử lại
          if (BUSY.test(j.compiler_error ?? '') && !j.program_output && attempt < 2) {
            emit('sys', texts.remoteBusy)
            await new Promise((ok) => setTimeout(ok, 2500 * (attempt + 1)))
            continue
          }
          res = j
        }
        if (!res || finished) return end({ code: 1 })
        const fix = (s: string) => s.replace(/\bprog\.(\w+)/g, main)
        if (res.compiler_output) emit('err', fix(res.compiler_output), true)
        if (res.compiler_error) emit('err', fix(res.compiler_error), true)
        if (res.program_output) emit('out', res.program_output, true)
        if (res.program_error) emit('err', fix(res.program_error), true)
        if (res.signal) emit('err', texts.signal(res.signal))
        end({ code: res.status ? Number(res.status) : res.signal ? 1 : 0 })
      } catch (e) {
        if (finished) return
        emit('err', texts.remoteFailed(e instanceof Error ? e.message : String(e)))
        end({ code: 1 })
      }
    })()
    return { done, stop: () => stop('user') }
  }

  // ----- trên máy: worker -----
  let worker: Worker
  let entry: { worker: Worker; ready: boolean } | undefined
  if (isPersistent(lang)) {
    entry = persistent.get(lang)
    if (!entry) {
      entry = { worker: createWorker(lang), ready: false }
      persistent.set(lang, entry)
    }
    worker = entry.worker
  } else worker = createWorker(lang)

  const kill = () => {
    worker.terminate()
    if (isPersistent(lang) && persistent.get(lang)?.worker === worker) persistent.delete(lang)
  }
  stopImpl = (why) => {
    kill()
    end({ code: null, stopped: why })
  }

  let loadStart = 0
  worker.onmessage = (e: MessageEvent<WorkerMsg>) => {
    const m = e.data
    if (m.type === 'output') emit(m.kind, m.text, m.raw)
    else if (m.type === 'done') end({ code: m.code })
    else if (m.text === 'loading') {
      loadStart = performance.now()
      const [what, size] = LOAD_INFO[lang] ?? [info.label, '']
      emit('sys', texts.loading(what, size))
      clearTimeout(timer) // thời gian tải trình chạy không tính vào giới hạn
    } else if (m.text === 'ready') {
      if (entry) entry.ready = true
      emit('sys', texts.ready(LOAD_INFO[lang]?.[0] ?? info.label, performance.now() - loadStart))
    } else if (m.text === 'packages') emit('sys', texts.packages((m.packages ?? []).join(', ')))
    else if (m.text === 'running') arm()
  }
  worker.onerror = (e) => {
    e.preventDefault()
    emit('err', e.message || 'Worker error')
    kill()
    end({ code: 1 })
  }
  void done.then((r) => {
    if (!isPersistent(lang)) worker.terminate()
    // worker hỏng trước khi kịp sẵn sàng (mất mạng…) → bỏ, lần sau tạo lại
    else if (r.code === 1 && entry && !entry.ready) kill()
  })

  const req: RunRequest = {
    code: source,
    main,
    files,
    stdin,
    lang,
    timeoutMs: TIME_LIMIT_MS,
    texts: { rows: texts.sql.rows, shown: texts.sql.shown, changed: texts.sql.changed },
  }

  if (isPersistent(lang)) {
    if (entry?.ready) arm()
    worker.postMessage(req)
    return { done, stop: () => stop('user') }
  }

  if (lang === 'c' || lang === 'cpp') emit('sys', texts.compiling(main))

  if (lang === 'ts') {
    emit('sys', texts.compiling(main))
    const t0 = performance.now()
    import('sucrase')
      .then(({ transform }) => {
        let js: string
        try {
          js = transform(source, { transforms: ['typescript'], filePath: main, disableESTransforms: true }).code
        } catch (err) {
          emit('err', err instanceof Error ? err.message : String(err))
          end({ code: 1 })
          return
        }
        emit('sys', texts.compiled(performance.now() - t0))
        if (finished) return
        arm()
        worker.postMessage({ ...req, code: js })
      })
      .catch((err) => {
        emit('err', String(err))
        end({ code: 1 })
      })
    return { done, stop: () => stop('user') }
  }

  arm()
  worker.postMessage(req)
  return { done, stop: () => stop('user') }
}

/** Code có được gửi lên wandbox.org không */
export const isOnline = (lang: Lang, cEngine: CEngine) =>
  infoOf(lang).where === 'online' || ((lang === 'c' || lang === 'cpp') && cEngine === 'gcc')

/** Tên file tải về: đảm bảo đúng phần mở rộng của ngôn ngữ */
export function downloadName(name: string, lang: Lang | null) {
  if (!lang) return name
  const ext = infoOf(lang).ext
  return new RegExp(`\\.${ext}$`, 'i').test(name) ? name : `${name}.${ext}`
}
