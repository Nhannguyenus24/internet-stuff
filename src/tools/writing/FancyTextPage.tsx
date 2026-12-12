import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { Section } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { STYLE_IDS, stylize, type StyleId } from './fancy.ts'

const LABELS: Record<StyleId, string> = {
  bold: t('Đậm'),
  italic: t('Nghiêng'),
  boldItalic: t('Đậm nghiêng'),
  sans: t('Không chân'),
  sansBold: t('Không chân đậm'),
  sansItalic: t('Không chân nghiêng'),
  script: t('Viết tay'),
  boldScript: t('Viết tay đậm'),
  fraktur: t('Chữ Gothic'),
  boldFraktur: t('Chữ Gothic đậm'),
  doubleStruck: t('Nét đôi'),
  monospace: t('Đơn cách (máy chữ)'),
  circled: t('Khoanh tròn'),
  circledNegative: t('Khoanh tròn nền đen'),
  squared: t('Đóng khung'),
  squaredNegative: t('Đóng khung nền đen'),
  fullwidth: t('Toàn khổ'),
  smallCaps: t('Chữ hoa nhỏ'),
  upsideDown: t('Lộn ngược'),
  strike: t('Gạch ngang'),
  underline: t('Gạch chân'),
  doubleUnderline: t('Gạch chân đôi'),
  overline: t('Gạch trên'),
  slash: t('Gạch chéo'),
}

const SAMPLE = locale() === 'vi' ? 'Xin chào Việt Nam 2026' : 'Hello World 2026'

export default function FancyTextPage() {
  const [text, setText] = useState(SAMPLE)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo chữ kiểu')}
        description={t(
          'Đổi chữ thường thành chữ đậm, nghiêng, viết tay, Gothic, khoanh tròn, lộn ngược… bằng ký tự Unicode — dán được vào Facebook, Instagram, Zalo, TikTok.',
        )}
      />
      <Section
        title={t('Văn bản của bạn')}
        action={
          <Button size="small" disabled={!text} onClick={() => setText('')}>
            {t('Xoá')}
          </Button>
        }
      >
        <TextField
          fullWidth
          multiline
          minRows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('Gõ hoặc dán văn bản vào đây…')}
          slotProps={{ htmlInput: { 'aria-label': t('Văn bản của bạn'), style: { fontSize: '1.125rem' } } }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {t(
            'Chữ có dấu tiếng Việt được giữ dấu nhưng một số phông có thể đặt dấu hơi lệch; chữ “đ” và các ký tự không có bản kiểu được giữ nguyên. Trình đọc màn hình có thể không đọc được chữ kiểu.',
          )}
        </Typography>
      </Section>
      <Box
        sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))' }}
      >
        {STYLE_IDS.map((id) => {
          const out = stylize(text, id)
          return (
            <Paper key={id} variant="outlined" sx={{ p: 1.5, minWidth: 0 }} data-style={id}>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {LABELS[id]}
                </Typography>
                <CopyButton text={out} disabled={!out} />
              </Stack>
              <Typography
                data-output
                sx={{ fontSize: '1.25rem', overflowWrap: 'anywhere', minHeight: '1.75rem', whiteSpace: 'pre-wrap' }}
              >
                {out || '—'}
              </Typography>
            </Paper>
          )
        })}
      </Box>
    </Stack>
  )
}
