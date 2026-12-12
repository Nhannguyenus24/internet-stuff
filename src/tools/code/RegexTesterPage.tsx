import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import type { RegexResult } from './regex.ts'
import type { RegexRequest, RegexResponse } from './regex.worker.ts'
import { locale, t } from '../../i18n/index.ts'

const TIMEOUT_MS = 2500
const nf = new Intl.NumberFormat(locale())

const FLAGS: { flag: string; label: string }[] = [
  { flag: 'g', label: t('global — tìm mọi chỗ khớp') },
  { flag: 'i', label: t('ignore case — không phân biệt hoa/thường') },
  { flag: 'm', label: t('multiline — ^ và $ theo từng dòng') },
  { flag: 's', label: t('dotAll — dấu . khớp cả xuống dòng') },
  { flag: 'u', label: t('unicode — hỗ trợ đầy đủ Unicode, \\p{…}') },
  { flag: 'y', label: t('sticky — chỉ khớp tại vị trí lastIndex') },
  { flag: 'd', label: t('indices — trả về vị trí của nhóm bắt') },
]

const CHEATS: { group: string; items: [string, string][] }[] = [
  {
    group: t('Ký tự'),
    items: [
      ['.', t('Mọi ký tự (trừ xuống dòng)')],
      ['\\d', t('Chữ số 0-9')],
      ['\\w', t('Chữ, số, _')],
      ['\\s', t('Khoảng trắng')],
      ['\\D \\W \\S', t('Phủ định của \\d \\w \\s')],
      ['[abc]', t('Một trong a, b, c')],
      ['[^abc]', t('Không phải a, b, c')],
      ['[a-z]', t('Từ a đến z')],
      ['\\p{L}', t('Mọi chữ cái (cần cờ u)')],
    ],
  },
  {
    group: t('Vị trí'),
    items: [
      ['^', t('Đầu chuỗi / đầu dòng')],
      ['$', t('Cuối chuỗi / cuối dòng')],
      ['\\b', t('Ranh giới từ')],
      ['(?=…)', t('Theo sau là …')],
      ['(?!…)', t('Không theo sau là …')],
      ['(?<=…)', t('Đứng trước là …')],
      ['(?<!…)', t('Không đứng trước là …')],
    ],
  },
  {
    group: t('Lặp & nhóm'),
    items: [
      ['*', t('0 lần trở lên')],
      ['+', t('1 lần trở lên')],
      ['?', t('0 hoặc 1 lần')],
      ['{2,5}', t('Từ 2 đến 5 lần')],
      ['*? +?', t('Lặp ít nhất có thể (lazy)')],
      ['(…)', t('Nhóm bắt')],
      ['(?<ten>…)', t('Nhóm bắt có tên')],
      ['(?:…)', t('Nhóm không bắt')],
      ['a|b', t('a hoặc b')],
      ['\\1', t('Lặp lại nhóm bắt 1')],
    ],
  },
]

const SAMPLE = {
  pattern: '(?<user>[\\w.+-]+)@(?<domain>[\\w-]+\\.[\\w.]+)',
  text: 'Liên hệ: an.nguyen@example.com, hotro+web@cong-ty.vn\nSai: abc@, @domain.com',
  replacement: '$<user> [at] $<domain>',
}

type State = { result: RegexResult | null; timedOut: boolean }

