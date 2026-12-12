import { useRef, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import ClearIcon from '@mui/icons-material/Clear'
import DownloadIcon from '@mui/icons-material/Download'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'

export interface TransformMode {
  id: string
  /** Nhãn trên nút chọn chiều chuyển đổi */
  label: string
  /** Ném Error (thông báo tiếng Việt) nếu đầu vào không hợp lệ */
  run: (input: string) => string
  inputLabel?: string
  outputLabel?: string
  placeholder?: string
  /** Nút "Mẫu" điền nội dung này vào ô nhập */
  sample?: string
  /** id của chế độ ngược lại — bật nút "Đảo chiều" */
  reverse?: string
  /** Bật nút tải kết quả về */
  download?: { name: string; mime?: string }
  /** Bật nút mở file văn bản, vd ".json,.txt" */
  accept?: string
  noWrap?: boolean
}

interface Props {
  title: string
  description: ReactNode
  modes: TransformMode[]
  /** Tuỳ chọn riêng của trang (công tắc, ô chọn…), theo chế độ đang chọn */
  options?: (modeId: string) => ReactNode
  /** Phần hiển thị thêm bên dưới (xem trước…) */
  footer?: (ctx: { modeId: string; input: string; output: string }) => ReactNode
}

/** Khung hai ô "nhập → kết quả" chuyển đổi tức thời, dùng chung cho các công cụ mã hoá/chuyển đổi văn bản. */
export default function TransformPage({ title, description, modes, options, footer }: Props) {
  const [modeId, setModeId] = useState(modes[0].id)
  const [input, setInput] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const mode = modes.find((m) => m.id === modeId) ?? modes[0]

  let output = ''
  let error = ''
  if (input !== '') {
    try {
      output = mode.run(input)
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }

  const optionNodes = options?.(mode.id)
  const swap = () => {
    if (!mode.reverse) return
    setInput(output)
    setModeId(mode.reverse)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader title={title} description={description} />

      {(modes.length > 1 || optionNodes) && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            {modes.length > 1 && (
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                value={mode.id}
                onChange={(_, id: string | null) => id && setModeId(id)}
                aria-label={t('Chiều chuyển đổi')}
              >
                {modes.map((m) => (
                  <ToggleButton key={m.id} value={m.id} sx={{ lineHeight: 1.3 }}>
                    {m.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            )}
            {optionNodes}
          </Stack>
        </Paper>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={mode.inputLabel ?? t('Đầu vào')}
          value={input}
          onChange={setInput}
          placeholder={mode.placeholder}
          noWrap={mode.noWrap}
          actions={
            <>
              {mode.sample !== undefined && (
                <Button size="small" onClick={() => setInput(mode.sample!)}>
                  {t('Mẫu')}
                </Button>
              )}
              {mode.accept && (
                <Tooltip title={t('Mở file')}>
                  <IconButton size="small" onClick={() => fileRef.current?.click()} aria-label={t('Mở file')}>
                    <UploadFileIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip title={t('Xoá')}>
                <span>
                  <IconButton size="small" disabled={!input} onClick={() => setInput('')} aria-label={t('Xoá đầu vào')}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          }
        />
        <Box sx={{ minWidth: 0 }}>
          <CodeField
            label={mode.outputLabel ?? t('Kết quả')}
            value={output}
            noWrap={mode.noWrap}
            error={Boolean(error)}
            actions={
              mode.download && (
                <Tooltip title={t('Tải về')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={!output}
                      onClick={() => downloadText(output, mode.download!.name, mode.download!.mime)}
                      aria-label={t('Tải kết quả về')}
                    >
                      <DownloadIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              )
            }
          />
          {error && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {error}
            </Alert>
          )}
        </Box>
      </Box>

      {mode.accept && (
        <input
          ref={fileRef}
          type="file"
          accept={mode.accept}
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) setInput(await file.text())
          }}
        />
      )}

      {mode.reverse && (
        <Box>
          <Button
            variant="outlined"
            startIcon={<SwapVertIcon />}
            disabled={!output}
            onClick={swap}
            sx={{ whiteSpace: 'normal', textAlign: 'left', py: 1 }}
          >
            {t('Đảo chiều — dùng kết quả làm đầu vào')}
          </Button>
        </Box>
      )}

      {footer?.({ modeId: mode.id, input, output })}
    </Stack>
  )
}
