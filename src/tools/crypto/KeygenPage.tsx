import { useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import KeyIcon from '@mui/icons-material/Key'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { ResultRow } from '../text/ui.tsx'
import { generateKeyPair, opensshPrivateKey, opensshPublicKey, supportsEd25519, type KeyAlgo, type KeyPairOut } from './keys.ts'

type View = 'openssh' | 'pem' | 'jwk'
type PemFormat = 'pkcs8' | 'pkcs1'

const LABELS: Record<KeyAlgo, string> = {
  'RSA-2048': 'RSA 2048 bit',
  'RSA-3072': 'RSA 3072 bit',
  'RSA-4096': 'RSA 4096 bit',
  'P-256': 'ECDSA P-256 (nistp256)',
  'P-384': 'ECDSA P-384 (nistp384)',
  'P-521': 'ECDSA P-521 (nistp521)',
  Ed25519: 'Ed25519',
}

/** Tên file giống ssh-keygen: id_rsa, id_ecdsa, id_ed25519 */
const sshFile = (a: KeyAlgo) => (a.startsWith('RSA') ? 'id_rsa' : a === 'Ed25519' ? 'id_ed25519' : 'id_ecdsa')

function Download({ text, name }: { text: string; name: string }) {
  return (
    <Button size="small" startIcon={<DownloadIcon fontSize="small" />} onClick={() => downloadText(text, name)}>
      {name}
    </Button>
  )
}

export default function KeygenPage() {
  const [algo, setAlgo] = useState<KeyAlgo>('Ed25519')
  const [edOk, setEdOk] = useState<boolean | null>(null)
  const [comment, setComment] = useState('user@example.com')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [keys, setKeys] = useState<KeyPairOut | null>(null)
  const [view, setView] = useState<View>('openssh')
  const [pemFormat, setPemFormat] = useState<PemFormat>('pkcs8')

  useEffect(() => {
    void supportsEd25519().then((ok) => {
      setEdOk(ok)
      if (!ok) setAlgo((a) => (a === 'Ed25519' ? 'P-256' : a))
    })
  }, [])

  const generate = async () => {
    setBusy(true)
    setError('')
    try {
      setKeys(await generateKeyPair(algo, comment))
      setPemFormat('pkcs8')
    } catch (e) {
      setError(t('Không tạo được khoá: {message}', { message: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  // Chú thích (comment) có thể sửa sau khi tạo — dựng lại dạng OpenSSH
  const ssh = useMemo(
    () =>
      keys
        ? { pub: opensshPublicKey(keys.algo, keys.privateJwk, comment), priv: opensshPrivateKey(keys.algo, keys.privateJwk, comment) }
        : null,
    [keys, comment],
  )

  const isRsa = keys?.algo.startsWith('RSA')
  const pemPrivate = keys ? (pemFormat === 'pkcs1' && keys.privatePkcs1 ? keys.privatePkcs1 : keys.privatePkcs8) : ''
  const pemPublic = keys ? (pemFormat === 'pkcs1' && keys.publicPkcs1 ? keys.publicPkcs1 : keys.publicSpki) : ''

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo cặp khoá RSA / SSH')}
        description={t('Sinh cặp khoá RSA, ECDSA hoặc Ed25519 và xuất ra dạng OpenSSH (authorized_keys), PEM (PKCS#8 / SPKI / PKCS#1) và JWK, kèm vân tay SHA256.')}
        note={t('Khoá được sinh bằng Web Crypto ngay trong trình duyệt — khoá riêng không bao giờ rời khỏi máy bạn và không được lưu lại sau khi đóng trang.')}
      />

      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              label={t('Loại khoá')}
              value={algo}
              onChange={(e) => setAlgo(e.target.value as KeyAlgo)}
              sx={{ minWidth: 260 }}
            >
              <ListSubheader>{t('Khuyên dùng')}</ListSubheader>
              <MenuItem value="Ed25519" disabled={edOk === false}>
                {LABELS.Ed25519}
                {edOk === false && ` — ${t('trình duyệt này chưa hỗ trợ')}`}
              </MenuItem>
              <ListSubheader>RSA</ListSubheader>
              {(['RSA-2048', 'RSA-3072', 'RSA-4096'] as const).map((a) => (
                <MenuItem key={a} value={a}>
                  {LABELS[a]}
                </MenuItem>
              ))}
              <ListSubheader>ECDSA</ListSubheader>
              {(['P-256', 'P-384', 'P-521'] as const).map((a) => (
                <MenuItem key={a} value={a}>
                  {LABELS[a]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label={t('Chú thích (comment)')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="user@laptop"
              sx={{ flexGrow: 1 }}
              helperText={t('Thường là email hoặc tên máy — hiện ở cuối khoá công khai OpenSSH.')}
            />
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Button variant="contained" startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <KeyIcon />} disabled={busy} onClick={generate}>
              {keys ? t('Tạo cặp khoá mới') : t('Tạo cặp khoá')}
            </Button>
            {busy && algo === 'RSA-4096' && (
              <Typography variant="body2" color="text.secondary">
                {t('RSA 4096 bit có thể mất vài giây…')}
              </Typography>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {t('Ed25519 ngắn, nhanh và an toàn — lựa chọn tốt nhất cho SSH hiện nay. Chọn RSA 3072/4096 khi hệ thống cũ chưa hỗ trợ Ed25519.')}
          </Typography>
        </Stack>
      </Section>

      {error && <Alert severity="error">{error}</Alert>}

      {keys && ssh && (
        <Section
          title={LABELS[keys.algo]}
          action={
            <Tabs value={view} onChange={(_, v: View) => setView(v)} variant="scrollable" allowScrollButtonsMobile>
              <Tab value="openssh" label="OpenSSH" />
              <Tab value="pem" label="PEM" />
              <Tab value="jwk" label="JWK" />
            </Tabs>
          }
        >
          <Stack spacing={2}>
            <Box>
              <ResultRow label={t('Vân tay SHA256')} value={keys.fingerprintSha256} />
              <ResultRow label={t('Vân tay MD5')} value={keys.fingerprintMd5} />
            </Box>

            {view === 'openssh' && (
              <>
                <CodeField
                  label={t('Khoá công khai (dán vào ~/.ssh/authorized_keys, GitHub, GitLab…)')}
                  value={ssh.pub}
                  minRows={2}
                  maxRows={6}
                  actions={<Download text={`${ssh.pub}\n`} name={`${sshFile(keys.algo)}.pub`} />}
                />
                <CodeField
                  label={t('Khoá riêng — giữ bí mật!')}
                  value={ssh.priv}
                  minRows={6}
                  maxRows={14}
                  noWrap
                  actions={<Download text={ssh.priv} name={sshFile(keys.algo)} />}
                />
                <Typography variant="body2" color="text.secondary">
                  {tRich(
                    'Lưu khoá riêng vào <c>~/.ssh/{file}</c> rồi chạy <c>chmod 600 ~/.ssh/{file}</c>. Khoá chưa đặt mật khẩu — có thể thêm bằng <c>ssh-keygen -p -f ~/.ssh/{file}</c>.',
                    { c: (s) => <code>{s}</code>, file: sshFile(keys.algo) },
                  )}
                </Typography>
              </>
            )}

            {view === 'pem' && (
              <>
                {isRsa && (
                  <ToggleButtonGroup exclusive size="small" value={pemFormat} onChange={(_, v: PemFormat | null) => v && setPemFormat(v)}>
                    <ToggleButton value="pkcs8">PKCS#8 / SPKI</ToggleButton>
                    <ToggleButton value="pkcs1">PKCS#1 (RSA)</ToggleButton>
                  </ToggleButtonGroup>
                )}
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
                  <CodeField
                    label={pemFormat === 'pkcs1' && isRsa ? t('Khoá công khai (PKCS#1)') : t('Khoá công khai (SPKI)')}
                    value={pemPublic}
                    minRows={8}
                    maxRows={14}
                    noWrap
                    actions={<Download text={pemPublic} name="public.pem" />}
                  />
                  <CodeField
                    label={pemFormat === 'pkcs1' && isRsa ? t('Khoá riêng (PKCS#1)') : t('Khoá riêng (PKCS#8)')}
                    value={pemPrivate}
                    minRows={8}
                    maxRows={14}
                    noWrap
                    actions={<Download text={pemPrivate} name="private.pem" />}
                  />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {t('PKCS#8 / SPKI là dạng chuẩn dùng được với OpenSSL, Node.js, Java, Go, jsonwebtoken… PKCS#1 (BEGIN RSA PRIVATE KEY) dành cho phần mềm cũ.')}
                </Typography>
              </>
            )}

            {view === 'jwk' && (
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
                <CodeField
                  label={t('JWK công khai')}
                  value={JSON.stringify(keys.publicJwk, null, 2)}
                  minRows={8}
                  maxRows={16}
                  actions={<Download text={JSON.stringify(keys.publicJwk, null, 2)} name="public.jwk.json" />}
                />
                <CodeField
                  label={t('JWK riêng — giữ bí mật!')}
                  value={JSON.stringify(keys.privateJwk, null, 2)}
                  minRows={8}
                  maxRows={16}
                  actions={<Download text={JSON.stringify(keys.privateJwk, null, 2)} name="private.jwk.json" />}
                />
              </Box>
            )}
          </Stack>
        </Section>
      )}
    </Stack>
  )
}
