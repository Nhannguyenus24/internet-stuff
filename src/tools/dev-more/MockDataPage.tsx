import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import CasinoIcon from '@mui/icons-material/CasinoOutlined'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import CopyButton from '../../components/CopyButton.tsx'
import FieldHeader from '../../components/FieldHeader.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { locale, t } from '../../i18n/index.ts'
import { downloadText } from '../../lib/download.ts'
import { formatBytes } from '../../lib/format.ts'
import { MONO } from '../../theme.ts'
import {
  FIELD_TYPES,
  generateRows,
  makeField,
  MAX_ROWS,
  randomSeed,
  toCsv,
  toJson,
  toSql,
  type DateFormat,
  type Field,
  type FieldType,
  type Locale,
  type PhoneFormat,
  type QuoteStyle,
} from './mock.ts'

const STORE = 'internet-stuff-mock-data'
const PREVIEW_ROWS = 100

const TYPE_LABELS: Record<FieldType, string> = {
  id: t('Số thứ tự (ID)'),
  uuid: 'UUID',
  fullName: t('Họ và tên'),
  firstName: t('Tên'),
  lastName: t('Họ'),
  gender: t('Giới tính'),
  email: 'Email',
  username: t('Tên đăng nhập'),
  phone: t('Số điện thoại'),
  address: t('Địa chỉ'),
  city: t('Tỉnh / thành phố'),
  company: t('Công ty'),
  job: t('Nghề nghiệp'),
  date: t('Ngày giờ'),
  integer: t('Số nguyên'),
  decimal: t('Số thập phân'),
  boolean: t('Đúng / sai'),
  enum: t('Chọn từ danh sách'),
  lorem: t('Câu văn giả'),
  url: 'URL',
  ipv4: t('Địa chỉ IPv4'),
  color: t('Mã màu'),
}

const PRESETS: { name: string; make: () => Field[] }[] = [
  {
    name: t('Người dùng'),
    make: () => [
      makeField('id', 'id'),
      makeField('full_name', 'fullName'),
      makeField('email', 'email'),
      makeField('phone', 'phone'),
      makeField('gender', 'gender'),
      makeField('birth_date', 'date', { from: '1960-01-01', to: '2007-12-31' }),
      makeField('address', 'address'),
      makeField('is_active', 'boolean', { truePct: 85 }),
      makeField('created_at', 'date', { from: '2023-01-01', to: '2025-12-31', dateFormat: 'sql' }),
    ],
  },
  {
    name: t('Đơn hàng'),
    make: () => [
      makeField('order_id', 'id', { min: 10001 }),
      makeField('customer', 'fullName'),
      makeField('phone', 'phone', { phoneFormat: 'spaced' }),
      makeField('status', 'enum', { values: 'pending, shipping, delivered, cancelled' }),
      makeField('quantity', 'integer', { min: 1, max: 10 }),
      makeField('total', 'decimal', { min: 50000, max: 5000000, decimals: 0 }),
      makeField('payment', 'enum', { values: 'COD, card, bank_transfer, e_wallet' }),
      makeField('note', 'lorem', { min: 3, max: 10, nullPct: 60 }),
      makeField('ordered_at', 'date', { from: '2025-01-01', to: '2025-12-31', dateFormat: 'iso' }),
    ],
  },
  {
    name: t('Công ty'),
    make: () => [
      makeField('id', 'uuid'),
      makeField('name', 'company'),
      makeField('city', 'city'),
      makeField('website', 'url'),
      makeField('employees', 'integer', { min: 5, max: 5000 }),
      makeField('contact', 'fullName'),
      makeField('contact_email', 'email'),
      makeField('founded', 'date', { from: '1990-01-01', to: '2024-12-31', dateFormat: 'date' }),
    ],
  },
]

type Format = 'json' | 'csv' | 'sql'

interface Config {
  fields: Field[]
  count: number
  seed: string
  locale: Locale
  format: Format
  jsonLines: boolean
  csvDelimiter: string
  bom: boolean
  table: string
  quote: QuoteStyle
  batch: number
  createTable: boolean
}

