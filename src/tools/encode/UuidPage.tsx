import { useCallback, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import RefreshIcon from '@mui/icons-material/Refresh'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { MONO } from '../../theme.ts'
import { ResultRow } from '../text/ui.tsx'
import { parseUuid, uuidV4, uuidV7, versionName } from './uuid.ts'
import { locale, t } from '../../i18n/index.ts'

type Version = 'v4' | 'v7'

interface Format {
  upper: boolean
  hyphens: boolean
  braces: boolean
}

const shape = (u: string, f: Format) => {
  let s = f.hyphens ? u : u.replace(/-/g, '')
  if (f.upper) s = s.toUpperCase()
  return f.braces ? `{${s}}` : s
}

export default function UuidPage() {
  const [version, setVersion] = useState<Version>('v4')
  const [count, setCount] = useState(10)
  const [fmt, setFmt] = useState<Format>({ upper: false, hyphens: true, braces: false })
  /** Tăng lên để sinh lại với cùng tuỳ chọn */
  const [seed, setSeed] = useState(0)
  const [check, setCheck] = useState('')

  const make = useCallback(() => Array.from({ length: count }, version === 'v4' ? uuidV4 : uuidV7), [count, version])
  const raw = useMemo(() => (seed >= 0 ? make() : []), [make, seed])

  const output = raw.map((u) => shape(u, fmt)).join('\n')
  const info = check.trim() ? parseUuid(check) : null

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo UUID')}
        description={t('Sinh UUID/GUID v4 (ngẫu nhiên) hoặc v7 (sắp theo thời gian) hàng loạt, và đọc thông tin của một UUID.')}
      />
      <Section
        title={t('Tạo UUID')}
        action={
          <ToggleButtonGroup exclusive size="small" value={version} onChange={(_, v: Version | null) => v && setVersion(v)}>
            <ToggleButton value="v4">v4</ToggleButton>
            <ToggleButton value="v7">v7</ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              select
              size="small"
              label={t('Số lượng')}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              sx={{ minWidth: 110 }}
            >
              {[1, 5, 10, 50, 100, 500, 1000].map((n) => (
                <MenuItem key={n} value={n}>
                  {n}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={<Checkbox checked={fmt.upper} onChange={(e) => setFmt((f) => ({ ...f, upper: e.target.checked }))} />}
              label={t('Chữ hoa')}
            />
            <FormControlLabel
              control={<Checkbox checked={fmt.hyphens} onChange={(e) => setFmt((f) => ({ ...f, hyphens: e.target.checked }))} />}
              label={t('Có dấu gạch ngang')}
            />
            <FormControlLabel
              control={<Checkbox checked={fmt.braces} onChange={(e) => setFmt((f) => ({ ...f, braces: e.target.checked }))} />}
              label={t('Ngoặc nhọn {…}')}
            />
            <Button variant="contained" startIcon={<RefreshIcon />} onClick={() => setSeed((n) => n + 1)}>
              {t('Tạo lại')}
            </Button>
          </Stack>
          <CodeField
            label={version === 'v4' ? t('UUID v4 — ngẫu nhiên') : t('UUID v7 — tăng dần theo thời gian')}
            value={output}
            minRows={6}
            maxRows={16}
            noWrap
            actions={
              <Button size="small" startIcon={<DownloadIcon fontSize="small" />} onClick={() => downloadText(output, 'uuid.txt')}>
                {t('Tải về')}
              </Button>
            }
          />
        </Stack>
      </Section>

      <Section title={t('Kiểm tra / đọc UUID')}>
        <Stack spacing={2}>
          <TextField
            label="UUID"
            value={check}
            onChange={(e) => setCheck(e.target.value)}
            placeholder="018f4c3e-7b2a-7c1d-9e4f-0a1b2c3d4e5f"
            slotProps={{ htmlInput: { spellCheck: false, style: { fontFamily: MONO } } }}
          />
          {check.trim() !== '' &&
            (info ? (
              <Box>
                <Alert severity="success" sx={{ mb: 1 }}>
                  {t('UUID hợp lệ.')}
                </Alert>
                <ResultRow label={t('Dạng chuẩn')} value={info.canonical} />
                <ResultRow
                  label={t('Phiên bản')}
                  value={info.special === 'nil' ? 'Nil UUID' : info.special === 'max' ? 'Max UUID' : versionName(info.version)}
                  mono={false}
                />
                <ResultRow label={t('Biến thể (variant)')} value={info.variant} mono={false} />
                {info.time && (
                  <>
                    <ResultRow label={t('Thời điểm tạo')} value={info.time.toLocaleString(locale(), { dateStyle: 'full', timeStyle: 'medium' })} mono={false} />
                    <ResultRow label="ISO 8601" value={info.time.toISOString()} />
                  </>
                )}
              </Box>
            ) : (
              <Alert severity="error">{t('Không phải UUID hợp lệ (cần 32 chữ số hex, có hoặc không có dấu gạch).')}</Alert>
            ))}
        </Stack>
      </Section>
    </Stack>
  )
}
