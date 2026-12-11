import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { netApi } from './server/net-api.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), netApi()],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  worker: { format: 'es' },
})
