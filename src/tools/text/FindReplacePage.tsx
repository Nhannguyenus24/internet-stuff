import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import type { FindRequest, FindResponse } from './findReplace.worker.ts'
import type { FindOptions, FindResult } from './lib.ts'
import { Section } from './ui.tsx'
import { MONO } from '../../theme.ts'

const nf = new Intl.NumberFormat('vi-VN')
/** Quá thời gian này thì coi như biểu thức bị "nổ" và dừng lại */
const TIMEOUT_MS = 2500

const OPTIONS: { key: keyof FindOptions; label: string; regexOnly?: boolean }[] = [
  { key: 'regex', label: 'Biểu thức chính quy (regex)' },
  { key: 'all', label: 'Thay tất cả (g)' },
  { key: 'ignoreCase', label: 'Không phân biệt hoa/thường (i)' },
  { key: 'wholeWord', label: 'Chỉ khớp nguyên từ' },
  { key: 'multiline', label: '^ $ theo từng dòng (m)', regexOnly: true },
  { key: 'dotAll', label: 'Dấu . khớp cả xuống dòng (s)', regexOnly: true },
]

type State = { result: FindResult | null; busy: boolean; timedOut: boolean }

export default function FindReplacePage() {
  const [text, setText] = useState('')
  const [find, setFind] = useState('')
  const [replacement, setReplacement] = useState('')
  const [o, setO] = useState<FindOptions>({
    regex: false,
    all: true,
    ignoreCase: false,
    multiline: false,
    dotAll: false,
    wholeWord: false,
  })
  const [state, setState] = useState<State>({ result: null, busy: false, timedOut: false })
  const workerRef = useRef<Worker | null>(null)
  const seqRef = useRef(0)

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
    // Chờ người dùng ngừng gõ một nhịp rồi mới chạy
    const debounce = setTimeout(() => {
      const worker = (workerRef.current ??= new Worker(new URL('./findReplace.worker.ts', import.meta.url), {
        type: 'module',
      }))
      const onMessage = (ev: MessageEvent<FindResponse>) => {
        if (ev.data.id !== id) return
        clearTimeout(timeout)
        worker.removeEventListener('message', onMessage)
        setState({ result: ev.data.result, busy: false, timedOut: false })
      }
      worker.addEventListener('message', onMessage)
      setState((s) => ({ ...s, busy: true, timedOut: false }))
      worker.postMessage({ id, text, find, replacement, options: o } satisfies FindRequest)
      timeout = setTimeout(() => {
        // Regex chạy quá lâu: huỷ worker, lần sau tạo lại
        worker.terminate()
        if (workerRef.current === worker) workerRef.current = null
        if (seqRef.current === id) setState({ result: null, busy: false, timedOut: true })
      }, TIMEOUT_MS)
    }, 150)
    return () => {
      clearTimeout(debounce)
      clearTimeout(timeout)
    }
  }, [text, find, replacement, o])

  const { result, timedOut } = state
  const error = result?.error
  const output = result && !error ? result.output : text

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Tìm & thay thế"
        description="Tìm và thay thế hàng loạt trong văn bản — chữ thường hoặc biểu thức chính quy, có xem trước chỗ khớp."
      />
      <Section>
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <TextField
              label="Tìm"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              error={Boolean(error)}
              slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
            />
            <TextField
              label="Thay bằng"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              helperText={o.regex ? 'Dùng $1, $2… cho nhóm bắt, $& cho cả phần khớp' : undefined}
              slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
            />
          </Box>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            {OPTIONS.filter((opt) => !opt.regexOnly || o.regex).map((opt) => (
              <FormControlLabel
                key={opt.key}
                control={
                  <Checkbox checked={o[opt.key]} onChange={(e) => setO((s) => ({ ...s, [opt.key]: e.target.checked }))} />
                }
                label={opt.label}
              />
            ))}
          </Stack>
          {error && (
            <Alert severity="error">
              Biểu thức chính quy không hợp lệ: {error}
            </Alert>
          )}
          {timedOut && (
            <Alert severity="error">
              Biểu thức chạy quá lâu trên văn bản này nên đã bị dừng. Hãy đơn giản hoá biểu thức (tránh lồng các phép lặp như
              (a+)+) hoặc chia nhỏ văn bản.
            </Alert>
          )}
          {!error && !timedOut && find !== '' && result && (
            <Alert severity={result.count > 0 ? 'success' : 'info'} role="status">
              {result.count > 0
                ? `Tìm thấy ${nf.format(result.count)} chỗ khớp${o.all || result.count === 1 ? '' : ' — chỉ thay chỗ đầu tiên'}.`
                : 'Không tìm thấy chỗ nào khớp.'}
            </Alert>
          )}
        </Stack>
      </Section>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label="Văn bản gốc"
          value={text}
          onChange={setText}
          placeholder="Dán văn bản vào đây…"
          minRows={10}
          actions={
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              Xoá
            </Button>
          }
        />
        <CodeField
          label="Kết quả sau khi thay"
          value={output}
          minRows={10}
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!output}
              onClick={() => downloadText(output, 'da-thay-the.txt')}
            >
              Tải về
            </Button>
          }
        />
      </Box>

      {result && !error && result.count > 0 && (
        <Section title="Chỗ khớp trong văn bản gốc">
          <Box
            data-testid="match-preview"
            sx={{
              fontFamily: MONO,
              fontSize: '0.9375rem',
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              maxHeight: 360,
              overflowY: 'auto',
              '& mark': { bgcolor: 'secondary.main', color: 'secondary.contrastText', borderRadius: 0.5, px: 0.25 },
            }}
          >
            {result.segments.map((seg, i) => (seg.match ? <mark key={i}>{seg.text}</mark> : <span key={i}>{seg.text}</span>))}
          </Box>
          {result.truncated && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Văn bản dài nên chỉ tô sáng phần đầu — kết quả thay thế vẫn áp dụng cho toàn bộ.
            </Typography>
          )}
        </Section>
      )}
    </Stack>
  )
}