export default function RegexTesterPage() {
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState<string[]>(['g'])
  const [text, setText] = useState('')
  const [replaceOn, setReplaceOn] = useState(false)
  const [replacement, setReplacement] = useState('')
  const [state, setState] = useState<State>({ result: null, timedOut: false })
  const workerRef = useRef<Worker | null>(null)
  const seqRef = useRef(0)
  const flagStr = FLAGS.map((f) => f.flag).filter((f) => flags.includes(f)).join('')

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
    },
    [],
  )

  useEffect(() => {
    const id = ++seqRef.current
    let timeout: ReturnType<typeof setTimeout> | undefined
    const debounce = setTimeout(() => {
      const worker = (workerRef.current ??= new Worker(new URL('./regex.worker.ts', import.meta.url), { type: 'module' }))
      const onMessage = (ev: MessageEvent<RegexResponse>) => {
        if (ev.data.id !== id) return
        clearTimeout(timeout)
        worker.removeEventListener('message', onMessage)
        setState({ result: ev.data.result, timedOut: false })
      }
      worker.addEventListener('message', onMessage)
      worker.postMessage({
        id,
        pattern,
        flags: flagStr,
        text,
        replacement: replaceOn ? replacement : null,
      } satisfies RegexRequest)
      timeout = setTimeout(() => {
        worker.terminate()
        if (workerRef.current === worker) workerRef.current = null
        if (seqRef.current === id) setState({ result: null, timedOut: true })
      }, TIMEOUT_MS)
    }, 120)
    return () => {
      clearTimeout(debounce)
      clearTimeout(timeout)
    }
  }, [pattern, flagStr, text, replaceOn, replacement])

  const { result, timedOut } = state
  const error = result?.error
  const literal = `/${pattern}/${flagStr}`

  const loadSample = () => {
    setPattern(SAMPLE.pattern)
    setText(SAMPLE.text)
    setReplacement(SAMPLE.replacement)
    setFlags(['g'])
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Regex Tester')}
        description={t('Thử biểu thức chính quy JavaScript: tô sáng chỗ khớp, xem nhóm bắt, thử thay thế — cập nhật ngay khi gõ.')}
      />
      <Section
        title={t('Biểu thức')}
        action={
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={loadSample}>
              {t('Dán mẫu')}
            </Button>
            <CopyButton text={pattern ? literal : ''} label={t('Chép /…/')} />
          </Stack>
        }
      >
        <Stack spacing={2}>
          <TextField
            fullWidth
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="\b\w+@\w+\.\w+\b"
            error={Boolean(error)}
            aria-label={t('Biểu thức chính quy')}
            slotProps={{
              htmlInput: { spellCheck: false, dir: 'ltr', style: { fontFamily: MONO } },
              input: {
                startAdornment: <InputAdornment position="start">/</InputAdornment>,
                endAdornment: (
                  <InputAdornment position="end" sx={{ fontFamily: MONO }}>
                    /{flagStr}
                  </InputAdornment>
                ),
              },
            }}
          />
          <ToggleButtonGroup size="small" value={flags} onChange={(_, v: string[]) => setFlags(v)} aria-label={t('Cờ')} sx={{ flexWrap: 'wrap' }}>
            {FLAGS.map((f) => (
              <Tooltip key={f.flag} title={f.label}>
                <ToggleButton value={f.flag} sx={{ fontFamily: MONO, minWidth: 40 }}>
                  {f.flag}
                </ToggleButton>
              </Tooltip>
            ))}
          </ToggleButtonGroup>
          {error && <Alert severity="error">{t('Biểu thức chính quy không hợp lệ: {error}', { error })}</Alert>}
          {timedOut && (
            <Alert severity="error">
              {t(
                'Biểu thức chạy quá lâu trên văn bản này nên đã bị dừng. Hãy đơn giản hoá biểu thức (tránh lồng các phép lặp như (a+)+) hoặc chia nhỏ văn bản.',
              )}
            </Alert>
          )}
          {!error && !timedOut && pattern !== '' && result && (
            <Alert severity={result.count > 0 ? 'success' : 'info'} role="status">
              {result.count > 0
                ? t('{count} chỗ khớp · {groups} nhóm bắt', { count: nf.format(result.count), groups: result.groupCount })
                : t('Không tìm thấy chỗ nào khớp.')}
            </Alert>
          )}
        </Stack>
      </Section>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={t('Chuỗi thử')}
          value={text}
          onChange={setText}
          placeholder={t('Dán văn bản cần thử vào đây…')}
          minRows={8}
          actions={
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              {t('Xoá')}
            </Button>
          }
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5, minHeight: '2.5rem', display: 'flex', alignItems: 'center' }}>
            {t('Chỗ khớp được tô sáng')}
          </Typography>
          <Box
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              p: '16.5px 14px',
              minHeight: 200,
              maxHeight: 440,
              overflowY: 'auto',
              fontFamily: MONO,
              fontSize: '0.9375rem',
              lineHeight: 1.55,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              '& mark': { borderRadius: 0.5, color: 'inherit' },
              '& mark.a': { bgcolor: 'rgba(255, 193, 7, 0.45)' },
              '& mark.b': { bgcolor: 'rgba(33, 150, 243, 0.35)' },
            }}
          >
            {(result?.segments ?? [{ text }]).map((s, i) =>
              s.match === undefined ? (
                <span key={i}>{s.text}</span>
              ) : (
                <mark key={i} className={s.match % 2 ? 'b' : 'a'} title={t('Khớp #{n}', { n: s.match + 1 })}>
                  {s.text}
                </mark>
              ),
            )}
          </Box>
        </Box>
      </Box>

      <Section
        title={t('Thay thế')}
        action={<FormControlLabel control={<Switch checked={replaceOn} onChange={(e) => setReplaceOn(e.target.checked)} />} label={t('Bật')} />}
      >
        {replaceOn ? (
          <Stack spacing={2}>
            <TextField
              label={t('Thay bằng')}
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              helperText={t('$1, $2… cho nhóm bắt, {named} cho nhóm có tên, $& cho cả phần khớp', { named: '$<name>' })}
              slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
            />
            <CodeField label={t('Kết quả')} value={result?.replaced ?? text} minRows={4} />
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('Bật để xem trước kết quả của String.replace().')}
          </Typography>
        )}
      </Section>

      {result && result.matches.length > 0 && (
        <Section title={t('Danh sách chỗ khớp')}>
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>{t('Vị trí')}</TableCell>
                  <TableCell>{t('Chỗ khớp')}</TableCell>
                  {Array.from({ length: result.groupCount }, (_, g) => {
                    const name = result.groupNames[g]
                    return <TableCell key={g}>{name ? `${g + 1} ‹${name}›` : g + 1}</TableCell>
                  })}
                </TableRow>
              </TableHead>
              <TableBody>
                {result.matches.map((m, i) => (
                  <TableRow key={i} hover>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {m.index}–{m.end}
                    </TableCell>
                    <Cell value={m.text} />
                    {m.groups.map((g, j) => (
                      <Cell key={j} value={g} />
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {result.truncated && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              {t('Có quá nhiều chỗ khớp hoặc văn bản quá dài — chỉ hiện phần đầu.')}
            </Typography>
          )}
        </Section>
      )}

      <Section title={t('Tra cứu nhanh')}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
          {CHEATS.map((c) => (
            <Box key={c.group}>
              <Typography variant="subtitle2" gutterBottom>
                {c.group}
              </Typography>
              {c.items.map(([token, desc]) => (
                <ButtonBase
                  key={token}
                  onClick={() => setPattern((p) => p + token.split(' ')[0])}
                  title={t('Chèn vào biểu thức')}
                  sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 1.5, py: 0.4, px: 0.5, borderRadius: 1, textAlign: 'start', '&:hover': { bgcolor: 'action.hover' } }}
                >
                  <Box component="code" sx={{ fontFamily: MONO, minWidth: '5.5rem', color: 'primary.main', fontWeight: 600 }}>
                    {token}
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {desc}
                  </Typography>
                </ButtonBase>
              ))}
            </Box>
          ))}
        </Box>
      </Section>
    </Stack>
  )
}

function Cell({ value }: { value: string | undefined }) {
  return (
    <TableCell sx={{ fontFamily: MONO, fontSize: '0.875rem', maxWidth: 320, overflowWrap: 'anywhere' }}>
      {value === undefined ? (
        <Typography component="span" variant="caption" color="text.disabled">
          undefined
        </Typography>
      ) : value === '' ? (
        <Typography component="span" variant="caption" color="text.disabled">
          {t('(rỗng)')}
        </Typography>
      ) : (
        value
      )}
    </TableCell>
  )
}
