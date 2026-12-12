import { useEffect, useState } from 'react'
import { t } from '../../../i18n/index.ts'

/** Trạng thái của API chạy kèm dev server (server/net-api.ts). */
export type ServerState =
  | { state: 'checking' }
  | { state: 'ok'; resolvers: Record<string, { name: string; ip: string; location: string }> }
  /** App đang chạy dạng trang tĩnh — không có /api/net */
  | { state: 'missing' }
  /** Có API nhưng từ chối (mở app qua IP LAN thay vì localhost…) */
  | { state: 'forbidden'; message: string }

let probe: Promise<ServerState> | undefined

async function probeServer(): Promise<ServerState> {
  try {
    const res = await fetch('/api/net/health', { headers: { 'X-Net-Api': '1' } })
    const type = res.headers.get('content-type') ?? ''
    if (!type.includes('application/json')) return { state: 'missing' }
    const body = await res.json()
    if (res.ok && body.ok) return { state: 'ok', resolvers: body.resolvers ?? {} }
    if (res.status === 403) return { state: 'forbidden', message: String(body.error ?? '') }
    return { state: 'missing' }
  } catch {
    return { state: 'missing' }
  }
}

export function useNetServer(): ServerState {
  const [state, setState] = useState<ServerState>({ state: 'checking' })
  useEffect(() => {
    let alive = true
    probe ??= probeServer()
    probe.then((s) => alive && setState(s))
    return () => {
      alive = false
    }
  }, [])
  return state
}

export async function netApi<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/net/${endpoint}?${new URLSearchParams(params)}`, {
      headers: { 'X-Net-Api': '1' },
    })
  } catch {
    throw new Error(t('Không gọi được API của app — dev server còn chạy không?'))
  }
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new Error(t('API của app trả về dữ liệu không hợp lệ.'))
  }
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? t('API báo lỗi {status}.', { status: res.status }))
  }
  return body as T
}
