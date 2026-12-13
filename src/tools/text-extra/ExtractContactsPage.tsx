import { useMemo, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { locale, t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { extractEmails, extractPhones, extractUrls, type Extracted, type Phone, type PhoneFormat } from './lib.ts'

const nf = new Intl.NumberFormat(locale())

const SAMPLE = `Chào anh chị,
Mọi thắc mắc xin gửi về hotro@congty.vn hoặc Sales.Team@Example.com (sales.team@example.com).
Hotline: 1900 1234 — Di động/Zalo: 0901 234 567, +84 912.345.678; văn phòng (028) 3822 1234.
Chi nhánh Singapore: +65 6123 4567. Website: https://congty.vn/lien-he và www.example.com/docs?lang=vi.
Đơn hàng #20241213 ngày 13/12/2024 — mã khách 123456789.`

const KIND_LABEL: Record<Phone['kind'], string> = {
  'vn-mobile': t('Di động VN'),
  'vn-landline': t('Cố định VN'),
  'vn-hotline': t('Tổng đài 1800/1900'),
  intl: t('Quốc tế'),
}

function ResultList({
  title,
  items,
  file,
  render,
}: {
  title: string
  items: Extracted[]
  file: string
  render?: (it: Extracted) => ReactNode
}) {
  const text = items.map((i) => i.value).join('\n')
  const dupes = items.reduce((s, i) => s + i.count - 1, 0)
  return (
    <Section
      title={`${title} (${nf.format(items.length)})`}
      action={
        <Stack direction="row" spacing={0.5}>
          <CopyButton text={text} label={t('Chép tất cả')} />
          <Button size="small" startIcon={<DownloadIcon fontSize="small" />} disabled={!text} onClick={() => downloadText(text, file)}>
            {t('Tải về')}
          </Button>
        </Stack>
      }
    >
      {items.length === 0 ? (
        <Typography color="text.secondary">{t('Không tìm thấy.')}</Typography>
      ) : (
        <>
          <Stack sx={{ maxHeight: 420, overflowY: 'auto' }}>
            {items.map((it) => (
              <Stack
                key={it.value}
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', py: 0.5, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}
              >
                <Typography sx={{ fontFamily: MONO, fontSize: '0.9375rem', flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  {it.value}
                </Typography>
                {render?.(it)}
                {it.count > 1 && <Chip size="small" variant="outlined" label={`× ${nf.format(it.count)}`} />}
                <CopyButton text={it.value} />
              </Stack>
            ))}
          </Stack>
          {dupes > 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              {t('Đã bỏ {count} mục trùng lặp.', { count: nf.format(dupes) })}
            </Typography>
          )}
        </>
      )}
    </Section>
  )
}

export default function ExtractContactsPage() {
  const [text, setText] = useState('')
  const [format, setFormat] = useState<PhoneFormat>('local')
  const [sort, setSort] = useState(false)
  const r = useMemo(() => {
    const order = <T extends Extracted>(xs: T[]) => (sort ? [...xs].sort((a, b) => a.value.localeCompare(b.value)) : xs)
    return {
      emails: order(extractEmails(text)),
      urls: order(extractUrls(text)),
      phones: order(extractPhones(text, format)),
    }
  }, [text, format, sort])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Trích xuất email, link, số điện thoại')}
        description={t('Dán văn bản bất kỳ — lấy ra danh sách email, đường link và số điện thoại (Việt Nam và quốc tế), đã bỏ trùng.')}
      />
      <CodeField
        label={t('Văn bản')}
        value={text}
        onChange={setText}
        minRows={8}
        placeholder={t('Dán email, trang web, danh bạ, tin nhắn… vào đây')}
        actions={
          <>
            <Button size="small" onClick={() => setText(SAMPLE)}>
              {t('Dán mẫu')}
            </Button>
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              {t('Xoá')}
            </Button>
          </>
        }
      />
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField select size="small" label={t('Định dạng số điện thoại')} value={format} onChange={(e) => setFormat(e.target.value as PhoneFormat)} sx={{ minWidth: 260 }}>
          <MenuItem value="local">{t('Số liền, đầu 0 (0901234567)')}</MenuItem>
          <MenuItem value="e164">{t('Quốc tế +84 (+84901234567)')}</MenuItem>
          <MenuItem value="original">{t('Giữ nguyên như trong văn bản')}</MenuItem>
        </TextField>
        <FormControlLabel control={<Checkbox checked={sort} onChange={(e) => setSort(e.target.checked)} />} label={t('Sắp xếp theo ABC')} />
      </Stack>
      {text && (
        <StatGrid
          items={[
            { label: t('Email'), value: nf.format(r.emails.length), primary: true },
            { label: t('Đường link'), value: nf.format(r.urls.length), primary: true },
            { label: t('Số điện thoại'), value: nf.format(r.phones.length), primary: true },
          ]}
        />
      )}
      {text && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(3, minmax(0, 1fr))' } }}>
          <ResultList title={t('Email')} items={r.emails} file="email.txt" />
          <ResultList title={t('Đường link')} items={r.urls} file="links.txt" />
          <ResultList
            title={t('Số điện thoại')}
            items={r.phones}
            file="so-dien-thoai.txt"
            render={(it) => (
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                {KIND_LABEL[(it as Phone).kind]}
              </Typography>
            )}
          />
        </Box>
      )}
      <Typography variant="caption" color="text.secondary">
        {t('Số Việt Nam được nhận khi viết dạng 0…, 84… hoặc +84… (di động 10 số, cố định 11 số, tổng đài 1800/1900), cho phép cách nhau bởi dấu cách, chấm, gạch. Số nước ngoài cần có mã quốc gia (+ hoặc 00) ở đầu.')}
      </Typography>
    </Stack>
  )
}