function defaultConfig(): Config {
  return {
    fields: PRESETS[0].make(),
    count: 100,
    seed: randomSeed(),
    locale: 'vi',
    format: 'json',
    jsonLines: false,
    csvDelimiter: ',',
    bom: true,
    table: 'users',
    quote: 'auto',
    batch: 100,
    createTable: false,
  }
}

function loadConfig(): Config {
  const base = defaultConfig()
  try {
    const raw = localStorage.getItem(STORE)
    if (!raw) return base
    const c = JSON.parse(raw) as Partial<Config>
    const fields = Array.isArray(c.fields)
      ? c.fields.filter((f) => f && FIELD_TYPES.includes(f.type)).map((f) => makeField(String(f.name ?? ''), f.type, { ...f, id: undefined }))
      : base.fields
    return { ...base, ...c, fields: fields.map((f, i) => ({ ...f, id: Date.now() + i })) }
  } catch {
    return base
  }
}

/** Ô số: cho gõ dở ("-", "1.") mà không ghi đè giá trị đang dùng. */
function NumField({ label, value, onChange, min, max, step, width = 110, suffix }: {
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
  width?: number
  suffix?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const parsed = draft === null ? value : Number(draft.replace(',', '.'))
  const bad = draft !== null && (draft.trim() === '' || !Number.isFinite(parsed) || (min !== undefined && parsed < min) || (max !== undefined && parsed > max))
  return (
    <TextField
      label={label}
      size="small"
      value={draft ?? String(value)}
      error={bad}
      onChange={(e) => {
        const s = e.target.value
        setDraft(s)
        const n = Number(s.replace(',', '.'))
        if (s.trim() !== '' && Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max)) onChange(n)
      }}
      onBlur={() => setDraft(null)}
      sx={{ width }}
      slotProps={{
        htmlInput: { inputMode: step && step < 1 ? 'decimal' : 'numeric' },
        input: suffix ? { endAdornment: <InputAdornment position="end">{suffix}</InputAdornment> } : undefined,
      }}
    />
  )
}

