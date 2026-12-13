import bcrypt from 'bcryptjs'

export type BcryptRequest =
  | { id: number; op: 'hash'; password: string; cost: number }
  | { id: number; op: 'verify'; password: string; hash: string }

export type BcryptResponse =
  | { id: number; op: 'hash'; hash: string; ms: number }
  | { id: number; op: 'verify'; ok: boolean; ms: number }
  | { id: number; error: string }

const ctx = self as unknown as Worker

// bcrypt cố ý chậm (cost 12 ≈ vài trăm ms, cost 16 vài giây) — chạy ở đây để giao diện không bị đứng.
ctx.onmessage = (ev: MessageEvent<BcryptRequest>) => {
  const req = ev.data
  const start = performance.now()
  try {
    if (req.op === 'hash') {
      const hash = bcrypt.hashSync(req.password, bcrypt.genSaltSync(req.cost))
      ctx.postMessage({ id: req.id, op: 'hash', hash, ms: performance.now() - start } satisfies BcryptResponse)
    } else {
      const ok = bcrypt.compareSync(req.password, req.hash)
      ctx.postMessage({ id: req.id, op: 'verify', ok, ms: performance.now() - start } satisfies BcryptResponse)
    }
  } catch (e) {
    ctx.postMessage({ id: req.id, error: e instanceof Error ? e.message : String(e) } satisfies BcryptResponse)
  }
}
