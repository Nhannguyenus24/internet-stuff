import { useState } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { ResultRow, Section } from '../text/ui.tsx'
import { t } from '../../i18n/index.ts'
import { formatNumber, parseNumber, plainNumber } from './number.ts'
import { convertUnit, UNIT_CATEGORIES } from './units.ts'

export default function UnitConverterPage() {
  const [catId, setCatId] = useState(UNIT_CATEGORIES[0].id)
  const [value, setValue] = useState('1')
  // Nhớ cặp đơn vị đang chọn của từng nhóm
  const [pairs, setPairs] = useState<Record<string, [string, string]>>({})
  const cat = UNIT_CATEGORIES.find((c) => c.id === catId) ?? UNIT_CATEGORIES[0]
  const [from, to] = pairs[cat.id] ?? cat.defaults
  const setPair = (p: [string, string]) => setPairs((s) => ({ ...s, [cat.id]: p }))

  const n = parseNumber(value)
  const invalid = value.trim() !== '' && Number.isNaN(n)
  const result = Number.isNaN(n) ? NaN : convertUnit(n, cat, from, to)
  const label = (id: string) => cat.units.find((u) => u.id === id)?.label ?? id

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi đơn vị')}
        description={t('Chiều dài, khối lượng, nhiệt độ, diện tích, thể tích, tốc độ, thời gian, dữ liệu, áp suất, năng lượng.')}
      />
      <Tabs
        value={cat.id}
        onChange={(_, v: string) => setCatId(v)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label={t('Nhóm đơn vị')}
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {UNIT_CATEGORIES.map((c) => (
          <Tab key={c.id} value={c.id} label={c.label} />
        ))}
      </Tabs>

      <Section>
        <Stack spacing={2}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              alignItems: 'start',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 1.3fr auto 1.3fr' },
            }}
          >
            <TextField
              label={t('Giá trị')}
              value={value}
              error={invalid}
              helperText={invalid ? t('Số không hợp lệ') : undefined}
              onChange={(e) => setValue(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
            <TextField select label={t('Từ')} value={from} onChange={(e) => setPair([e.target.value, to])}>
              {cat.units.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.label}
                </MenuItem>
              ))}
            </TextField>
            <Tooltip title={t('Đổi chiều')}>
              <IconButton
                onClick={() => setPair([to, from])}
                aria-label={t('Đổi chiều hai đơn vị')}
                sx={{ mt: { md: 1 }, justifySelf: 'center' }}
              >
                <SwapHorizIcon />
              </IconButton>
            </Tooltip>
            <TextField select label={t('Sang')} value={to} onChange={(e) => setPair([from, e.target.value])}>
              {cat.units.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.label}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 48 }}>
            <Typography
              role="status"
              aria-label={t('Kết quả')}
              sx={{ fontSize: { xs: 20, sm: 26 }, fontWeight: 700, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}
            >
              {Number.isNaN(result) ? (
                <Box component="span" sx={{ color: 'text.disabled' }}>
                  {t('Nhập một số để đổi')}
                </Box>
              ) : (
                <>
                  <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                    {formatNumber(n)} {label(from)} ={' '}
                  </Box>
                  <Box component="span" sx={{ color: 'primary.main' }}>
                    {formatNumber(result)}
                  </Box>{' '}
                  {label(to)}
                </>
              )}
            </Typography>
            {!Number.isNaN(result) && <CopyButton text={plainNumber(result)} />}
          </Stack>
        </Stack>
      </Section>

      {!Number.isNaN(n) && (
        <Section title={t('{value} {unit} bằng', { value: formatNumber(n), unit: label(from) })}>
          {cat.units
            .filter((u) => u.id !== from)
            .map((u) => {
              const v = convertUnit(n, cat, from, u.id)
              return <ResultRow key={u.id} label={u.label} value={formatNumber(v)} copy={plainNumber(v)} mono={false} />
            })}
        </Section>
      )}
    </Stack>
  )
}
