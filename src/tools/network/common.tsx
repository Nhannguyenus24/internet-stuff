import type { FormEvent, ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { ServerState } from './lib/api.ts'

export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

interface QueryFormProps {
  label: string
  placeholder?: string
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  loading?: boolean
  disabled?: boolean
  button?: string
  /** Tuỳ chọn thêm, hiện dưới ô nhập */
  children?: ReactNode
}

/** Ô nhập + nút chạy, Enter để gửi. */
export function QueryForm(p: QueryFormProps) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!p.loading && !p.disabled) p.onSubmit()
  }
  return (
    <Paper variant="outlined" component="form" onSubmit={submit} sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            fullWidth
            label={p.label}
            placeholder={p.placeholder}
            value={p.value}
            onChange={(e) => p.onChange(e.target.value)}
            autoComplete="off"
            slotProps={{
              htmlInput: { spellCheck: false, autoCapitalize: 'none', autoCorrect: 'off' },
              inputLabel: { shrink: true },
            }}
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            loading={p.loading}
            disabled={p.disabled || !p.value.trim()}
            sx={{ flexShrink: 0, minWidth: 120 }}
          >
            {p.button ?? 'Kiểm tra'}
          </Button>
        </Stack>
        {p.children}
      </Stack>
    </Paper>
  )
}

/** Bọc các công cụ cần API chạy kèm dev server; báo rõ khi không có. */
export function ServerGate({ server, children }: { server: ServerState; children: ReactNode }) {
  if (server.state === 'checking') return <LinearProgress />
  if (server.state === 'missing') {
    return (
      <Alert severity="warning">
        <b>Công cụ này cần chạy app bằng <code>npm run dev</code> hoặc <code>vite preview</code>.</b>
        <br />
        Trình duyệt không tự mở được kết nối TLS, đọc header hay theo dõi chuyển hướng của trang khác, nên phần
        này do một API nhỏ đi kèm dev server đảm nhận. Bản đang mở là trang tĩnh nên không có API đó.
      </Alert>
    )
  }
  if (server.state === 'forbidden') {
    return (
      <Alert severity="warning">
        {server.message || 'API của app từ chối yêu cầu.'} Hãy mở app bằng địa chỉ <code>http://localhost:…</code>{' '}
        trên chính máy đang chạy dev server.
      </Alert>
    )
  }
  return <>{children}</>
}

export function Section({ title, action, children }: { title?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      {(title || action) && (
        <Stack direction="row" sx={{ mb: 1.5, alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="h6" component="h2" sx={{ fontSize: 17 }}>
            {title}
          </Typography>
          {action}
        </Stack>
      )}
      {children}
    </Paper>
  )
}

/** Danh sách nhãn → giá trị. */
export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(140px, 220px) 1fr' },
        columnGap: 2,
        rowGap: { xs: 0, sm: 1 },
      }}
    >
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" color="text.secondary" sx={{ mt: { xs: 1, sm: 0 } }}>
            {label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

export function Code({ children }: { children: ReactNode }) {
  return (
    <Box component="span" sx={{ fontFamily: MONO, fontSize: '0.9375rem', overflowWrap: 'anywhere' }}>
      {children}
    </Box>
  )
}

/** Bảng cuộn ngang được trên màn hình hẹp. */
export function TableWrap({ children }: { children: ReactNode }) {
  return <Box sx={{ overflowX: 'auto', mx: { xs: -2, sm: -3 }, px: { xs: 2, sm: 3 } }}>{children}</Box>
}
