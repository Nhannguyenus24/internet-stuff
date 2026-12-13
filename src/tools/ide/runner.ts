import { infoOf, type Lang } from './langs.ts'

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

export const TIME_LIMIT_MS = 15_000
export const PYODIDE_VERSION = '314.0.8'
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`

// ---------- Python (Pyodide) ----------
// Worker dạng module nạp Pyodide bằng import() từ CDN (importScripts chéo nguồn bị chặn ở một số trình duyệt);
// giữ lại giữa các lần chạy cho nhanh.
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

let pyWorker: Worker | null = null
let pyReady = false

function getPyWorker() {
  if (!pyWorker) {
    const url = URL.createObjectURL(new Blob([PY_WORKER], { type: 'text/javascript' }))
    pyWorker = new Worker(url, { type: 'module' })
    pyReady = false
  }
  return pyWorker
}

function killPy() {
  pyWorker?.terminate()
  pyWorker = null
  pyReady = false
}

// ---------- chạy chung ----------

interface Msg {
  type: 'output' | 'done' | 'status'
  kind?: 'out' | 'err'
  text?: string
  raw?: boolean
  code?: number
  packages?: string[]
}

export interface RunTexts {
  compiling: (file: string) => string
  compiled: (ms: number) => string
  loadingPython: string
  pythonReady: (ms: number) => string
  packages: (list: string) => string
}

export function runCode(
  lang: Lang,
  files: SourceFile[],
  main: string,
  stdin: string,
  emit: Emit,
  texts: RunTexts,
): RunHandle {
  let worker: Worker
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
  const arm = () => {
    clearTimeout(timer)
    start = performance.now()
    timer = window.setTimeout(() => stop('timeout'), TIME_LIMIT_MS)
  }
  const source = files.find((f) => f.name === main)?.content ?? ''

  const listen = (w: Worker, onStatus?: (m: Msg) => void) => {
    w.onmessage = (e: MessageEvent<Msg>) => {
      const m = e.data
      if (m.type === 'output') emit(m.kind ?? 'out', m.text ?? '', m.raw)
      else if (m.type === 'status') onStatus?.(m)
      else if (m.type === 'done') end({ code: m.code ?? 0 })
    }
    w.onerror = (e) => {
      e.preventDefault()
      emit('err', e.message || 'Worker error')
      end({ code: 1 })
    }
  }

  let stop = (why: 'timeout' | 'user') => {
    worker?.terminate()
    end({ code: null, stopped: why })
  }

  if (lang === 'python') {
    worker = getPyWorker()
    let loadStart = 0
    listen(worker, (m) => {
      if (m.text === 'loading') {
        loadStart = performance.now()
        emit('sys', texts.loadingPython)
        clearTimeout(timer) // thời gian tải Pyodide không tính vào giới hạn chạy
      } else if (m.text === 'ready') {
        pyReady = true
        emit('sys', texts.pythonReady(performance.now() - loadStart))
      } else if (m.text === 'packages') emit('sys', texts.packages((m.packages ?? []).join(', ')))
      else if (m.text === 'running') arm()
    })
    stop = (why) => {
      killPy()
      end({ code: null, stopped: why })
    }
    // worker hỏng (không tải được Pyodide…) → bỏ, lần sau tạo lại
    const onErr = worker.onerror
    worker.onerror = (e) => {
      killPy()
      onErr?.call(worker, e)
    }
    void done.then((r) => {
      if (r.code === 1 && !pyReady) killPy()
    })
    if (pyReady) arm()
    worker.postMessage({ files: files.filter((f) => f.name.endsWith('.py')), main, stdin })
    return { done, stop: () => stop('user') }
  }

  if (lang === 'c' || lang === 'cpp') {
    worker = new Worker(new URL('./cppWorker.ts', import.meta.url), { type: 'module' })
    listen(worker)
    emit('sys', texts.compiling(main))
    arm()
    worker.postMessage({ code: source, stdin, lang, timeoutMs: TIME_LIMIT_MS })
    void done.then(() => worker.terminate())
    return { done, stop: () => stop('user') }
  }

  // JavaScript / TypeScript
  worker = new Worker(new URL('./jsWorker.ts', import.meta.url), { type: 'module' })
  listen(worker)
  void done.then(() => worker.terminate())
  const launch = (js: string) => {
    arm()
    worker.postMessage({ code: js, stdin })
  }
  if (lang === 'ts') {
    emit('sys', texts.compiling(main))
    const t0 = performance.now()
    import('sucrase')
      .then(({ transform }) => {
        let js: string
        try {
          js = transform(source, { transforms: ['typescript'], filePath: main, disableESTransforms: true }).code
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          emit('err', msg)
          end({ code: 1 })
          return
        }
        emit('sys', texts.compiled(performance.now() - t0))
        if (!finished) launch(js)
      })
      .catch((err) => {
        emit('err', String(err))
        end({ code: 1 })
      })
  } else launch(source)
  return { done, stop: () => stop('user') }
}

/** Tên file tải về: đảm bảo đúng phần mở rộng của ngôn ngữ */
export function downloadName(name: string, lang: Lang | null) {
  if (!lang) return name
  const ext = infoOf(lang).ext
  return new RegExp(`\\.${ext}$`, 'i').test(name) ? name : `${name}.${ext}`
}
