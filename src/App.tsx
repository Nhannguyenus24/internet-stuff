import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import AppLayout from './layout/AppLayout.tsx'
import Home from './pages/Home.tsx'
import { tools } from './tools/registry.tsx'

export default function App() {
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
