import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import rtlPlugin from '@mui/stylis-plugin-rtl'
import { prefixer } from 'stylis'
import { basePath, initI18n, isRtl } from './i18n/index.ts'

// Nạp bản dịch TRƯỚC khi nạp app: nhiều chuỗi được dịch ngay lúc module chạy lần đầu (tên công cụ, danh sách lựa chọn…)
initI18n().then(async (ready) => {
  if (!ready) return // đang chuyển sang địa chỉ có mã ngôn ngữ
  const [{ default: App }, { theme }] = await Promise.all([import('./App.tsx'), import('./theme.ts')])
  // Tiếng Ả Rập: lật toàn bộ bố cục sang phải-qua-trái
  const cache = isRtl()
    ? createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] })
    : createCache({ key: 'mui' })
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <CacheProvider value={cache}>
        <ThemeProvider theme={theme} defaultMode="light" modeStorageKey="internet-stuff-mode">
          <CssBaseline />
          <BrowserRouter basename={basePath()}>
            <App />
          </BrowserRouter>
        </ThemeProvider>
      </CacheProvider>
    </StrictMode>,
  )
})
