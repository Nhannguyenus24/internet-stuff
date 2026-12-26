import { useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import UploadFileIcon from '@mui/icons-material/UploadFileOutlined'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { lookupExt, MIME_GROUPS, MIME_TYPES, type MimeGroup } from './mime.ts'

export default function MimeTypesPage() {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MimeGroup | null>(null)
  const [file, setFile] = useState<{ name: string; type: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return MIME_TYPES.filter((m) => {
      if (group && m.group !== group) return false
      if (!q) return true
      // image/* → mọi kiểu image/…
      if (/^[a-z]+\/\*$/.test(q)) return m.mime.startsWith(q.slice(0, -1))
      if (q.includes('/')) return m.mime.includes(q)
      const ext = q.replace(/^.*\./, '')
      if (q.startsWith('.')) return m.exts.includes(ext)
      if (q.includes('.')) return m.exts.includes(ext) || m.mime.includes(q)
      return m.exts.some((e) => e.startsWith(q)) || m.mime.includes(q) || m.name.toLowerCase().includes(q)
    })
  }, [query, group])

  const fileMatch = file ? lookupExt(file.name) : undefined

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tra cứu MIME type')}
        description={t('Tìm MIME type (Content-Type) theo đuôi file và ngược lại — dùng khi cấu hình máy chủ web, viết API tải file, đặt thuộc tính accept.')}
      />

      <Stack spacing={1.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            fullWidth
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Gõ đuôi file (.png), tên file (bao-cao.docx) hoặc MIME type (application/json, image/*)')}
            slotProps={{
              htmlInput: { 'aria-label': t('Tìm MIME type'), spellCheck: false },
              input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> },
            }}
          />
          <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => fileRef.current?.click()} sx={{ flexShrink: 0 }}>
            {t('Kiểm tra một file')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) setFile({ name: f.name, type: f.type })
            }}
          />
        </Stack>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Chip label={t('Tất cả')} color={group === null ? 'primary' : 'default'} variant={group === null ? 'filled' : 'outlined'} onClick={() => setGroup(null)} />
          {(Object.keys(MIME_GROUPS) as MimeGroup[]).map((g) => (
            <Chip
              key={g}
              label={MIME_GROUPS[g]}
              color={group === g ? 'primary' : 'default'}
              variant={group === g ? 'filled' : 'outlined'}
              onClick={() => setGroup(group === g ? null : g)}
            />
          ))}
        </Stack>
      </Stack>

      {file && (
        <Alert severity="info" onClose={() => setFile(null)}>
          {tRich('<b>{name}</b> — trình duyệt nhận là <code>{type}</code>; theo đuôi file: <code>{ext}</code>.', {
            b: (c) => <b>{c}</b>,
            code: (c) => <Box component="code" sx={{ fontFamily: MONO }}>{c}</Box>,
            name: file.name,
            type: file.type || t('(không rõ)'),
            ext: fileMatch?.mime ?? t('(không có trong bảng)'),
          })}
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            {t('Trình duyệt đoán kiểu chỉ dựa vào đuôi file, không đọc nội dung — file bị đổi đuôi vẫn bị nhận sai.')}
          </Typography>
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t('Đuôi file')}</TableCell>
              <TableCell>MIME type</TableCell>
              <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{t('Định dạng')}</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{t('Nhóm')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {list.map((m) => (
              <TableRow key={m.exts[0] + m.mime} hover>
                <TableCell sx={{ fontFamily: MONO, whiteSpace: 'nowrap' }}>{m.exts.map((e) => `.${e}`).join(' ')}</TableCell>
                <TableCell sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>
                  <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
                    <span>{m.mime}</span>
                    <CopyButton text={m.mime} />
                  </Stack>
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{m.name}</TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{MIME_GROUPS[m.group]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {list.length === 0 && (
          <Typography color="text.secondary" sx={{ p: 2 }}>
            {t('Không có kiểu nào khớp.')}
          </Typography>
        )}
      </Paper>
    </Stack>
  )
}
