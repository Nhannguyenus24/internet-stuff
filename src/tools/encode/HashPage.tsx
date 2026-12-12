import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import FileDropzone from '../../components/FileDropzone.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { MONO } from '../../theme.ts'
import { digest, HASH_ALGOS, toBase64, toHex, type HashAlgo } from './hash.ts'
import { t } from '../../i18n/index.ts'

type Source = 'text' | 'file'
type Output = 'hex' | 'HEX' | 'base64'

const enc = new TextEncoder()

export default function HashPage() {
  const [source, setSource] = useState<Source>('text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [fileError, setFileError] = useState('')
  const [hmac, setHmac] = useState(false)
  const [key, setKey] = useState('')
  const [output, setOutput] = useState<Output>('hex')
  const [verify, setVerify] = useState('')
  const [hashes, setHashes] = useState<Partial<Record<HashAlgo, Uint8Array>>>({})

  const data = source === 'text' ? enc.encode(text) : file?.bytes
  const hasInput = source === 'text' ? true : Boolean(file)

  useEffect(() => {
    let alive = true
    const bytes = source === 'text' ? enc.encode(text) : file?.bytes
    if (!bytes) return
    const k = hmac ? enc.encode(key) : undefined
    void Promise.all(HASH_ALGOS.map(async (a) => [a, await digest(a, bytes, k)] as const)).then((list) => {
      if (alive) setHashes(Object.fromEntries(list))
    })
    return () => {
      alive = false
    }
  }, [source, text, file, hmac, key])

  const format = (b: Uint8Array) => (output === 'base64' ? toBase64(b) : output === 'HEX' ? toHex(b).toUpperCase() : toHex(b))
  const wanted = verify.trim().replace(/\s+/g, '')
  const matchOf = (b: Uint8Array) =>
    wanted !== '' && (toHex(b) === wanted.toLowerCase() || toBase64(b) === wanted || toBase64(b).replace(/=+$/, '') === wanted)
  const matched = !data ? undefined : HASH_ALGOS.find((a) => hashes[a] && matchOf(hashes[a]))

  const loadFile = async ([f]: File[]) => {
    setFileError('')
    try {
      setFile({ name: f.name, size: f.size, bytes: new Uint8Array(await f.arrayBuffer()) })
    } catch {
      setFile(null)
      setFileError(t('Không đọc được file này (có thể quá lớn so với bộ nhớ trình duyệt).'))
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo mã Hash')}
        description={t('Tính MD5, SHA-1, SHA-256, SHA-384, SHA-512 và HMAC cho văn bản hoặc file, so khớp với mã có sẵn.')}
      />
      <Section
        title={t('Dữ liệu')}
        action={
          <ToggleButtonGroup exclusive size="small" value={source} onChange={(_, v: Source | null) => v && setSource(v)}>
            <ToggleButton value="text">{t('Văn bản')}</ToggleButton>
            <ToggleButton value="file">{t('File')}</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          {source === 'text' ? (
            <CodeField
              label={t('Văn bản (UTF-8)')}
              value={text}
              onChange={setText}
              placeholder={t('Nhập văn bản cần băm…')}
              minRows={5}
              actions={
                <Button size="small" disabled={!text} onClick={() => setText('')}>
                  {t('Xoá')}
                </Button>
              }
            />
          ) : file ? (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography noWrap title={file.name} sx={{ fontWeight: 500 }}>
                    {file.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatBytes(file.size)}
                  </Typography>
                </Box>
                <Button color="inherit" onClick={() => setFile(null)}>
                  {t('Chọn file khác')}
                </Button>
              </Stack>
            </Paper>
          ) : (
            <FileDropzone
              accept="*/*"
              multiple={false}
              title={t('Kéo thả file vào đây')}
              subtitle={t('hoặc bấm để chọn — file không rời khỏi máy bạn')}
              onFiles={loadFile}
            />
          )}
          {fileError && <Alert severity="error">{fileError}</Alert>}
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControlLabel control={<Switch checked={hmac} onChange={(e) => setHmac(e.target.checked)} />} label="HMAC" />
            {hmac && (
              <TextField
                size="small"
                label={t('Khoá bí mật')}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                sx={{ flexGrow: 1, minWidth: 200 }}
                slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
              />
            )}
            <ToggleButtonGroup exclusive size="small" value={output} onChange={(_, v: Output | null) => v && setOutput(v)}>
              <ToggleButton value="hex">hex</ToggleButton>
              <ToggleButton value="HEX">HEX</ToggleButton>
              <ToggleButton value="base64">Base64</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Section>

      <Section title={hmac ? t('Kết quả HMAC') : t('Kết quả')}>
        <Stack spacing={2}>
          <Box>
            {HASH_ALGOS.map((a) => {
              const b = hashes[a]
              const value = hasInput && b && data ? format(b) : ''
              const hit = value !== '' && b ? matchOf(b) : false
              return (
                <Stack
                  key={a}
                  direction="row"
                  spacing={1}
                  sx={{
                    alignItems: 'center',
                    py: 0.75,
                    px: 1,
                    borderRadius: 1,
                    borderBottom: 1,
                    borderColor: 'divider',
                    bgcolor: hit ? 'success.main' : undefined,
                    color: hit ? 'success.contrastText' : undefined,
                  }}
                >
                  <Typography variant="body2" sx={{ width: '5.5rem', flexShrink: 0, fontWeight: 600 }}>
                    {hmac ? `HMAC-${a}` : a}
                  </Typography>
                  <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere', fontFamily: MONO, fontSize: '0.9375rem' }}>
                    {value || '—'}
                  </Typography>
                  {hit && <CheckCircleIcon fontSize="small" />}
                  <CopyButton text={value} />
                </Stack>
              )
            })}
          </Box>
          <TextField
            label={t('So khớp với mã hash')}
            value={verify}
            onChange={(e) => setVerify(e.target.value)}
            placeholder={t('Dán mã hash cần kiểm tra (hex hoặc Base64)…')}
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
          />
          {wanted !== '' &&
            (matched ? (
              <Alert severity="success">{t('Khớp với {algo}.', { algo: hmac ? `HMAC-${matched}` : matched })}</Alert>
            ) : (
              <Alert severity="warning">{t('Không khớp với thuật toán nào.')}</Alert>
            ))}
          <Typography variant="caption" color="text.secondary">
            {t('MD5 và SHA-1 đã không còn an toàn trước tấn công va chạm — chỉ nên dùng để kiểm tra file, không dùng cho mật khẩu hay chữ ký.')}
          </Typography>
        </Stack>
      </Section>
    </Stack>
  )
}
