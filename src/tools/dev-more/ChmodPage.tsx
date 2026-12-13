import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { ResultRow } from '../text/ui.tsx'
import {
  applySymbolic,
  parseOctal,
  parseSymbolic,
  SETGID,
  SETUID,
  shellQuote,
  STICKY,
  toOctal,
  toSymbolic,
  toSymbolicExpr,
} from './chmod.ts'

const PRESETS: { mode: number; hint: string }[] = [
  { mode: 0o644, hint: t('File thường: chủ sửa được, người khác chỉ đọc') },
  { mode: 0o755, hint: t('Thư mục, script chạy được') },
  { mode: 0o600, hint: t('File bí mật: chỉ chủ đọc/ghi (khoá SSH, .env)') },
  { mode: 0o700, hint: t('Thư mục riêng của chủ (~/.ssh)') },
  { mode: 0o664, hint: t('File dùng chung trong nhóm') },
  { mode: 0o775, hint: t('Thư mục dùng chung trong nhóm') },
  { mode: 0o400, hint: t('Chỉ đọc, kể cả với chủ') },
  { mode: 0o777, hint: t('Ai cũng toàn quyền — tránh dùng') },
  { mode: 0o1777, hint: t('Thư mục chung kiểu /tmp (sticky)') },
  { mode: 0o2775, hint: t('Thư mục nhóm: file mới thừa hưởng nhóm (setgid)') },
  { mode: 0o4755, hint: t('Chương trình chạy với quyền chủ (setuid, vd. passwd)') },
]

const WHO = [
  { label: t('Chủ sở hữu (u)'), shift: 6 },
  { label: t('Nhóm (g)'), shift: 3 },
  { label: t('Người khác (o)'), shift: 0 },
]
const PERMS = [
  { label: t('Đọc (r)'), bit: 4 },
  { label: t('Ghi (w)'), bit: 2 },
  { label: t('Chạy (x)'), bit: 1 },
]
const SPECIAL = [
  { label: 'setuid', bit: SETUID, hint: t('Chạy file với quyền của chủ file') },
  { label: 'setgid', bit: SETGID, hint: t('Chạy với quyền nhóm; với thư mục: file mới thuộc nhóm của thư mục') },
  { label: 'sticky', bit: STICKY, hint: t('Trong thư mục: chỉ chủ file mới xoá / đổi tên được file của mình') },
]

function describe(bits: number): string {
  const parts = [bits & 4 ? t('đọc') : '', bits & 2 ? t('ghi') : '', bits & 1 ? t('chạy') : ''].filter(Boolean)
  return parts.length ? parts.join(', ') : t('không có quyền')
}

