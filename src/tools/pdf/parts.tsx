import { useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import LinearProgress from '@mui/material/LinearProgress'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import FileDropzone from '../../components/FileDropzone.tsx'
import { downloadBlob } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { errorMessage, readPdf, type LoadedPdf } from './lib.ts'
import { t } from '../../i18n/index.ts'

/** Chọn MỘT file PDF: chưa có → vùng kéo thả; có rồi → thẻ tóm tắt + nút đổi file. */
export function SinglePdfInput({
  pdf,
  onChange,
  disabled,
}: {
  pdf: LoadedPdf | null
  onChange: (pdf: LoadedPdf | null) => void
  disabled?: boolean
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    setLoading(true)
    setError('')
    try {
      onChange(await readPdf(file))
    } catch (e) {
      setError(`${file.name}: ${errorMessage(e)}`)
    } finally {
      setLoading(false)
    }
  }

  if (pdf) {
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <PictureAsPdfIcon color="action" />
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap title={pdf.file.name} sx={{ fontWeight: 500 }}>
              {pdf.file.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('{count} trang', { count: pdf.pageCount })} · {formatBytes(pdf.file.size)}
            </Typography>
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

/** Lưới ảnh thu nhỏ các trang; bấm để chọn/bỏ chọn. */
export function PageGrid({
  pageCount,
  thumbs,
  selected,
  onToggle,
  rotations,
  showOrder,
  disabled,
}: {
  pageCount: number
  thumbs: (string | undefined)[]
  /** Chỉ số trang (từ 0) đang chọn, theo thứ tự chọn */
  selected: number[]
  onToggle: (index: number) => void
  /** Góc xoay thêm (độ, theo chiều kim đồng hồ) để xem trước */
  rotations?: number[]
  /** Hiện số thứ tự chọn thay vì dấu chọn */
  showOrder?: boolean
  disabled?: boolean
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
      }}
    >
      {Array.from({ length: pageCount }, (_, i) => {
        const order = selected.indexOf(i)
        const isSelected = order >= 0
        const angle = rotations?.[i] ?? 0
        return (
          <ButtonBase
            key={i}
            disabled={disabled}
            onClick={() => onToggle(i)}
            aria-pressed={isSelected}
            aria-label={t('Trang {n}', { n: i + 1 })}
            sx={{
              display: 'block',
              p: 1,
              borderRadius: 2,
              border: 2,
              borderColor: isSelected ? 'primary.main' : 'divider',
              bgcolor: isSelected ? 'action.selected' : 'background.paper',
              position: 'relative',
            }}
          >
            <Box sx={{ aspectRatio: '1', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
              {thumbs[i] ? (
                <Box
                  component="img"
                  src={thumbs[i]}
                  alt=""
                  sx={{
                    maxWidth: '100%',
                    maxHeight: '100%',
                    objectFit: 'contain',
                    boxShadow: 1,
                    transform: `rotate(${angle}deg)`,
                    transition: 'transform .2s',
                  }}
                />
              ) : (
                <Skeleton variant="rectangular" width="72%" height="100%" />
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              {t('Trang {n}', { n: i + 1 })}
              {angle !== 0 && ` · ${angle}°`}
            </Typography>
            {isSelected && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  minWidth: 22,
                  height: 22,
                  px: 0.5,
                  borderRadius: 11,
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  fontSize: '0.9375rem',
                  fontWeight: 700,
                }}
              >
                {showOrder ? order + 1 : '✓'}
              </Box>
            )}
          </ButtonBase>
        )
      })}
    </Box>
  )
}

export interface OutputFile {
  name: string
  blob: Blob
  /** Ghi chú phụ, vd "trang 1-3" */
  detail?: string
}

/** Thẻ kết quả: tên file, dung lượng, nút tải. */
export function ResultCard({ output, action }: { output: OutputFile; action?: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <PictureAsPdfIcon color="success" />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap title={output.name} sx={{ fontWeight: 500 }}>
            {output.name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {[output.detail, formatBytes(output.blob.size)].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        {action}
        <Button
          variant="contained"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={() => downloadBlob(output.blob, output.name)}
          sx={{ flexShrink: 0 }}
        >
          {t('Tải về')}
        </Button>
      </Stack>
    </Paper>
  )
}
