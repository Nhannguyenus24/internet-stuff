import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t, tRich } from '../../i18n/index.ts'
import ColorInput from './ColorInput.tsx'
import { contrastRatio, flatten, parseHex, suggestPassing, toHex, type RGBA } from './colorMath.ts'
import { MONO } from '../../theme.ts'

const CHECKS = [
  { label: t('Chữ thường'), sub: t('dưới 18pt (24px), hoặc dưới 14pt (18.66px) nếu in đậm'), aa: 4.5, aaa: 7 },
  { label: t('Chữ lớn'), sub: t('từ 18pt (24px), hoặc từ 14pt (18.66px) in đậm'), aa: 3, aaa: 4.5 },
  { label: t('Thành phần giao diện & đồ hoạ'), sub: t('viền ô nhập, biểu tượng, nét biểu đồ'), aa: 3, aaa: null },
]

function Verdict({ pass, level, need }: { pass: boolean; level: string; need: number }) {
  return (
    <Chip
      size="small"
      variant={pass ? 'filled' : 'outlined'}
      color={pass ? 'success' : 'error'}
      icon={pass ? <CheckCircleIcon /> : <HighlightOffIcon />}
      label={pass ? t('{level} đạt (≥ {need}:1)', { level, need }) : t('{level} chưa đạt (≥ {need}:1)', { level, need })}
    />
  )
}

export default function ContrastPage() {
  const [fg, setFg] = useState('#5f6b68')
  const [bg, setBg] = useState('#ffffff')

  const bgC = { ...(parseHex(bg) as RGBA), a: 1 }
  // Chữ bán trong suốt được trộn lên nền trước khi đo
  const fgC = flatten(parseHex(fg) as RGBA, bgC)
  const ratio = contrastRatio(fgC, bgC)
  // WCAG so với ngưỡng trên giá trị chưa làm tròn; hiển thị cắt bớt để không báo "4.5" khi thực ra 4.496
  const shown = (Math.floor(ratio * 100) / 100).toFixed(2)

  const suggestions = [4.5, 7]
    .filter((target) => ratio < target)
    .flatMap((target) => {
      const f = suggestPassing(fgC, bgC, target)
      const b = suggestPassing(bgC, fgC, target)
      return [
        f && { target, what: 'fg' as const, hex: toHex(f), apply: () => setFg(toHex(f)) },
        b && { target, what: 'bg' as const, hex: toHex(b), apply: () => setBg(toHex(b)) },
      ].filter((x) => !!x)
    })

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra độ tương phản')}
        description={t('Đo tỉ lệ tương phản giữa màu chữ và màu nền theo WCAG 2.x, xem đạt mức AA / AAA hay chưa.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto minmax(0, 1fr)' }, alignItems: 'start' }}>
          <ColorInput label={t('Màu chữ')} value={fg} alpha onChange={setFg} />
          <Tooltip title={t('Đổi chỗ chữ và nền')}>
            <IconButton
              aria-label={t('Đổi chỗ màu chữ và màu nền')}
              sx={{ justifySelf: 'center' }}
              onClick={() => {
                setFg(bg)
                setBg(toHex(fgC))
              }}
            >
              <SwapHorizIcon />
            </IconButton>
          </Tooltip>
          <ColorInput label={t('Màu nền')} value={bg} onChange={setBg} />
        </Box>
      </Paper>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="body2" color="text.secondary">
            {t('Tỉ lệ tương phản')}
          </Typography>
          <Typography
            data-testid="ratio"
            sx={{ fontSize: '3rem', fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', mb: 2 }}
          >
            {shown}
            <Typography component="span" sx={{ fontSize: '1.5rem', color: 'text.secondary' }}>
              {' '}: 1
            </Typography>
          </Typography>
          <Stack spacing={2} divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
            {CHECKS.map((c) => (
              <Box key={c.label}>
                <Typography sx={{ fontWeight: 600 }}>{c.label}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {c.sub}
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Verdict pass={ratio >= c.aa} level="AA" need={c.aa} />
                  {c.aaa && <Verdict pass={ratio >= c.aaa} level="AAA" need={c.aaa} />}
                </Stack>
              </Box>
            ))}
          </Stack>
        </Paper>

        <Stack spacing={3}>
          <Box
            data-testid="contrast-preview"
            sx={{ p: 3, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: bg, color: fg }}
          >
            <Typography sx={{ fontSize: 28, fontWeight: 700, color: 'inherit', mb: 1 }}>{t('Chữ lớn 28px đậm')}</Typography>
            <Typography sx={{ fontSize: 16, color: 'inherit', mb: 1.5 }}>
              {t('Chữ thường 16px: Con cáo nâu nhanh nhẹn nhảy qua chú chó lười — 0123456789.')}
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'inherit', mb: 2 }}>{t('Chữ nhỏ 13px dùng cho chú thích.')}</Typography>
            <Box
              sx={{
                display: 'inline-block',
                px: 2,
                py: 0.75,
                borderRadius: 1.5,
                border: '2px solid currentColor',
                fontSize: '0.9375rem',
                fontWeight: 600,
              }}
            >
              {t('Nút viền')}
            </Box>
          </Box>

          {suggestions.length > 0 ? (
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                {t('Gợi ý màu gần nhất đạt chuẩn')}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                {t('Giữ nguyên sắc độ, chỉ chỉnh độ sáng vừa đủ.')}
              </Typography>
              <Stack spacing={1}>
                {suggestions.map((s) => (
                  <Stack key={`${s.target}-${s.what}`} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Box sx={{ width: 28, height: 28, flexShrink: 0, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: s.hex }} />
                    <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0 }}>
                      {s.what === 'fg'
                        ? tRich('Đổi màu chữ thành <b>{hex}</b> để đạt {ratio}:1 ({level})', {
                            b: (c) => <b style={{ fontFamily: MONO }}>{c}</b>,
                            hex: s.hex,
                            ratio: s.target,
                            level: s.target === 4.5 ? 'AA' : 'AAA',
                          })
                        : tRich('Đổi màu nền thành <b>{hex}</b> để đạt {ratio}:1 ({level})', {
                            b: (c) => <b style={{ fontFamily: MONO }}>{c}</b>,
                            hex: s.hex,
                            ratio: s.target,
                            level: s.target === 4.5 ? 'AA' : 'AAA',
                          })}
                    </Typography>
                    <Button size="small" variant="outlined" onClick={s.apply}>
                      {t('Dùng')}
                    </Button>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          ) : (
            <Alert severity="success" variant="outlined">
              {t('Cặp màu này đạt mức cao nhất (AAA) cho mọi cỡ chữ.')}
            </Alert>
          )}
        </Stack>
      </Box>
    </Stack>
  )
}
