import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { netApi } from './server/net-api.ts'

// Phiên bản hiển thị ở chân trang: scripts/deploy.mjs truyền APP_VERSION (bản sắp lên);
// build/dev thường thì lấy "version" trong package.json.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
const appVersion = process.env.APP_VERSION || pkg.version

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), netApi()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  worker: { format: 'es' },
})
