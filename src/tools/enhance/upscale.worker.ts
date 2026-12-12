/// <reference lib="webworker" />
// Phóng to ảnh bằng Real-ESRGAN General x4v3 (ONNX) chạy trong Web Worker để không làm đứng trang.
// Ảnh được cắt thành từng ô (có viền chồng nhau) nên bộ nhớ dùng cho mô hình luôn nhỏ, ảnh to cỡ nào cũng vậy.
import * as ort from 'onnxruntime-web'

export type UpscaleRequest = {
  id: number
  modelUrl: string
  scale: 2 | 4
  width: number
  height: number
  /** RGBA của ảnh gốc */
  pixels: Uint8ClampedArray<ArrayBuffer>
}

export type UpscaleResponse =
  | { id: number; type: 'model'; loaded: number; total: number }
  | { id: number; type: 'progress'; done: number; total: number; backend: 'webgpu' | 'wasm' }
  | { id: number; type: 'done'; width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> }
  | { id: number; type: 'error'; code: 'model' | 'run'; message: string }

const MODEL_SCALE = 4
/** Viền chồng (px ảnh gốc) quanh mỗi ô để không lộ đường nối */
const PAD = 8

// Chỉ in lỗi thật; ORT mặc định in cảnh báo phân bổ node ra console dưới dạng lỗi
ort.env.logLevel = 'error'

let session: ort.InferenceSession | null = null
let backend: 'webgpu' | 'wasm' = 'wasm'

const post = (msg: UpscaleResponse, transfer: Transferable[] = []) => self.postMessage(msg, transfer)

async function fetchModel(id: number, url: string): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
  const total = Number(res.headers.get('content-length')) || 0
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    post({ id, type: 'model', loaded, total })
  }
  const buf = new Uint8Array(loaded)
  let at = 0
  for (const c of chunks) {
    buf.set(c, at)
    at += c.length
  }
  return buf
}

async function getSession(id: number, url: string): Promise<ort.InferenceSession> {
  if (session) return session
  const model = await fetchModel(id, url)
  // Đa luồng WASM cần trang được "cross-origin isolated"; không có thì chạy một luồng
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1
  if ('gpu' in navigator) {
    try {
      session = await ort.InferenceSession.create(model, { executionProviders: ['webgpu'], logSeverityLevel: 3 })
      backend = 'webgpu'
      return session
    } catch {
      // Không có WebGPU dùng được → WASM
    }
  }
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], logSeverityLevel: 3 })
  backend = 'wasm'
  return session
}

async function upscale(req: UpscaleRequest) {
  const { id, scale, width: W, height: H, pixels } = req
  let sess: ort.InferenceSession
  try {
    sess = await getSession(id, req.modelUrl)
  } catch (e) {
    return post({ id, type: 'error', code: 'model', message: e instanceof Error ? e.message : String(e) })
  }

  try {
    const tile = backend === 'webgpu' ? 192 : 96
    const box = tile + 2 * PAD // cạnh ô đưa vào mô hình (cố định để mô hình không phải dựng lại)
    const outBox = box * MODEL_SCALE
    const OW = W * scale
    const OH = H * scale
    const out = new Uint8ClampedArray(OW * OH * 4)
    const input = new Float32Array(3 * box * box)
    const cols = Math.ceil(W / tile)
    const rows = Math.ceil(H / tile)
    const total = cols * rows
    const f = MODEL_SCALE / scale // số điểm ảnh mô hình gộp thành một điểm ảnh kết quả (1 hoặc 2)
    let done = 0
    post({ id, type: 'progress', done, total, backend })

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const x0 = tx * tile
        const y0 = ty * tile
        const w = Math.min(tile, W - x0)
        const h = Math.min(tile, H - y0)
        // Ô vào: lấy rộng ra PAD mỗi phía, điểm ngoài ảnh thì lặp lại điểm mép gần nhất
        for (let y = 0; y < box; y++) {
          const sy = Math.min(H - 1, Math.max(0, y0 - PAD + y))
          for (let x = 0; x < box; x++) {
            const sx = Math.min(W - 1, Math.max(0, x0 - PAD + x))
            const s = (sy * W + sx) * 4
            const d = y * box + x
            input[d] = pixels[s] / 255
            input[box * box + d] = pixels[s + 1] / 255
            input[2 * box * box + d] = pixels[s + 2] / 255
          }
        }
        const result = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, box, box]) })
        const o = result[sess.outputNames[0]]
        const data = (await o.getData()) as Float32Array
        o.dispose()
        const plane = outBox * outBox
        const off = PAD * MODEL_SCALE
        // Chép phần giữa của ô ra ảnh kết quả; phóng 2× thì lấy trung bình mỗi khối 2×2 của bản 4×
        for (let y = 0; y < h * scale; y++) {
          for (let x = 0; x < w * scale; x++) {
            let r = 0
            let g = 0
            let b = 0
            for (let dy = 0; dy < f; dy++) {
              const row = (off + y * f + dy) * outBox + off + x * f
              for (let dx = 0; dx < f; dx++) {
                r += data[row + dx]
                g += data[plane + row + dx]
                b += data[2 * plane + row + dx]
              }
            }
            const n = f * f * (1 / 255)
            const d = ((y0 * scale + y) * OW + x0 * scale + x) * 4
            out[d] = r / n
            out[d + 1] = g / n
            out[d + 2] = b / n
            out[d + 3] = 255
          }
        }
        post({ id, type: 'progress', done: ++done, total, backend })
      }
    }

    upscaleAlpha(pixels, W, H, out, scale)
    post({ id, type: 'done', width: OW, height: OH, pixels: out }, [out.buffer])
  } catch (e) {
    post({ id, type: 'error', code: 'run', message: e instanceof Error ? e.message : String(e) })
  }
}

/** Mô hình chỉ xử lý màu; kênh trong suốt (nếu có) được phóng to bằng nội suy song tuyến. */
function upscaleAlpha(src: Uint8ClampedArray, W: number, H: number, out: Uint8ClampedArray, scale: number) {
  let opaque = true
  for (let i = 3; i < src.length; i += 4) {
    if (src[i] !== 255) {
      opaque = false
      break
    }
  }
  if (opaque) return
  const OW = W * scale
  const OH = H * scale
  for (let y = 0; y < OH; y++) {
    const fy = Math.min(H - 1, Math.max(0, (y + 0.5) / scale - 0.5))
    const y1 = Math.floor(fy)
    const y2 = Math.min(H - 1, y1 + 1)
    const wy = fy - y1
    for (let x = 0; x < OW; x++) {
      const fx = Math.min(W - 1, Math.max(0, (x + 0.5) / scale - 0.5))
      const x1 = Math.floor(fx)
      const x2 = Math.min(W - 1, x1 + 1)
      const wx = fx - x1
      const a =
        (src[(y1 * W + x1) * 4 + 3] * (1 - wx) + src[(y1 * W + x2) * 4 + 3] * wx) * (1 - wy) +
        (src[(y2 * W + x1) * 4 + 3] * (1 - wx) + src[(y2 * W + x2) * 4 + 3] * wx) * wy
      out[(y * OW + x) * 4 + 3] = a
    }
  }
}

self.onmessage = (ev: MessageEvent<UpscaleRequest>) => void upscale(ev.data)
