import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import CopyButton from '../../components/CopyButton.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { locale, t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { ResultRow } from '../text/ui.tsx'
import { utf8 } from './bytes.ts'
import type { BcryptRequest, BcryptResponse } from './bcrypt.worker.ts'

type Prefix = '$2b$' | '$2a$' | '$2y$'
type Job = { op: 'hash'; password: string; cost: number } | { op: 'verify'; password: string; hash: string }

const HASH_RE = /^\$(2[aby])\$(\d{2})\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/
/** Cost dùng để đo tốc độ máy khi mở trang (đủ nhanh, đủ lâu để đo chính xác). */
const CALIBRATE_COST = 8

function formatMs(ms: number): string {
  if (ms < 1000) return t('{n} ms', { n: Math.max(1, Math.round(ms)) })
  if (ms < 120_000) return t('{n} giây', { n: (ms / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 }) })
  return t('{n} phút', { n: (ms / 60_000).toLocaleString(locale(), { maximumFractionDigits: 1 }) })
}

/** Một worker dùng lại cho mọi lần băm; huỷ = terminate rồi tạo worker mới ở lần sau. */
function useBcryptWorker() {
  const workerRef = useRef<Worker | null>(null)
  const seqRef = useRef(0)
  const pendingRef = useRef(new Map<number, (r: BcryptResponse) => void>())

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )

  const run = useCallback((job: Job) => {
    const worker = (workerRef.current ??= (() => {
      const w = new Worker(new URL('./bcrypt.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (ev: MessageEvent<BcryptResponse>) => {
        const done = pendingRef.current.get(ev.data.id)
        pendingRef.current.delete(ev.data.id)
        done?.(ev.data)
      }
      return w
    })())
    const id = ++seqRef.current
    return new Promise<BcryptResponse>((resolve) => {
      pendingRef.current.set(id, resolve)
      worker.postMessage({ id, ...job } as BcryptRequest)
    })
  }, [])

  const cancel = useCallback(() => {
    workerRef.current?.terminate()
    workerRef.current = null
    pendingRef.current.clear()
  }, [])

  return { run, cancel }
}

