import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { netApi } from './server/net-api.ts'
import { latestTag } from './scripts/version.mjs'

// Phiên bản hiển thị ở chân trang. Pipeline CI / scripts/deploy.mjs truyền APP_VERSION (bản sắp lên);
// build/dev trên máy thì lấy tag vX.Y.Z gần nhất — git tag là nguồn sự thật, không phải package.json.
const appVersion = process.env.APP_VERSION || latestTag()?.slice(1) || '0.0.0'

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