export default function ChmodPage() {
  const [mode, setMode] = useState(0o755)
  const [octalDraft, setOctalDraft] = useState<string | null>(null)
  const [symDraft, setSymDraft] = useState<string | null>(null)
  const [expr, setExpr] = useState('')
  const [exprError, setExprError] = useState(false)
  const [file, setFile] = useState('ten-file')
  const [isDir, setIsDir] = useState(false)
  const [recursive, setRecursive] = useState(false)

  const update = (m: number) => {
    setMode(m & 0o7777)
    setOctalDraft(null)
    setSymDraft(null)
  }
  const toggle = (bit: number) => update(mode ^ bit)

  const octal = toOctal(mode)
  const target = shellQuote(file.trim() || (isDir ? 'thu-muc' : 'ten-file'))
  const flag = recursive ? '-R ' : ''
  const octalInvalid = octalDraft !== null && parseOctal(octalDraft) === null
  const symInvalid = symDraft !== null && parseSymbolic(symDraft) === null

  const applyExpr = () => {
    const m = applySymbolic(mode, expr, isDir)
    if (m === null) {
      setExprError(true)
      return
    }
    setExprError(false)
    update(m)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tính quyền chmod')}
        description={t('Tick quyền đọc / ghi / chạy để ra số bát phân (755) và ký hiệu (rwxr-xr-x), hoặc gõ một dạng để xem dạng kia — kèm setuid, setgid, sticky và lệnh chmod sẵn để chép.')}
      />

      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
        {PRESETS.map((p) => (
          <Chip
            key={p.mode}
            label={toOctal(p.mode)}
            title={p.hint}
            color={p.mode === mode ? 'primary' : 'default'}
            variant={p.mode === mode ? 'filled' : 'outlined'}
            onClick={() => update(p.mode)}
            sx={{ fontFamily: MONO, fontSize: '0.9375rem' }}
          />
        ))}
      </Stack>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Section title={t('Quyền')}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ '& td, & th': { px: 1 } }}>
              <TableHead>
                <TableRow>
                  <TableCell />
                  {PERMS.map((p) => (
                    <TableCell key={p.bit} align="center">
                      {p.label}
                    </TableCell>
                  ))}
                  <TableCell align="center">{t('Số')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {WHO.map((w) => (
                  <TableRow key={w.shift}>
                    <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                      {w.label}
                    </TableCell>
                    {PERMS.map((p) => (
                      <TableCell key={p.bit} align="center" padding="checkbox">
                        <Checkbox
                          checked={Boolean(mode & (p.bit << w.shift))}
                          onChange={() => toggle(p.bit << w.shift)}
                          slotProps={{ input: { 'aria-label': `${w.label} — ${p.label}` } }}
                        />
                      </TableCell>
                    ))}
                    <TableCell align="center" sx={{ fontFamily: MONO, fontSize: '1.125rem', fontWeight: 700 }}>
                      {(mode >> w.shift) & 7}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5 }}>
            {t('Bit đặc biệt')}
          </Typography>
          <Stack spacing={0.5}>
            {SPECIAL.map((s) => (
              <FormControlLabel
                key={s.bit}
                control={<Checkbox checked={Boolean(mode & s.bit)} onChange={() => toggle(s.bit)} />}
                label={
                  <span>
                    <Box component="span" sx={{ fontFamily: MONO, fontWeight: 700 }}>
                      {s.label}
                    </Box>{' '}
                    <Typography component="span" variant="body2" color="text.secondary">
                      — {s.hint}
                    </Typography>
                  </span>
                }
              />
            ))}
          </Stack>
        </Section>

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <Section title={t('Số và ký hiệu')}>
            <Stack spacing={2}>
              <TextField
                label={t('Số bát phân')}
                value={octalDraft ?? octal}
                error={octalInvalid}
                helperText={octalInvalid ? t('Gõ 3 hoặc 4 chữ số từ 0 đến 7, vd. 755 hoặc 4755') : undefined}
                onChange={(e) => {
                  const v = e.target.value
                  setOctalDraft(v)
                  const m = parseOctal(v)
                  if (m !== null) {
                    setMode(m)
                    setSymDraft(null)
                  }
                }}
                onBlur={() => !octalInvalid && setOctalDraft(null)}
                slotProps={{ htmlInput: { inputMode: 'numeric', spellCheck: false, style: { fontFamily: MONO, fontSize: '1.5rem', fontWeight: 700 } } }}
              />
              <TextField
                label={t('Ký hiệu (như ls -l)')}
                value={symDraft ?? (isDir ? 'd' : '-') + toSymbolic(mode)}
                error={symInvalid}
                helperText={symInvalid ? t('Dạng rwxr-xr-x hoặc -rwxr-xr-x (dùng s, S, t, T cho bit đặc biệt)') : undefined}
                onChange={(e) => {
                  const v = e.target.value
                  setSymDraft(v)
                  const m = parseSymbolic(v)
                  if (m !== null) {
                    setMode(m)
                    setOctalDraft(null)
                    if (/^[d-]/.test(v.trim()) && v.trim().length >= 10) setIsDir(v.trim()[0] === 'd')
                  }
                }}
                onBlur={() => !symInvalid && setSymDraft(null)}
                slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO, fontSize: '1.5rem', fontWeight: 700 } } }}
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                <TextField
                  fullWidth
                  size="small"
                  label={t('Áp biểu thức chmod')}
                  placeholder="u+x,go-w"
                  value={expr}
                  error={exprError}
                  helperText={exprError ? t('Biểu thức không hợp lệ — vd. u+x, go-w, a=r, u=rwx,g=rx,o=') : t('Vd. u+x, go-w, a+r, o=, g+s, +t')}
                  onChange={(e) => {
                    setExpr(e.target.value)
                    setExprError(false)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && applyExpr()}
                  slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
                />
                <Button variant="outlined" disabled={!expr.trim()} onClick={applyExpr} sx={{ flexShrink: 0, height: 40 }}>
                  {t('Áp dụng')}
                </Button>
              </Stack>
            </Stack>
          </Section>

          <Section title={t('Ý nghĩa')}>
            <Stack spacing={0.75}>
              {WHO.map((w) => (
                <Typography key={w.shift} variant="body2">
                  <b>{w.label}:</b> {describe((mode >> w.shift) & 7)}
                </Typography>
              ))}
            </Stack>
            {(mode & 0o002) !== 0 && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                {t('Ai cũng ghi được vào đây — trên máy chủ web, quyền này dễ bị lợi dụng để chèn mã độc. Thường 755 (thư mục) và 644 (file) là đủ.')}
              </Alert>
            )}
            {(mode & SETUID) !== 0 && (
              <Alert severity="info" sx={{ mt: 2 }}>
                {t('setuid làm chương trình chạy với quyền của chủ file (thường là root) — chỉ đặt cho chương trình bạn tin tưởng tuyệt đối.')}
              </Alert>
            )}
          </Section>
        </Stack>
      </Box>

      <Section title={t('Lệnh chmod')}>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <TextField
              size="small"
              label={t('Tên file / thư mục')}
              value={file}
              onChange={(e) => setFile(e.target.value)}
              sx={{ flex: '1 1 220px', maxWidth: 360 }}
              slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
            />
            <ToggleButtonGroup exclusive size="small" color="primary" value={isDir ? 'dir' : 'file'} onChange={(_, v: string | null) => v && setIsDir(v === 'dir')} aria-label={t('Loại')}>
              <ToggleButton value="file">{t('Tệp')}</ToggleButton>
              <ToggleButton value="dir">{t('Thư mục')}</ToggleButton>
            </ToggleButtonGroup>
            <FormControlLabel control={<Switch checked={recursive} onChange={(e) => setRecursive(e.target.checked)} />} label={t('Áp cho cả thư mục con (-R)')} />
          </Stack>
          <Box>
            <ResultRow label={t('Dạng số')} value={`chmod ${flag}${octal} ${target}`} />
            <ResultRow label={t('Dạng ký hiệu')} value={`chmod ${flag}${toSymbolicExpr(mode)} ${target}`} />
            <ResultRow label="ls -l" value={`${isDir ? 'd' : '-'}${toSymbolic(mode)}`} />
            {recursive && (
              <ResultRow
                label={t('Chỉ file / chỉ thư mục')}
                value={`find ${target} -type ${isDir ? 'd' : 'f'} -exec chmod ${octal} {} +`}
              />
            )}
          </Box>
        </Stack>
      </Section>
    </Stack>
  )
}
