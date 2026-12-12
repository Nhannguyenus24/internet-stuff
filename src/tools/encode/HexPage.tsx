import { useState } from 'react'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import {
  BASES,
  formatInBase,
  hexToText,
  parseInBase,
  textToHex,
  type BaseId,
  type HexSeparator,
} from './codec.ts'
import TransformPage, { type TransformMode } from './TransformPage.tsx'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'


function NumberBases() {
  // Ô đang gõ giữ nguyên chuỗi người dùng nhập; các ô khác tính lại từ giá trị
  const [edit, setEdit] = useState<{ base: BaseId; text: string }>({ base: 'dec', text: '255' })
  const value = edit.text.trim() === '' ? null : parseInBase(edit.text, edit.base)
  const invalid = edit.text.trim() !== '' && value === null
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Box>
          <Typography variant="h6" component="h2">
            {t('Đổi hệ đếm')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('Gõ vào ô bất kỳ, các ô còn lại tự cập nhật. Số lớn tuỳ ý (BigInt), nhận cả số âm.')}
          </Typography>
        </Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
          {BASES.map((b) => {
            const editing = edit.base === b.id
            const text = editing ? edit.text : value === null ? '' : formatInBase(value, b.id)
            return (
              <TextField
                key={b.id}
                label={b.label}
                value={text}
                error={editing && invalid}
                helperText={editing && invalid ? t('Không hợp lệ ở hệ đếm này') : undefined}
                onChange={(e) => setEdit({ base: b.id, text: e.target.value })}
                onFocus={() => setEdit({ base: b.id, text })}
                slotProps={{
                  htmlInput: { spellCheck: false, style: { fontFamily: MONO } },
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <CopyButton text={text} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            )
          })}
        </Box>
      </Stack>
    </Paper>
  )
}

export default function HexPage() {
  const [sep, setSep] = useState<HexSeparator>('space')
  const [upper, setUpper] = useState(false)
  const modes: TransformMode[] = [
    {
      id: 'encode',
      label: t('Văn bản → Hex'),
      inputLabel: t('Văn bản'),
      outputLabel: t('Hex (byte UTF-8)'),
      sample: 'Xin chào 👋',
      reverse: 'decode',
      run: (s) => textToHex(s, sep, upper),
    },
    {
      id: 'decode',
      label: t('Hex → Văn bản'),
      inputLabel: 'Hex',
      outputLabel: t('Văn bản'),
      placeholder: t('58 69 6e   hoặc   58:69:6E   hoặc   0x58 0x69 0x6e'),
      sample: '58 69 6e 20 63 68 c3 a0 6f 20 f0 9f 91 8b',
      reverse: 'encode',
      run: hexToText,
    },
  ]
  return (
    <TransformPage
      title={t('Hex Converter')}
      description={t('Đổi văn bản sang dãy byte thập lục phân (UTF-8) và ngược lại, kèm bộ đổi hệ đếm thập phân / hex / nhị phân / bát phân.')}
      modes={modes}
      options={(modeId) =>
        modeId === 'encode' ? (
          <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label={t('Ngăn cách byte')}
              value={sep}
              onChange={(e) => setSep(e.target.value as HexSeparator)}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="space">{t('Dấu cách (58 69)')}</MenuItem>
              <MenuItem value="none">{t('Viết liền (5869)')}</MenuItem>
              <MenuItem value="colon">{t('Dấu hai chấm (58:69)')}</MenuItem>
              <MenuItem value="0x">{t('Tiền tố 0x (0x58 0x69)')}</MenuItem>
            </TextField>
            <FormControlLabel
              control={<Switch checked={upper} onChange={(e) => setUpper(e.target.checked)} />}
              label={t('Chữ HOA')}
            />
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('Bỏ qua dấu cách, dấu “:”, “-”, dấu phẩy và tiền tố 0x / \\x.')}
          </Typography>
        )
      }
      footer={() => <NumberBases />}
    />
  )
}
