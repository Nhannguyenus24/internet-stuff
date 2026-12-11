import loadGhostscript from '@okathira/ghostpdl-wasm'
import wasmUrl from '@okathira/ghostpdl-wasm/gs.wasm?url'
import { buildArgs, type WorkerRequest, type WorkerResponse } from './engine.ts'

const ctx = self as unknown as Worker
const send = (msg: WorkerResponse, transfer: Transferable[] = []) => ctx.postMessage(msg, transfer)

// Biên dịch WASM một lần; mỗi lần nén dùng một instance mới để Ghostscript luôn sạch trạng thái.
let compiled: Promise<WebAssembly.Module> | undefined
function getCompiled() {
  compiled ??= WebAssembly.compileStreaming(fetch(wasmUrl)).catch(async () =>
    WebAssembly.compile(await (await fetch(wasmUrl)).arrayBuffer()),
  )
  return compiled
}

async function compress({ id, file, options }: WorkerRequest): Promise<ArrayBuffer> {
  const wasmModule = await getCompiled()
  const errors: string[] = []
  let total = 0

  const gs = await loadGhostscript({
    instantiateWasm: (
      imports: WebAssembly.Imports,
      onSuccess: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
    ) => {
      WebAssembly.instantiate(wasmModule, imports).then((instance) => onSuccess(instance, wasmModule))
      return {}
    },
    print: (line: string) => {
      const range = /^Processing pages (\d+) through (\d+)/.exec(line)
      if (range) total = Number(range[2]) - Number(range[1]) + 1
      const page = /^Page (\d+)/.exec(line)
      if (page) send({ id, type: 'progress', page: Number(page[1]), total })
    },
    printErr: (line: string) => {
      errors.push(line)
    },
  })

  gs.FS.writeFile('in.pdf', new Uint8Array(await file.arrayBuffer()))
  let code: number
  try {
    code = gs.callMain(buildArgs(options, 'in.pdf', 'out.pdf'))
  } catch (e) {
    throw new Error(describe(errors) || String(e), { cause: e })
  }

  let out: Uint8Array | undefined
  try {
    out = gs.FS.readFile('out.pdf')
  } catch {
    // không có file kết quả
  }
  if (code !== 0 || !out || out.length < 100) {
    throw new Error(describe(errors) || `Ghostscript thoát với mã ${code}`)
  }
  // Sao chép ra khỏi bộ nhớ WASM để chuyển về luồng chính
  return out.slice().buffer as ArrayBuffer
}

function describe(errors: string[]): string {
  const text = errors.join('\n')
  if (/password|encrypt/i.test(text)) return 'File PDF có mật khẩu — hãy gỡ mật khẩu trước khi nén.'
  if (/out of memory|Cannot enlarge memory|VMerror/i.test(text)) return 'Hết bộ nhớ — file quá lớn cho trình duyệt này.'
  if (/Unrecoverable error|Undefined in|syntaxerror|No pages will be processed/i.test(text)) {
    return 'File bị hỏng hoặc không phải PDF hợp lệ.'
  }
  return errors.slice(-3).join(' ').trim()
}

ctx.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const { id } = ev.data
  try {
    const buffer = await compress(ev.data)
    send({ id, type: 'done', buffer }, [buffer])
  } catch (e) {
    send({ id, type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
