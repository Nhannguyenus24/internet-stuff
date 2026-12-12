import { useState } from 'react'
import Box from '@mui/material/Box'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import {
  formatCmyk,
  formatHsl,
  formatHsv,
  formatRgb,
  parseCmyk,
  parseColor,
  parseHex,
  parseHsl,
  parseHsv,
  parseRgb,
  toHex,
  type RGBA,
} from './colorMath.ts'
import { CHECKER } from './Swatch.tsx'
import { MONO } from '../../theme.ts'

type FieldId = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'cmyk'

interface FieldDef {
  id: FieldId
  label: string
  hint: string
  format: (c: RGBA) => string
  /** Nhận cả dạng có tên hàm lẫn chỉ các con số */
  parse: (text: string) => RGBA | null
  /** Định dạng này không mang alpha → giữ alpha hiện tại */
  noAlpha?: boolean
}

const FIELDS: FieldDef[] = [
  {
    id: 'hex',
    label: 'HEX',
    hint: t('3, 4, 6 hoặc 8 chữ số: #f80, #ff8800, #ff880080'),
    format: (c) => toHex(c),
    parse: parseHex,
  },
  {
    id: 'rgb',
    label: 'RGB',
    hint: t('rgb(255 136 0), rgba(255, 136, 0, 0.5), rgb(255 136 0 / 50%) hoặc 255, 136, 0'),
    format: formatRgb,
    parse: parseRgb,
  },
  {
    id: 'hsl',
    label: 'HSL',
    hint: t('hsl(32 100% 50%), hsla(32, 100%, 50%, 0.5) hoặc 32, 100, 50'),
    format: formatHsl,
    parse: parseHsl,
  },
  { id: 'hsv', label: 'HSV / HSB', hint: t('hsv(32, 100%, 100%) hoặc 32, 100, 100'), format: formatHsv, parse: parseHsv, noAlpha: true },
  { id: 'cmyk', label: 'CMYK', hint: t('cmyk(0%, 47%, 100%, 0%) hoặc 0, 47, 100, 0'), format: formatCmyk, parse: parseCmyk, noAlpha: true },
]

export default function ColorConvertPage() {
  const [color, setColor] = useState<RGBA>({ r: 15, g: 118, b: 110, a: 1 })
  // Ô đang gõ giữ nguyên chữ người dùng nhập; các ô khác hiển thị theo `color`
  const [draft, setDraft] = useState<{ id: FieldId; text: string } | null>(null)

  const hex = toHex(color)

  const edit = (f: FieldDef, text: string) => {
    setDraft({ id: f.id, text })
    // Cho phép dán mã ở định dạng khác vào bất kỳ ô nào (vd dán "#fff" vào ô RGB)
    const c = f.parse(text) ?? (/^(#|[a-z]+\s*\()/i.test(text.trim()) ? parseColor(text) : null)
    if (c) setColor(f.noAlpha && c.a === 1 ? { ...c, a: color.a } : c)
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('HEX ↔ RGB ↔ HSL')}
        description={t('Sửa bất kỳ ô nào, các ô còn lại tự đổi theo. Có cả HSV, CMYK và độ trong suốt.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '280px minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2}>
            <Box
              data-testid="swatch"
              sx={{
                height: 140,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                background: `linear-gradient(${hex}, ${hex}), ${CHECKER}`,
              }}
            />
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Box
                component="input"
                type="color"
                value={hex.slice(0, 7)}
                aria-label={t('Bảng chọn màu')}
                onChange={(e) => {
                  const c = parseHex(e.target.value)
                  setDraft(null)
                  if (c) setColor({ ...c, a: color.a })
                }}
                sx={{ width: 48, height: 40, p: 0, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'transparent', cursor: 'pointer' }}
              />
              <Typography variant="body2" color="text.secondary">
                {t('Bấm để chọn màu bằng bảng màu của hệ thống.')}
              </Typography>
            </Stack>
            <Box>
              <Typography variant="body2" id="alpha-label">
                {tRich('Độ đục (alpha): <b>{percent}%</b>', { b: (c) => <b>{c}</b>, percent: Math.round(color.a * 100) })}
              </Typography>
              <Slider
                aria-labelledby="alpha-label"
                min={0}
                max={100}
                value={Math.round(color.a * 100)}
                onChange={(_, v) => {
                  setDraft(null)
                  setColor({ ...color, a: (v as number) / 100 })
                }}
              />
            </Box>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            {FIELDS.map((f) => {
              const editing = draft?.id === f.id
              const text = editing ? draft.text : f.format(color)
              const invalid =
                editing && !f.parse(draft.text) && !(/^(#|[a-z]+\s*\()/i.test(draft.text.trim()) && parseColor(draft.text))
              return (
                <TextField
                  key={f.id}
                  label={f.label}
                  fullWidth
                  value={text}
                  error={invalid}
                  helperText={invalid ? t('Không hợp lệ — ví dụ: {example}', { example: f.hint }) : f.hint}
                  onChange={(e) => edit(f, e.target.value)}
                  onBlur={() => !invalid && setDraft(null)}
                  slotProps={{
                    htmlInput: {
                      spellCheck: false,
                      'data-field': f.id,
                      style: { fontFamily: MONO },
                    },
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <CopyButton text={f.format(color)} />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              )
            })}
          </Stack>
        </Paper>
      </Box>
    </Stack>
  )
}
