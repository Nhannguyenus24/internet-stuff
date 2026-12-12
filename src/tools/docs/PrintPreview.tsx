import { useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import PrintIcon from '@mui/icons-material/Print'
import { t, tRich } from '../../i18n/index.ts'
import { buildPrintDocument, type PrintLayout } from './sanitize.ts'

interface Props {
  /** Thành tên file PDF gợi ý trong hộp thoại in */
  title: string
  /** HTML phần thân, ĐÃ được làm sạch */
  body: string
  /** CSS của tài liệu, ĐÃ được làm sạch */
  css?: string
}

/**
 * Xem trước tài liệu trong iframe bị cô lập rồi in thành PDF bằng hộp thoại in của trình duyệt.
 * iframe: sandbox không có allow-scripts (mã trong tài liệu không chạy được) + CSP chặn mọi kết nối mạng.
 * allow-same-origin chỉ để trang này gọi được print() của iframe; allow-modals để hộp thoại in được mở.
 */
export default function PrintPreview({ title, body, css = '' }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [layout, setLayout] = useState<PrintLayout>({ paper: 'A4', marginMm: 20, fontPt: 12 })
  const [failed, setFailed] = useState(false)

  const html = useMemo(() => buildPrintDocument(title, body, css, layout), [title, body, css, layout])

  const print = () => {
    try {
      const win = frameRef.current?.contentWindow
      if (!win) throw new Error('no frame')
      win.focus()
      win.print()
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField
          select
          size="small"
          label={t('Khổ giấy')}
          value={layout.paper}
          onChange={(e) => setLayout((l) => ({ ...l, paper: e.target.value as PrintLayout['paper'] }))}
          sx={{ width: 120 }}
        >
          <MenuItem value="A4">A4</MenuItem>
          <MenuItem value="A5">A5</MenuItem>
          <MenuItem value="Letter">Letter</MenuItem>
        </TextField>
        <TextField
          select
          size="small"
          label={t('Lề')}
          value={layout.marginMm}
          onChange={(e) => setLayout((l) => ({ ...l, marginMm: Number(e.target.value) }))}
          sx={{ width: 140 }}
        >
          <MenuItem value={10}>{t('Hẹp (10 mm)')}</MenuItem>
          <MenuItem value={20}>{t('Vừa (20 mm)')}</MenuItem>
          <MenuItem value={25}>{t('Rộng (25 mm)')}</MenuItem>
        </TextField>
        <TextField
          select
          size="small"
          label={t('Cỡ chữ')}
          value={layout.fontPt}
          onChange={(e) => setLayout((l) => ({ ...l, fontPt: Number(e.target.value) }))}
          sx={{ width: 120 }}
        >
          {[10, 11, 12, 13, 14, 16].map((n) => (
            <MenuItem key={n} value={n}>
              {n} pt
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flexGrow: 1 }} />
        <Button variant="contained" size="large" startIcon={<PrintIcon />} onClick={print}>
          {t('Lưu thành PDF')}
        </Button>
      </Stack>

      <Alert severity="info" variant="outlined">
        {tRich(
          'Bấm <b>Lưu thành PDF</b>, rồi trong hộp thoại in chọn máy in/đích đến là <b>“Lưu dưới dạng PDF”</b> (Save as PDF). Khổ giấy và lề đã đặt sẵn theo lựa chọn ở trên; nên tắt “Đầu trang và chân trang”.',
          { b: (c) => <b>{c}</b> },
        )}
      </Alert>
      {failed && (
        <Alert severity="error">
          {t('Không mở được hộp thoại in. Thử bấm vào vùng xem trước rồi nhấn Ctrl/⌘ + P.')}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: 'hidden', bgcolor: '#fff' }}>
        <Box
            component="iframe"
            ref={frameRef}
            srcDoc={html}
            title={t('Xem trước: {title}', { title })}
            sandbox="allow-same-origin allow-modals"
            referrerPolicy="no-referrer"
            sx={{ display: 'block', width: '100%', height: { xs: 420, md: 640 }, border: 0 }}
          />
      </Paper>
    </Stack>
  )
}
