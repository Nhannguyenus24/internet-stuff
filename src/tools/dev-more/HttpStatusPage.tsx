import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { removeDiacritics } from '../text/lib.ts'
import { HTTP_STATUSES, STATUS_CLASSES } from './httpStatus.ts'

const norm = (s: string) => removeDiacritics(s).toLowerCase()

export default function HttpStatusPage() {
  const [query, setQuery] = useState('')
  const [cls, setCls] = useState<number | null>(null)

  const list = useMemo(() => {
    const q = norm(query.trim())
    // "4xx", "5**" → lọc theo nhóm
    const group = /^([1-5])(?:xx|\*\*)$/.exec(q)
    return HTTP_STATUSES.filter((s) => {
      if (cls !== null && Math.floor(s.code / 100) !== cls) return false
      if (!q) return true
      if (group) return Math.floor(s.code / 100) === Number(group[1])
      if (/^\d+$/.test(q)) return String(s.code).startsWith(q)
      return norm(`${s.code} ${s.phrase} ${s.desc} ${s.causes ?? ''} ${s.spec}`).includes(q)
    })
  }, [query, cls])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tra cứu mã trạng thái HTTP')}
        description={t('Mọi mã trạng thái HTTP chuẩn (và vài mã của nginx, Cloudflare) kèm giải thích tiếng Việt và nguyên nhân thường gặp.')}
      />

      <Stack spacing={1.5}>
        <TextField
          fullWidth
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Tìm theo mã (404), tên (Not Found) hoặc mô tả (đăng nhập, cache…)')}
          slotProps={{
            htmlInput: { 'aria-label': t('Tìm mã trạng thái') },
            input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
          }}
        />
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Chip label={t('Tất cả')} color={cls === null ? 'primary' : 'default'} variant={cls === null ? 'filled' : 'outlined'} onClick={() => setCls(null)} />
          {STATUS_CLASSES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              color={cls === c.id ? c.color : 'default'}
              variant={cls === c.id ? 'filled' : 'outlined'}
              onClick={() => setCls(cls === c.id ? null : c.id)}
            />
          ))}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {t('{count} mã', { count: list.length })}
        </Typography>
      </Stack>

      <Stack spacing={1.5}>
        {list.map((s) => {
          const c = STATUS_CLASSES[Math.floor(s.code / 100) - 1]
          return (
            <Paper key={s.code} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderLeft: 4, borderLeftColor: `${c.color}.main` }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
                <Typography sx={{ fontFamily: MONO, fontWeight: 700, fontSize: '1.5rem', color: `${c.color}.main`, minWidth: '3.2ch', lineHeight: 1.2 }}>
                  {s.code}
                </Typography>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                    <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
                      {s.phrase}
                    </Typography>
                    <Chip size="small" variant="outlined" label={s.spec} />
                    {s.unofficial && <Chip size="small" color="warning" variant="outlined" label={t('Không chuẩn')} />}
                  </Stack>
                  <Typography sx={{ mt: 0.5 }}>{s.desc}</Typography>
                  {s.causes && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      <b>{t('Thường gặp:')}</b> {s.causes}
                    </Typography>
                  )}
                </Box>
                <CopyButton text={`${s.code} ${s.phrase}`} />
              </Stack>
            </Paper>
          )
        })}
        {list.length === 0 && <Typography color="text.secondary">{t('Không có mã nào khớp.')}</Typography>}
      </Stack>
    </Stack>
  )
}