function PasswordField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false)
  return (
    <TextField
      fullWidth
      label={label}
      type={show ? 'text' : 'password'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete="off"
      slotProps={{
        htmlInput: { spellCheck: false, style: { fontFamily: MONO } },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton onClick={() => setShow((s) => !s)} edge="end" aria-label={show ? t('Ẩn mật khẩu') : t('Hiện mật khẩu')}>
                {show ? <VisibilityOffIcon /> : <VisibilityIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  )
}

function TruncateWarning({ password }: { password: string }) {
  const bytes = utf8(password).length
  if (bytes <= 72) return null
  return (
    <Alert severity="warning">
      {t('Mật khẩu dài {n} byte (UTF-8) — bcrypt chỉ dùng 72 byte đầu, phần sau bị bỏ qua.', { n: bytes })}
    </Alert>
  )
}

export default function BcryptPage() {
  const { run, cancel } = useBcryptWorker()
  /** Thời gian đo được cho một lần băm ở cost CALIBRATE_COST — để ước tính các cost khác */
  const [baseMs, setBaseMs] = useState<number | null>(null)

  const [password, setPassword] = useState('')
  const [cost, setCost] = useState(10)
  const [prefix, setPrefix] = useState<Prefix>('$2b$')
  const [hashing, setHashing] = useState(false)
  const [result, setResult] = useState<{ hash: string; ms: number; cost: number } | null>(null)
  const [hashError, setHashError] = useState('')

  const [vPassword, setVPassword] = useState('')
  const [vHash, setVHash] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verdict, setVerdict] = useState<{ ok: boolean; ms: number } | null>(null)
  const [verifyError, setVerifyError] = useState('')

  useEffect(() => {
    let alive = true
    void run({ op: 'hash', password: 'calibrate', cost: CALIBRATE_COST }).then((r) => {
      if (alive && 'hash' in r) setBaseMs(r.ms)
    })
    return () => {
      alive = false
    }
  }, [run])

  const estimate = (c: number) => (baseMs === null ? null : baseMs * 2 ** (c - CALIBRATE_COST))
  const est = estimate(cost)

  const doHash = async () => {
    setHashing(true)
    setHashError('')
    const r = await run({ op: 'hash', password, cost })
    setHashing(false)
    if ('error' in r) setHashError(r.error)
    else if ('hash' in r) {
      setResult({ hash: r.hash, ms: r.ms, cost })
      setBaseMs(r.ms / 2 ** (cost - CALIBRATE_COST))
    }
  }

  const stop = () => {
    cancel()
    setHashing(false)
    setVerifying(false)
  }

  const shown = result ? prefix + result.hash.slice(4) : ''

  const parsed = HASH_RE.exec(vHash.trim())
  const doVerify = async () => {
    setVerifying(true)
    setVerifyError('')
    setVerdict(null)
    const r = await run({ op: 'verify', password: vPassword, hash: vHash.trim() })
    setVerifying(false)
    if ('error' in r) setVerifyError(r.error)
    else if ('ok' in r) setVerdict({ ok: r.ok, ms: r.ms })
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Bcrypt hash & kiểm tra')}
        description={t('Băm mật khẩu bằng bcrypt với cost tuỳ chọn, xem mất bao lâu trên máy bạn, và kiểm tra mật khẩu có khớp với một mã bcrypt hay không.')}
        note={t('Mật khẩu chỉ được xử lý trong trình duyệt của bạn — không gửi đi đâu cả.')}
      />

      <Section title={t('Tạo mã bcrypt')}>
        <Stack spacing={2}>
          <PasswordField label={t('Mật khẩu')} value={password} onChange={setPassword} />
          <TruncateWarning password={password} />
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {t('Cost (số vòng = 2^cost): {n}', { n: cost })}
              {est !== null && ` — ${t('khoảng {time} trên máy này', { time: formatMs(est) })}`}
            </Typography>
            <Slider
              value={cost}
              min={4}
              max={17}
              step={1}
              marks
              valueLabelDisplay="auto"
              onChange={(_, v) => setCost(v as number)}
              aria-label="Cost"
            />
            <Typography variant="caption" color="text.secondary">
              {t('Khuyến nghị: cost từ 10 trở lên (OWASP), chọn sao cho mỗi lần băm mất khoảng 250 ms–1 giây trên máy chủ. Mỗi lần tăng 1 thì thời gian gấp đôi.')}
            </Typography>
          </Box>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              select
              size="small"
              label={t('Tiền tố')}
              value={prefix}
              onChange={(e) => setPrefix(e.target.value as Prefix)}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="$2b$">$2b$ ({t('chuẩn')})</MenuItem>
              <MenuItem value="$2a$">$2a$</MenuItem>
              <MenuItem value="$2y$">$2y$ (PHP)</MenuItem>
            </TextField>
            {hashing ? (
              <>
                <CircularProgress size={24} />
                <Button color="inherit" onClick={stop}>
                  {t('Huỷ')}
                </Button>
              </>
            ) : (
              <Button variant="contained" onClick={doHash}>
                {t('Tạo hash')}
              </Button>
            )}
          </Stack>
          {hashError && <Alert severity="error">{hashError}</Alert>}
          {result && (
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere', fontFamily: MONO, fontSize: '1rem' }}>{shown}</Typography>
                <CopyButton text={shown} />
                <Button
                  size="small"
                  onClick={() => {
                    setVHash(shown)
                    setVPassword(password)
                    setVerdict(null)
                  }}
                >
                  {t('Kiểm tra')}
                </Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('Cost {cost} — mất {time}. Mỗi lần bấm cho kết quả khác nhau vì muối (salt) ngẫu nhiên.', {
                  cost: result.cost,
                  time: formatMs(result.ms),
                })}
              </Typography>
            </Box>
          )}
        </Stack>
      </Section>

      <Section title={t('Kiểm tra mật khẩu')}>
        <Stack spacing={2}>
          <PasswordField label={t('Mật khẩu')} value={vPassword} 
            onChange={(v) => {
              setVPassword(v)
              setVerdict(null)
            }}
          />
          <TextField
            fullWidth
            label={t('Mã bcrypt')}
            value={vHash}
            onChange={(e) => {
              setVHash(e.target.value)
              setVerdict(null)
            }}
            placeholder="$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
            error={vHash.trim() !== '' && !parsed}
            helperText={vHash.trim() !== '' && !parsed ? t('Không đúng dạng bcrypt: $2a$/$2b$/$2y$, cost 2 chữ số, rồi 53 ký tự.') : ' '}
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
          />
          {parsed && (
            <Box>
              <ResultRow label={t('Phiên bản')} value={`$${parsed[1]}$`} />
              <ResultRow
                label="Cost"
                value={
                  est !== null
                    ? t('{cost} (2^{cost} vòng, khoảng {time} trên máy này)', { cost: Number(parsed[2]), time: formatMs(estimate(Number(parsed[2]))!) })
                    : String(Number(parsed[2]))
                }
                mono={false}
                copy=""
              />
              <ResultRow label={t('Muối (salt)')} value={parsed[3]} />
              <ResultRow label={t('Mã băm')} value={parsed[4]} />
            </Box>
          )}
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            {verifying ? (
              <>
                <CircularProgress size={24} />
                <Button color="inherit" onClick={stop}>
                  {t('Huỷ')}
                </Button>
              </>
            ) : (
              <Button variant="contained" disabled={!parsed} onClick={doVerify}>
                {t('Kiểm tra')}
              </Button>
            )}
          </Stack>
          {verifyError && <Alert severity="error">{verifyError}</Alert>}
          {verdict &&
            (verdict.ok ? (
              <Alert severity="success">{t('Khớp — mật khẩu đúng với mã bcrypt này ({time}).', { time: formatMs(verdict.ms) })}</Alert>
            ) : (
              <Alert severity="error">{t('Không khớp — mật khẩu sai hoặc mã bcrypt khác ({time}).', { time: formatMs(verdict.ms) })}</Alert>
            ))}
        </Stack>
      </Section>
    </Stack>
  )
}
