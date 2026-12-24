// Nạp mã TypeScript trong src/ qua Vite (hiểu JSX, import.meta.glob, JSON…) để kiểm thử bằng `node --test`.
import { after } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())

export const load = (path) => server.ssrLoadModule(path)
