import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import ToolHeader from '../../components/ToolHeader.tsx'
import { ResultCard, type OutputFile } from '../pdf/parts.tsx'
import { pdfBlob } from '../pdf/lib.ts'
import { unlockArgs } from './gs.ts'
import { runGhostscript } from './gsClient.ts'
import { baseName, errorMessage, openWithPdfjs, type PdfInfo } from './inspect.ts'
import PasswordField from './PasswordField.tsx'
import { PageProgress, SecurePdfInput } from './parts.tsx'
import { t } from '../../i18n/index.ts'

export default function UnlockPdfPage() {
  const [info, setInfo] = useState<PdfInfo | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ page: 0, total: 0 })
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)

  const reset = () => {
    setOutput(null)
    setError('')
  }

  const unprotected = !!info && !info.encrypted && !info.restricted && !info.needsPassword

  const run = async () => {
    if (!info) return
    setBusy(true)
    setProgress({ page: 0, total: 0 })
    reset()
    try {
      if (info.needsPassword) {
        // Kiểm mật khẩu trước bằng pdf.js — Ghostscript sai mật khẩu vẫn ra file (trắng)
        const doc = await openWithPdfjs(info.bytes, password)
        await doc.loadingTask.destroy()
      }
      const out = await runGhostscript(info.bytes, unlockArgs(info.needsPassword ? password : ''), (page, total) =>
        setProgress({ page, total }),
      )
      setOutput({
        name: `${baseName(info.file.name)}-da-mo-khoa.pdf`,
        blob: pdfBlob(out),
        detail: t('đã gỡ mật khẩu'),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Gỡ mật khẩu PDF')}
        description={t(
          'Bỏ mật khẩu mở file và các hạn chế in, sao chép, chỉnh sửa của PDF — với file bạn có quyền và biết mật khẩu.',
        )}
        note={t('Xử lý ngay trên máy bạn — file và mật khẩu không được gửi đi đâu cả.')}
      />
      <SecurePdfInput
        info={info}
        disabled={busy}
        onChange={(i) => {
          setInfo(i)
          setPassword('')
          reset()
        }}
      />

      {unprotected && (
        <Alert severity="info">{t('File này không có mật khẩu hay hạn chế nào — không cần gỡ.')}</Alert>
      )}

      {info && !unprotected && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          {info.needsPassword ? (
            <Stack spacing={1.5}>
              <Typography>{t('File này cần mật khẩu để mở. Nhập mật khẩu bạn được cung cấp:')}</Typography>
              <PasswordField
                label={t('Mật khẩu của file')}
                value={password}
                autoFocus
                onChange={(e) => {
                  setPassword(e.target.value)
                  reset()
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && password && !busy) void run()
                }}
                disabled={busy}
                fullWidth
              />
            </Stack>
          ) : (
            <Typography>
              {t('File mở được không cần mật khẩu nhưng bị hạn chế quyền (in, sao chép hoặc chỉnh sửa). Bấm nút bên dưới để gỡ các hạn chế này.')}
            </Typography>
          )}
        </Paper>
      )}

      {busy && <PageProgress {...progress} />}
      {error && <Alert severity="error">{t('Không gỡ được mật khẩu. {error}', { error })}</Alert>}

      {info && !unprotected && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Button
            variant="contained"
            size="large"
            startIcon={<LockOpenIcon />}
            disabled={busy || (info.needsPassword && password === '')}
            onClick={run}
          >
            {t('Gỡ mật khẩu')}
          </Button>
        </Stack>
      )}

      {output && <ResultCard output={output} />}
      <Typography variant="body2" color="text.secondary">
        {t('Công cụ này không bẻ khoá mật khẩu. Chỉ dùng với tài liệu của bạn hoặc tài liệu bạn được phép mở.')}
      </Typography>
    </Stack>
  )
}
