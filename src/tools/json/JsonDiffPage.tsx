import { useDeferredValue, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { diffJson, type DiffEntry, type DiffKind } from './diff.ts'
import { parseValue } from './lib.ts'
import { twoColumns } from './helpers.ts'
import { OpenFileButton } from './parts.tsx'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'

const SAMPLE_A = `{
  "name": "internet-stuff",
  "version": "1.0.0",
  "private": true,
  "tags": ["pdf", "image"],
  "author": { "name": "A", "email": "a@example.com" }
}`
const SAMPLE_B = `{
  "version": "1.1.0",
  "name": "internet-stuff",
  "tags": ["pdf", "image", "json"],
  "author": { "name": "A" },
  "license": "MIT"
}`

const KIND: Record<
  DiffKind,
  { label: string; sign: string; color: 'success' | 'error' | 'warning'; chip: (count: number) => string }
> = {
  added: { label: t('thêm'), sign: '+', color: 'success', chip: (count) => t('+ {count} thêm', { count }) },
  removed: { label: t('xoá'), sign: '−', color: 'error', chip: (count) => t('− {count} xoá', { count }) },
  changed: { label: t('đổi'), sign: '~', color: 'warning', chip: (count) => t('~ {count} đổi', { count }) },
}

const MAX_SHOWN = 500

function show(v: unknown): string {
  const s = JSON.stringify(v)
  return s.length > 240 ? `${s.slice(0, 240)}…` : s
}

const mono = { fontFamily: MONO, fontSize: '0.9375rem' } as const

function Row({ entry }: { entry: DiffEntry }) {
  const k = KIND[entry.kind]
  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.5,
        px: 1.5,
        py: 1,
        borderLeft: 4,
        borderColor: `${k.color}.main`,
        '&:not(:last-of-type)': { borderBottom: 1, borderBottomColor: 'divider' },
      }}
    >
      <Typography
        aria-label={k.label}
        sx={{ ...mono, fontWeight: 700, color: `${k.color}.main`, width: 12, flexShrink: 0 }}
      >
        {k.sign}
      </Typography>
      <Box sx={{ minWidth: 0, ...mono, wordBreak: 'break-word' }}>
        <Box sx={{ fontWeight: 600 }}>{entry.path}</Box>
        {entry.kind !== 'added' && (
          <Box sx={{ color: 'error.main' }}>
            {entry.kind === 'changed' ? t('trước: {value}', { value: show(entry.before) }) : show(entry.before)}
          </Box>
        )}
        {entry.kind !== 'removed' && (
          <Box sx={{ color: 'success.main' }}>
            {entry.kind === 'changed' ? t('sau: {value}', { value: show(entry.after) }) : show(entry.after)}
          </Box>
        )}
      </Box>
    </Box>
  )
}

export default function JsonDiffPage() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [picked, setOnly] = useState<DiffKind | null>(null)
  const a = useDeferredValue(left)
  const b = useDeferredValue(right)

  const pa = useMemo(() => (a.trim() === '' ? null : parseValue(a)), [a])
  const pb = useMemo(() => (b.trim() === '' ? null : parseValue(b)), [b])
  const entries = useMemo(() => (pa?.ok && pb?.ok ? diffJson(pa.value, pb.value) : null), [pa, pb])

  const count = (kind: DiffKind) => entries?.filter((e) => e.kind === kind).length ?? 0
  // Bộ lọc đang chọn mà không còn mục nào (sau khi sửa JSON) thì coi như không lọc
  const only = picked !== null && count(picked) > 0 ? picked : null
  const shown = entries?.filter((e) => only === null || e.kind === only) ?? []

  const field = (label: string, value: string, set: (v: string) => void, parsed: typeof pa) => (
    <CodeField
      label={label}
      value={value}
      onChange={set}
      placeholder={t('Dán JSON vào đây')}
      minRows={12}
      maxRows={20}
      noWrap
      error={parsed?.ok === false}
      helperText={
        parsed?.ok === false
          ? t('Dòng {line}, cột {column}: {message}', {
              line: parsed.error.line,
              column: parsed.error.column,
              message: parsed.error.message,
            })
          : undefined
      }
      actions={<OpenFileButton accept=".json,.txt,application/json,text/plain" onText={set} />}
    />
  )

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('JSON Diff')}
        description={t('So sánh hai JSON theo cấu trúc và liệt kê từng chỗ thêm, xoá, đổi kèm đường dẫn. Thứ tự khoá không ảnh hưởng.')}
      />

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          size="small"
          variant="outlined"
          onClick={() => {
            setLeft(SAMPLE_A)
            setRight(SAMPLE_B)
          }}
        >
          {t('Dán mẫu')}
        </Button>
        <Button
          size="small"
          startIcon={<SwapHorizIcon />}
          disabled={!left && !right}
          onClick={() => {
            setLeft(right)
            setRight(left)
          }}
        >
          {t('Đổi chỗ')}
        </Button>
      </Stack>

      <Box sx={twoColumns}>
        {field(t('JSON gốc (trước)'), left, setLeft, pa)}
        {field(t('JSON mới (sau)'), right, setRight, pb)}
      </Box>

      {entries === null && !(pa?.ok === false || pb?.ok === false) && (
        <Alert severity="info">{t('Dán JSON vào cả hai ô để so sánh.')}</Alert>
      )}

      {entries !== null && entries.length === 0 && (
        <Alert severity="success">{t('Hai JSON giống hệt nhau về nội dung.')}</Alert>
      )}

      {entries !== null && entries.length > 0 && (
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 600 }}>{t('{count} điểm khác nhau:', { count: entries.length })}</Typography>
            {(Object.keys(KIND) as DiffKind[]).map((kind) => (
              <Chip
                key={kind}
                size="small"
                color={KIND[kind].color}
                variant={only === kind ? 'filled' : 'outlined'}
                label={KIND[kind].chip(count(kind))}
                disabled={count(kind) === 0}
                onClick={() => setOnly(only === kind ? null : kind)}
                aria-pressed={only === kind}
              />
            ))}
            {only !== null && (
              <Button size="small" onClick={() => setOnly(null)}>
                {t('Hiện tất cả')}
              </Button>
            )}
          </Stack>
          <Paper variant="outlined" sx={{ overflow: 'hidden' }} data-testid="diff-list">
            {shown.slice(0, MAX_SHOWN).map((e) => (
              <Row key={`${e.kind}:${e.path}`} entry={e} />
            ))}
          </Paper>
          {shown.length > MAX_SHOWN && (
            <Typography variant="body2" color="text.secondary">
              {t('Chỉ hiện {shown} điểm đầu tiên trong {total}.', { shown: MAX_SHOWN, total: shown.length })}
            </Typography>
          )}
        </Stack>
      )}
    </Stack>
  )
}