function FieldOptions({ f, patch }: { f: Field; patch: (p: Partial<Field>) => void }) {
  switch (f.type) {
    case 'id':
      return <NumField label={t('Bắt đầu từ')} value={f.min} onChange={(min) => patch({ min })} />
    case 'integer':
    case 'decimal':
      return (
        <>
          <NumField label={t('Nhỏ nhất')} value={f.min} onChange={(min) => patch({ min })} width={130} step={f.type === 'decimal' ? 0.01 : 1} />
          <NumField label={t('Lớn nhất')} value={f.max} onChange={(max) => patch({ max })} width={130} step={f.type === 'decimal' ? 0.01 : 1} />
          {f.type === 'decimal' && <NumField label={t('Chữ số lẻ')} value={f.decimals} min={0} max={10} onChange={(decimals) => patch({ decimals })} width={100} />}
        </>
      )
    case 'lorem':
      return (
        <>
          <NumField label={t('Ít nhất (từ)')} value={f.min} min={1} max={500} onChange={(min) => patch({ min })} />
          <NumField label={t('Nhiều nhất (từ)')} value={f.max} min={1} max={500} onChange={(max) => patch({ max })} />
        </>
      )
    case 'boolean':
      return <NumField label={t('Tỉ lệ đúng')} value={f.truePct} min={0} max={100} suffix="%" onChange={(truePct) => patch({ truePct })} />
    case 'enum':
      return (
        <TextField
          label={t('Các giá trị, cách nhau bằng dấu phẩy')}
          size="small"
          value={f.values}
          onChange={(e) => patch({ values: e.target.value })}
          sx={{ flex: '1 1 260px' }}
        />
      )
    case 'phone':
      return (
        <TextField select size="small" label={t('Kiểu viết')} value={f.phoneFormat} onChange={(e) => patch({ phoneFormat: e.target.value as PhoneFormat })} sx={{ width: 200 }}>
          <MenuItem value="plain">0912345678</MenuItem>
          <MenuItem value="spaced">0912 345 678</MenuItem>
          <MenuItem value="intl">+84 912 345 678</MenuItem>
        </TextField>
      )
    case 'date':
      return (
        <>
          <TextField type="date" size="small" label={t('Từ ngày')} value={f.from} onChange={(e) => patch({ from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 170 }} />
          <TextField type="date" size="small" label={t('Đến ngày')} value={f.to} onChange={(e) => patch({ to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 170 }} />
          <TextField select size="small" label={t('Định dạng')} value={f.dateFormat} onChange={(e) => patch({ dateFormat: e.target.value as DateFormat })} sx={{ width: 230 }}>
            <MenuItem value="date">2025-03-14</MenuItem>
            <MenuItem value="sql">2025-03-14 09:26:53</MenuItem>
            <MenuItem value="iso">2025-03-14T09:26:53Z</MenuItem>
            <MenuItem value="vn">14/03/2025</MenuItem>
            <MenuItem value="unix">{t('Unix timestamp (giây)')}</MenuItem>
          </TextField>
        </>
      )
    default:
      return null
  }
}

export default function MockDataPage() {
  const [cfg, setCfg] = useState<Config>(loadConfig)
  const set = (p: Partial<Config>) => setCfg((c) => ({ ...c, ...p }))
  const patchField = (id: number, p: Partial<Field>) => setCfg((c) => ({ ...c, fields: c.fields.map((f) => (f.id === id ? { ...f, ...p } : f)) }))
  const move = (index: number, dir: -1 | 1) =>
    setCfg((c) => {
      const fields = [...c.fields]
      const j = index + dir
      if (j < 0 || j >= fields.length) return c
      ;[fields[index], fields[j]] = [fields[j], fields[index]]
      return { ...c, fields }
    })

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORE, JSON.stringify(cfg))
      } catch {
        // localStorage bị chặn
      }
    }, 400)
    return () => clearTimeout(id)
  }, [cfg])

  const deferred = useDeferredValue(cfg)
  const { full, preview, rows } = useMemo(() => {
    const c = deferred
    const count = Math.max(1, Math.min(MAX_ROWS, Math.round(c.count) || 1))
    const rows = c.fields.length ? generateRows(c.fields, count, c.seed || 'seed', c.locale) : []
    const render = (r: typeof rows) =>
      c.format === 'json'
        ? toJson(c.fields, r, c.jsonLines)
        : c.format === 'csv'
          ? toCsv(c.fields, r, c.csvDelimiter)
          : toSql(c.fields, r, { table: c.table, quote: c.quote, batch: c.batch, createTable: c.createTable })
    if (!rows.length) return { full: '', preview: '', rows: 0 }
    const full = render(rows)
    return { full, preview: rows.length > PREVIEW_ROWS ? render(rows.slice(0, PREVIEW_ROWS)) : full, rows: rows.length }
  }, [deferred])

  const ext = cfg.format === 'json' ? (cfg.jsonLines ? 'jsonl' : 'json') : cfg.format
  const download = () => {
    const mime = cfg.format === 'json' ? 'application/json' : cfg.format === 'csv' ? 'text/csv' : 'application/sql'
    downloadText((cfg.format === 'csv' && cfg.bom ? '﻿' : '') + full, `mock-data.${ext}`, `${mime};charset=utf-8`)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo dữ liệu giả')}
        description={t('Tạo tới 10.000 dòng dữ liệu thử: họ tên Việt / Anh, email, số điện thoại, địa chỉ Việt Nam, ngày, số, UUID… — xuất JSON, CSV hoặc câu lệnh SQL INSERT.')}
      />

      <Section
        title={t('Các trường ({count})', { count: cfg.fields.length })}
        action={
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {t('Mẫu:')}
            </Typography>
            {PRESETS.map((p) => (
              <Button key={p.name} size="small" variant="outlined" onClick={() => set({ fields: p.make() })}>
                {p.name}
              </Button>
            ))}
          </Stack>
        }
      >
        <Stack spacing={1.5}>
          {cfg.fields.map((f, i) => (
            <Paper key={f.id} variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover' }}>
              <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'flex-start' }}>
                <TextField
                  size="small"
                  label={t('Tên cột')}
                  value={f.name}
                  onChange={(e) => patchField(f.id, { name: e.target.value })}
                  sx={{ flex: '1 1 150px', maxWidth: { sm: 220 } }}
                  slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
                />
                <TextField
                  select
                  size="small"
                  label={t('Kiểu dữ liệu')}
                  value={f.type}
                  onChange={(e) => {
                    const type = e.target.value as FieldType
                    const fresh = makeField(f.name, type)
                    patchField(f.id, { ...fresh, id: f.id, nullPct: f.nullPct })
                  }}
                  sx={{ flex: '1 1 180px', maxWidth: { sm: 220 } }}
                >
                  {FIELD_TYPES.map((ty) => (
                    <MenuItem key={ty} value={ty}>
                      {TYPE_LABELS[ty]}
                    </MenuItem>
                  ))}
                </TextField>
                <FieldOptions f={f} patch={(p) => patchField(f.id, p)} />
                {f.type !== 'id' && (
                  <Tooltip title={t('Tỉ lệ ô để trống (null)')}>
                    <span>
                      <NumField label={t('Trống')} value={f.nullPct} min={0} max={100} suffix="%" width={100} onChange={(nullPct) => patchField(f.id, { nullPct })} />
                    </span>
                  </Tooltip>
                )}
                <Stack direction="row" sx={{ ml: 'auto' }}>
                  <IconButton aria-label={t('Lên trên')} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUpwardIcon />
                  </IconButton>
                  <IconButton aria-label={t('Xuống dưới')} disabled={i === cfg.fields.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDownwardIcon />
                  </IconButton>
                  <IconButton aria-label={t('Xoá trường {name}', { name: f.name })} onClick={() => set({ fields: cfg.fields.filter((x) => x.id !== f.id) })}>
                    <DeleteIcon />
                  </IconButton>
                </Stack>
              </Stack>
            </Paper>
          ))}
          <Box>
            <Button
              startIcon={<AddIcon />}
              onClick={() => set({ fields: [...cfg.fields, makeField(`field_${cfg.fields.length + 1}`, 'fullName')] })}
            >
              {t('Thêm trường')}
            </Button>
          </Box>
        </Stack>
      </Section>

      <Section title={t('Tuỳ chọn')}>
        <Stack spacing={2.5}>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
            <NumField label={t('Số dòng')} value={cfg.count} min={1} max={MAX_ROWS} width={140} onChange={(count) => set({ count: Math.round(count) })} />
            <TextField select size="small" label={t('Ngôn ngữ dữ liệu')} value={cfg.locale} onChange={(e) => set({ locale: e.target.value as Locale })} sx={{ width: 200 }}>
              <MenuItem value="vi">{t('Tiếng Việt')}</MenuItem>
              <MenuItem value="en">{t('Tiếng Anh')}</MenuItem>
              <MenuItem value="mixed">{t('Trộn Việt + Anh')}</MenuItem>
            </TextField>
            <TextField
              size="small"
              label={t('Hạt giống (seed)')}
              value={cfg.seed}
              onChange={(e) => set({ seed: e.target.value })}
              helperText={t('Cùng hạt giống và cùng cấu hình → cùng dữ liệu.')}
              sx={{ flex: '1 1 240px', maxWidth: 360 }}
              slotProps={{
                htmlInput: { spellCheck: false, style: { fontFamily: MONO } },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <Tooltip title={t('Hạt giống mới — dữ liệu mới')}>
                        <IconButton edge="end" aria-label={t('Hạt giống mới — dữ liệu mới')} onClick={() => set({ seed: randomSeed() })}>
                          <CasinoIcon />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Stack>

          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <ToggleButtonGroup exclusive color="primary" value={cfg.format} aria-label={t('Định dạng xuất')} onChange={(_, v: Format | null) => v && set({ format: v })}>
              <ToggleButton value="json" sx={{ px: 2 }}>
                JSON
              </ToggleButton>
              <ToggleButton value="csv" sx={{ px: 2 }}>
                CSV
              </ToggleButton>
              <ToggleButton value="sql" sx={{ px: 2 }}>
                SQL INSERT
              </ToggleButton>
            </ToggleButtonGroup>
            {cfg.format === 'json' && (
              <FormControlLabel control={<Switch checked={cfg.jsonLines} onChange={(e) => set({ jsonLines: e.target.checked })} />} label={t('Mỗi dòng một đối tượng (JSON Lines)')} />
            )}
            {cfg.format === 'csv' && (
              <>
                <TextField select size="small" label={t('Dấu phân cách')} value={cfg.csvDelimiter} onChange={(e) => set({ csvDelimiter: e.target.value })} sx={{ width: 170 }}>
                  <MenuItem value=",">{t('Dấu phẩy ( , )')}</MenuItem>
                  <MenuItem value=";">{t('Chấm phẩy ( ; )')}</MenuItem>
                  <MenuItem value={'\t'}>{t('Tab')}</MenuItem>
                </TextField>
                <FormControlLabel control={<Switch checked={cfg.bom} onChange={(e) => set({ bom: e.target.checked })} />} label={t('Thêm BOM khi tải (Excel đọc đúng tiếng Việt)')} />
              </>
            )}
            {cfg.format === 'sql' && (
              <>
                <TextField size="small" label={t('Tên bảng')} value={cfg.table} onChange={(e) => set({ table: e.target.value })} sx={{ width: 170 }} slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }} />
                <TextField select size="small" label={t('Bọc tên cột')} value={cfg.quote} onChange={(e) => set({ quote: e.target.value as QuoteStyle })} sx={{ width: 220 }}>
                  <MenuItem value="auto">{t('Chỉ khi cần')}</MenuItem>
                  <MenuItem value="ansi">"col" — PostgreSQL, SQLite</MenuItem>
                  <MenuItem value="mysql">`col` — MySQL, MariaDB</MenuItem>
                  <MenuItem value="tsql">[col] — SQL Server</MenuItem>
                </TextField>
                <TextField select size="small" label={t('Số dòng mỗi INSERT')} value={cfg.batch} onChange={(e) => set({ batch: Number(e.target.value) })} sx={{ width: 170 }}>
                  {[1, 10, 100, 500, 1000].map((n) => (
                    <MenuItem key={n} value={n}>
                      {n}
                    </MenuItem>
                  ))}
                </TextField>
                <FormControlLabel control={<Switch checked={cfg.createTable} onChange={(e) => set({ createTable: e.target.checked })} />} label={t('Kèm CREATE TABLE')} />
              </>
            )}
          </Stack>
        </Stack>
      </Section>

      {cfg.fields.length === 0 ? (
        <Alert severity="info">{t('Thêm ít nhất một trường để tạo dữ liệu.')}</Alert>
      ) : (
        <Box sx={{ minWidth: 0 }}>
          <FieldHeader label={t('Kết quả')}>
            <CopyButton text={full} label={t('Chép tất cả')} />
            <Button size="small" variant="contained" startIcon={<DownloadIcon />} disabled={!full} onClick={download}>
              {t('Tải .{ext}', { ext })}
            </Button>
          </FieldHeader>
          <TextField
            fullWidth
            multiline
            minRows={12}
            maxRows={24}
            value={preview}
            slotProps={{
              htmlInput: {
                readOnly: true,
                spellCheck: false,
                'aria-label': t('Kết quả'),
                wrap: 'off',
                style: { fontFamily: MONO, fontSize: '0.9375rem', lineHeight: 1.55, whiteSpace: 'pre', overflowX: 'auto' },
              },
            }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {rows > PREVIEW_ROWS
              ? t('Đang hiện {shown} / {rows} dòng đầu — bấm Chép tất cả hoặc Tải về để lấy đủ ({size}).', {
                  shown: PREVIEW_ROWS,
                  rows: rows.toLocaleString(locale()),
                  size: formatBytes(new Blob([full]).size),
                })
              : t('{rows} dòng · {size}', { rows, size: formatBytes(new Blob([full]).size) })}
          </Typography>
        </Box>
      )}
    </Stack>
  )
}
