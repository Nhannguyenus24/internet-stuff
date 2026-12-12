import loadGhostscript from '@okathira/ghostpdl-wasm'
import wasmUrl from '@okathira/ghostpdl-wasm/gs.wasm?url'
import type { GsErrorCode, GsRequest, GsResponse } from './gs.ts'

const ctx = self as unknown as Worker
const send = (msg: GsResponse, transfer: Transferable[] = []) => ctx.postMessage(msg, transfer)

class CodedError extends Error {
  code: GsErrorCode
  constructor(code: GsErrorCode, detail = '') {
    super(detail)
    this.code = code
  }
}

// Biên dịch WASM một lần; mỗi lần chạy dùng một instance mới cho sạch trạng thái.
let compiled: Promise<WebAssembly.Module> | undefined
function getCompiled() {
  compiled ??= WebAssembly.compileStreaming(fetch(wasmUrl)).catch(async () =>
    WebAssembly.compile(await (await fetch(wasmUrl)).arrayBuffer()),
  )
  return compiled
}

async function run({ id, bytes, args }: GsRequest): Promise<ArrayBuffer> {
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

  gs.FS.writeFile('in.pdf', new Uint8Array(bytes))
  let code: number
  try {
    code = gs.callMain([...args, '-sOutputFile=out.pdf', '-f', 'in.pdf'])
  } catch (e) {
    throw describe(errors) ?? new CodedError('exit', String(e))
  }
  // Ghostscript vẫn thoát mã 0 khi sai mật khẩu (ra file trắng) — phải đọc thông báo lỗi
  const failed = describe(errors)
  if (failed && failed.code === 'password') throw failed
  let out: Uint8Array | undefined
  try {
    out = gs.FS.readFile('out.pdf')
  } catch {
    // không có file kết quả
  }
  if (code !== 0 || !out || out.length < 100) throw failed ?? new CodedError('exit', String(code))
  return out.slice().buffer as ArrayBuffer
}

function describe(errors: string[]): CodedError | undefined {
  const text = errors.join('\n')
  if (/Password did not work|Cannot decrypt|requires a password/i.test(text)) return new CodedError('password')
  if (/out of memory|Cannot enlarge memory|VMerror/i.test(text)) return new CodedError('memory')
  if (/Unrecoverable error|Undefined in|syntaxerror|No pages will be processed/i.test(text)) {
    return new CodedError('invalid')
  }
  return undefined
}

ctx.onmessage = async (ev: MessageEvent<GsRequest>) => {
  const { id } = ev.data
  try {
    const buffer = await run(ev.data)
    send({ id, type: 'done', buffer }, [buffer])
  } catch (e) {
    send({
      id,
      type: 'error',
      code: e instanceof CodedError ? e.code : 'exit',
      detail: e instanceof Error ? e.message : String(e),
    })
  }
}
