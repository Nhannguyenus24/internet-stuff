import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { netApi } from './server/net-api.ts'
import { latestTag } from './scripts/version.mjs'

// Phiên bản hiển thị ở chân trang. Pipeline CI / scripts/deploy.mjs truyền APP_VERSION (bản sắp lên);
// build/dev trên máy thì lấy tag vX.Y.Z gần nhất — git tag là nguồn sự thật, không phải package.json.
const appVersion = process.env.APP_VERSION || latestTag()?.slice(1) || '0.0.0'

/**
 * Gói `printf` (JSCPP dùng cho printf/scanf của C trong IDE) kiểm tra `x instanceof require('stream').Stream`.
 * Trên trình duyệt `stream` là module rỗng nên phép kiểm tra ném lỗi — cấp một `Stream` giả, CHỈ cho gói đó.
 */
function printfStreamShim(): Plugin {
  const id = '\0printf-stream-shim'
  return {
    name: 'printf-stream-shim',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === 'stream' && importer && /[\\/]node_modules[\\/]printf[\\/]/.test(importer)) return id
    },
    load(target) {
      if (target === id) return 'export class Stream {}\nexport default { Stream }\n'
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), netApi(), printfStreamShim()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  worker: { format: 'es', plugins: () => [printfStreamShim()] },
})
