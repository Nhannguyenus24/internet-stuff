import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import FileDropzone from '../../components/FileDropzone.tsx'
import { formatBytes } from '../../lib/format.ts'
import { errorMessage, inspectPdf, type PdfInfo } from './inspect.ts'
import { t } from '../../i18n/index.ts'

/** Nhãn trạng thái bảo mật của file. */
export function SecurityChip({ info }: { info: PdfInfo }) {
  if (info.needsPassword) return <Chip size="small" color="warning" label={t('Có mật khẩu mở file')} />
  if (info.encrypted || info.restricted) return <Chip size="small" color="info" label={t('Có hạn chế quyền')} />
  return <Chip size="small" label={t('Không có bảo vệ')} />
}

/** Chọn MỘT file PDF, kể cả file có mật khẩu (khác SinglePdfInput của nhóm PDF, vốn từ chối file mã hoá). */
export function SecurePdfInput({
  info,
  onChange,
  disabled,
  extra,
}: {
  info: PdfInfo | null
  onChange: (info: PdfInfo | null) => void
  disabled?: boolean
  extra?: ReactNode
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    setLoading(true)
    setError('')
    try {
      onChange(await inspectPdf(file))
    } catch (e) {
      setError(`${file.name}: ${errorMessage(e)}`)
    } finally {
      setLoading(false)
    }
  }

  if (info) {
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <PictureAsPdfIcon color="action" />
          <Box sx={{ flexGrow: 1, minWidth: 0, flexBasis: 160 }}>
            <Typography noWrap title={info.file.name} sx={{ fontWeight: 500 }}>
              {info.file.name}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
              <Typography variant="body2" color="text.secondary">
                {[
                  info.pageCount !== undefined ? t('{count} trang', { count: info.pageCount }) : '',
                  formatBytes(info.file.size),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
              <SecurityChip info={info} />
              {extra}
            </Stack>
          </Box>
          <Button color="inherit" disabled={disabled} onClick={() => onChange(null)} sx={{ flexShrink: 0 }}>
            {t('Chọn file khác')}
          </Button>
        </Stack>
      </Paper>
    )
  }
  return (
    <Stack spacing={1.5}>
      <FileDropzone
        accept="application/pdf,.pdf"
        multiple={false}
        title={t('Kéo thả PDF vào đây')}
        subtitle={t('hoặc bấm để chọn một file')}
        onFiles={load}
      />
      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  )
}

/** Thanh tiến độ theo trang khi Ghostscript đang chạy. */
export function PageProgress({ page, total }: { page: number; total: number }) {
  return (
    <Stack spacing={0.5}>
      <LinearProgress
        variant={total > 0 ? 'determinate' : 'indeterminate'}
        value={total > 0 ? (page / total) * 100 : 0}
      />
      {total > 0 && (
        <Typography variant="body2" color="text.secondary">
          {t('Đang xử lý trang {page}/{total}…', { page, total })}
        </Typography>
      )}
    </Stack>
  )
}
