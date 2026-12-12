import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { InputActions } from './parts.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import { MONO } from './util.ts'
import { validateCode, type Issue, type ValidateLang, type ValidationResult } from './validate.ts'
import { t, tRich } from '../../i18n/index.ts'

const LANGS: { id: ValidateLang; label: string; note: string; sample: string }[] = [
  {
    id: 'xml',
    label: 'XML',
    note: t('Kiểm tra XML đúng cú pháp (well-formed): thẻ đóng mở khớp nhau, thuộc tính có nháy, một phần tử gốc. Không kiểm tra theo DTD/XSD.'),
    sample: `<?xml version="1.0"?>\n<don-hang ma="A1">\n  <khach>Nguyễn Thị B</khach>\n  <mon sl="2">Phở</mon>\n  <mon sl="1">Trà đá</mon>\n</don-hang>\n`,
  },
  {
    id: 'yaml',
    label: 'YAML',
    note: t('Kiểm tra cú pháp YAML 1.2, khoá trùng lặp và thụt lề sai.'),
    sample: `ten: ung-dung\nphien_ban: 1.2\ndich_vu:\n  - ten: web\n    cong: [80, 443]\n  - ten: db\n    cong: [5432]\n`,
  },
  {
    id: 'html',
    label: 'HTML',
    note: t('Tìm lỗi cấu trúc phát hiện được chắc chắn: thẻ chưa đóng hoặc đóng sai, id trùng, thuộc tính lặp, <img> thiếu alt, thiếu doctype/title. Đây KHÔNG phải kiểm tra đầy đủ theo chuẩn W3C.'),
    sample: `<!doctype html>\n<html>\n<head><meta charset="utf-8"></head>\n<body>\n  <div id="khung">\n    <p>Đoạn văn <b>đậm</p>\n    <img src="a.png">\n    <span id="khung">trùng id</span>\n  </div>\n</section>\n</body>\n</html>\n`,
  },
  {
    id: 'json5',
    label: 'JSON5',
    note: t('JSON5 cho phép chú thích, dấu phẩy cuối, khoá không nháy, nháy đơn, số hex.'),
    sample: `{\n  // cấu hình\n  ten: 'ứng dụng',\n  cong: 0x1F90,\n  tags: ['a', 'b',],\n}\n`,
  },
]

const SEVERITY = {
  error: { label: t('Lỗi'), color: 'error' },
  warning: { label: t('Cảnh báo'), color: 'warning' },
  info: { label: t('Gợi ý'), color: 'info' },
} as const

export default function ValidatePage() {
  const [langId, setLangId] = useState<ValidateLang>('xml')
  const [input, setInput] = useState('')
  const [result, setResult] = useState<ValidationResult | null>(null)
  const runRef = useRef(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const lang = LANGS.find((l) => l.id === langId) ?? LANGS[0]

  useEffect(() => {
    const run = ++runRef.current
    const empty = !input.trim()
    const timer = setTimeout(() => {
      if (empty) {
        setResult(null)
        return
      }
      validateCode(input, langId)
        .then((r) => run === runRef.current && setResult(r))
        .catch((e: unknown) => {
          if (run === runRef.current) {
            setResult({ issues: [{ severity: 'error', message: e instanceof Error ? e.message : String(e) }] })
          }
        })
    }, empty ? 0 : 250)
    return () => clearTimeout(timer)
  }, [input, langId])

  /** Đưa con trỏ trong ô nhập tới dòng/cột của lỗi. */
  const jump = (issue: Issue) => {
    const ta = boxRef.current?.querySelector('textarea')
    if (!ta || !issue.line) return
    const lines = input.split('\n')
    let offset = 0
    for (let i = 0; i < issue.line - 1 && i < lines.length; i++) offset += lines[i].length + 1
    offset += Math.max(0, (issue.column ?? 1) - 1)
    ta.focus()
    ta.setSelectionRange(offset, Math.min(input.length, offset + 1))
  }

  const errors = result?.issues.filter((i) => i.severity === 'error').length ?? 0
  const others = (result?.issues.length ?? 0) - errors

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra cú pháp (Validator)')}
        description={t('Kiểm tra XML, YAML, HTML và JSON5 — chỉ ra đúng dòng, cột có vấn đề.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={1.5}>
          <ToggleButtonGroup
            exclusive
            color="primary"
            value={langId}
            aria-label={t('Loại tài liệu')}
            onChange={(_, v: ValidateLang | null) => v && setLangId(v)}
          >
            {LANGS.map((l) => (
              <ToggleButton key={l.id} value={l.id} sx={{ px: 2.5 }}>
                {l.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Typography variant="body2" color="text.secondary">
            {lang.note}
          </Typography>
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Box ref={boxRef} sx={{ minWidth: 0 }}>
          <CodeField
            label={t('Nội dung {lang}', { lang: lang.label })}
            value={input}
            onChange={setInput}
            placeholder={t('Dán {lang} vào đây…', { lang: lang.label })}
            minRows={14}
            maxRows={28}
            noWrap
            actions={<InputActions sample={lang.sample} onText={setInput} hasText={input.length > 0} />}
          />
        </Box>

        <Stack spacing={1.5} sx={{ minWidth: 0 }} aria-live="polite">
          <FieldHeader label={t('Kết quả')} />
          {!result && <Typography color="text.secondary">{t('Chưa có nội dung để kiểm tra.')}</Typography>}
          {result && errors === 0 && (
            <Alert severity="success">
              <b>{t('{lang} hợp lệ.', { lang: lang.label })}</b>
              {result.summary ? ` ${result.summary}.` : ''}
              {others > 0 ? ` ${t('Có {count} lưu ý bên dưới.', { count: others })}` : ''}
            </Alert>
          )}
          {result && errors > 0 && (
            <Alert severity="error">
              {others > 0
                ? tRich('<b>{lang} chưa hợp lệ</b> — {errors} lỗi, {others} lưu ý.', {
                    b: (c) => <b>{c}</b>,
                    lang: lang.label,
                    errors,
                    others,
                  })
                : tRich('<b>{lang} chưa hợp lệ</b> — {errors} lỗi.', { b: (c) => <b>{c}</b>, lang: lang.label, errors })}
            </Alert>
          )}
          {result?.issues.map((issue, i) => (
            <Paper
              key={i}
              variant="outlined"
              sx={{ p: 1.5, cursor: issue.line ? 'pointer' : 'default' }}
              onClick={() => jump(issue)}
              role={issue.line ? 'button' : undefined}
              tabIndex={issue.line ? 0 : undefined}
              onKeyDown={(e) => {
                if (issue.line && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  jump(issue)
                }
              }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                <Chip size="small" color={SEVERITY[issue.severity].color} label={SEVERITY[issue.severity].label} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ overflowWrap: 'anywhere' }}>{issue.message}</Typography>
                  {issue.line && (
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: MONO }}>
                      {issue.column
                        ? t('dòng {line}, cột {column} — bấm để tới chỗ này', { line: issue.line, column: issue.column })
                        : t('dòng {line} — bấm để tới chỗ này', { line: issue.line })}
                    </Typography>
                  )}
                </Box>
              </Stack>
            </Paper>
          ))}
        </Stack>
      </Box>
    </Stack>
  )
}
