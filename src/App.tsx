import { Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import AppLayout from './layout/AppLayout.tsx'
import Home from './pages/Home.tsx'
import { basePath } from './i18n/index.ts'
import { trackPageView } from './lib/analytics.ts'
import { rememberTool } from './lib/recent.ts'
import { homeDescription, homeTitle, toolDescription, toolTitle } from './lib/seo.ts'
import { tools } from './tools/registry.tsx'

const SITE_TITLE = homeTitle()
const SITE_DESCRIPTION = homeDescription(tools.length)

/** Mỗi lần đổi trang: cập nhật tiêu đề + mô tả của tab, ghi lượt xem, nhớ công cụ vừa mở. */
function usePageMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const tool = tools.find((x) => x.path === pathname)
    const title = tool ? toolTitle(tool.name) : SITE_TITLE
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', tool ? toolDescription(tool.description) : SITE_DESCRIPTION)
    if (tool) rememberTool(tool.id)
    trackPageView(`${basePath()}${pathname}`, title)
  }, [pathname])
}

export default function App() {
  usePageMeta()
  return (
    <AppLayout>
      <Suspense fallback={<Box sx={{ py: 4 }}><LinearProgress /></Box>}>
        <Routes>
          <Route path="/" element={<Home />} />
          {tools.map((t) => (
            <Route key={t.id} path={t.path} element={<t.component />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}
