import { Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import AppLayout from './layout/AppLayout.tsx'
import Home from './pages/Home.tsx'
import CategoryPage from './pages/Category.tsx'
import NotFound from './pages/NotFound.tsx'
import { basePath, t } from './i18n/index.ts'
import { enterTool, trackPageView, watchUsage } from './lib/analytics.ts'
import { rememberTool } from './lib/recent.ts'
import { categoryDescription, categoryTitle, homeDescription, homeTitle, toolDescription, toolTitle } from './lib/seo.ts'
import { tools } from './tools/registry.tsx'
import { CATEGORIES, CATEGORY_LABELS, categoryAt, categoryPath } from './tools/types.ts'

const SITE_TITLE = homeTitle()
const SITE_DESCRIPTION = homeDescription(tools.length)

/** Mỗi lần đổi trang: cập nhật tiêu đề + mô tả của tab, ghi lượt xem, nhớ công cụ vừa mở. */
function usePageMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const tool = tools.find((x) => x.path === pathname)
    const category = categoryAt(pathname)
    const inCategory = category ? tools.filter((x) => x.category === category) : []
    const title = tool
      ? toolTitle(tool.name)
      : category
        ? categoryTitle(CATEGORY_LABELS[category], inCategory.length)
        : pathname === '/'
          ? SITE_TITLE
          : `${t('Không tìm thấy trang')} | Internet Stuff`
    const description = tool
      ? toolDescription(tool.description, tool.online)
      : category
        ? categoryDescription(inCategory.map((x) => x.name))
        : SITE_DESCRIPTION
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    if (tool) rememberTool(tool.id)
    trackPageView(`${basePath()}${pathname}`, title)
    enterTool(tool?.id)
  }, [pathname])
  useEffect(watchUsage, [])
}

export default function App() {
  usePageMeta()
  return (
    <AppLayout>
      <Suspense fallback={<Box sx={{ py: 4 }}><LinearProgress /></Box>}>
        <Routes>
          <Route path="/" element={<Home />} />
          {CATEGORIES.map((c) => (
            <Route key={c} path={categoryPath(c)} element={<CategoryPage category={c} />} />
          ))}
          {tools.map((t) => (
            <Route key={t.id} path={t.path} element={<t.component />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}
