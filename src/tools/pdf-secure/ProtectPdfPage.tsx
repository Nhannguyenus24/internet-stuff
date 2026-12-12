import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Collapse from '@mui/material/Collapse'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import LockIcon from '@mui/icons-material/Lock'
import ToolHeader from '../../components/ToolHeader.tsx'
import { ResultCard, type OutputFile } from '../pdf/parts.tsx'
import { pdfBlob } from '../pdf/lib.ts'
import { protectArgs, type Permissions } from './gs.ts'
import { runGhostscript } from './gsClient.ts'
import { baseName, errorMessage, type PdfInfo } from './inspect.ts'
import PasswordField from './PasswordField.tsx'
import { PageProgress, SecurePdfInput } from './parts.tsx'
import { t, tRich } from '../../i18n/index.ts'

/** Mật khẩu chủ sở hữu ngẫu nhiên khi người dùng không đặt riêng (để hạn chế quyền vẫn có hiệu lực). */
function randomPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return btoa(String.fromCharCode(...bytes)).replace(/[^A-Za-z0-9]/g, '')
}

export default function ProtectPdfPage() {
  const [info, setInfo] = useState<PdfInfo | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [advanced, setAdvanced] = useState(false)
  const [ownerPassword, setOwnerPassword] = useState('')
  const [perms, setPerms] = useState<Permissions>({ print: true, copy: true, modify: true })
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ page: 0, total: 0 })
  const [error, setError] = useState('')
  const [output, setOutput] = useState<OutputFile | null>(null)

  const reset = () => {
    setOutput(null)
    setError('')
  }

  const mismatch = confirm !== '' && confirm !== password
  const ownerSame = advanced && ownerPassword !== '' && ownerPassword === password
  const restricting = advanced && (!perms.print || !perms.copy || !perms.modify)
  const canRun = !!info && !info.needsPassword && password !== '' && password === confirm && !ownerSame && !busy

  const run = async () => {
    if (!info) return
    setBusy(true)
    setProgress({ page: 0, total: 0 })
    reset()
    try {
      const out = await runGhostscript(
        info.bytes,
        protectArgs({
          userPassword: password,
          ownerPassword: advanced && ownerPassword ? ownerPassword : randomPassword(),
          permissions: advanced ? perms : { print: true, copy: true, modify: true },
        }),
        (page, total) => setProgress({ page, total }),
      )
      setOutput({
        name: `${baseName(info.file.name)}-mat-khau.pdf`,
        blob: pdfBlob(out),
        detail: t('đã đặt mật khẩu'),
      })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const togglePerm = (key: keyof Permissions) => {
    setPerms((p) => ({ ...p, [key]: !p[key] }))
    reset()
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đặt mật khẩu PDF')}
        description={t(
          'Khoá file PDF bằng mật khẩu: ai mở file cũng phải nhập đúng mật khẩu. Có thể hạn chế in, sao chép và chỉnh sửa.',
        )}
        note={t('Mã hoá ngay trên máy bạn — file và mật khẩu không được gửi đi đâu cả.')}
      />
      <SecurePdfInput
        info={info}
        disabled={busy}
        onChange={(i) => {
          setInfo(i)
          reset()
        }}
      />

      {info?.needsPassword && (
        <Alert severity="warning">
          {tRich('File này đã có mật khẩu. Hãy <link>gỡ mật khẩu</link> trước rồi đặt mật khẩu mới.', {
            link: (c) => (
              <Link component={RouterLink} to="/pdf/unlock">
                {c}
              </Link>
            ),
          })}
        </Alert>
      )}

      {info && !info.needsPassword && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <PasswordField
                label={t('Mật khẩu mở file')}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  reset()
                }}
                disabled={busy}
                fullWidth
              />
              <PasswordField
                label={t('Nhập lại mật khẩu')}
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value)
                  reset()
                }}
                error={mismatch}
                helperText={mismatch ? t('Hai mật khẩu chưa khớp.') : ' '}
                disabled={busy}
                fullWidth
              />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t('Hãy ghi nhớ mật khẩu này — nếu quên, không ai (kể cả chúng tôi) mở lại được file.')}
            </Typography>

            <FormControlLabel
              control={<Switch checked={advanced} onChange={(e) => setAdvanced(e.target.checked)} disabled={busy} />}
              label={t('Hạn chế quyền (in, sao chép, chỉnh sửa)')}
            />
            <Collapse in={advanced} unmountOnExit>
              <Stack spacing={2}>
                <FormGroup>
                  <FormControlLabel
                    control={<Checkbox checked={perms.print} onChange={() => togglePerm('print')} />}
                    label={t('Cho phép in')}
                  />
                  <FormControlLabel
                    control={<Checkbox checked={perms.copy} onChange={() => togglePerm('copy')} />}
                    label={t('Cho phép sao chép chữ và hình')}
                  />
                  <FormControlLabel
                    control={<Checkbox checked={perms.modify} onChange={() => togglePerm('modify')} />}
                    label={t('Cho phép chỉnh sửa, ghi chú, điền form')}
                  />
                </FormGroup>
                <PasswordField
                  label={t('Mật khẩu chủ sở hữu (không bắt buộc)')}
                  value={ownerPassword}
                  onChange={(e) => {
                    setOwnerPassword(e.target.value)
                    reset()
                  }}
                  error={ownerSame}
                  helperText={
                    ownerSame
                      ? t('Mật khẩu chủ sở hữu phải khác mật khẩu mở file.')
                      : t('Dùng để gỡ các hạn chế sau này. Để trống thì app tạo một mật khẩu ngẫu nhiên.')
                  }
                  disabled={busy}
                  fullWidth
                />
                {restricting && (
                  <Typography variant="body2" color="text.secondary">
                    {t(
                      'Lưu ý: hạn chế quyền chỉ có tác dụng với phần mềm đọc PDF tôn trọng chuẩn (Adobe, trình duyệt…), không phải lớp bảo vệ tuyệt đối.',
                    )}
                  </Typography>
                )}
              </Stack>
            </Collapse>
          </Stack>
        </Paper>
      )}

      {busy && <PageProgress {...progress} />}
      {error && <Alert severity="error">{t('Không đặt được mật khẩu. {error}', { error })}</Alert>}

      {info && !info.needsPassword && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <Button variant="contained" size="large" startIcon={<LockIcon />} disabled={!canRun} onClick={run}>
            {t('Đặt mật khẩu')}
          </Button>
          {password === '' && (
            <Typography variant="body2" color="text.secondary">
              {t('Nhập mật khẩu ở trên trước.')}
            </Typography>
          )}
        </Stack>
      )}

      {output && <ResultCard output={output} />}
      {output && (
        <Typography variant="body2" color="text.secondary">
          {t('File được mã hoá chuẩn PDF (RC4 128 bit), mở được bằng mọi trình đọc PDF thông dụng.')}
        </Typography>
      )}
    </Stack>
  )
}
