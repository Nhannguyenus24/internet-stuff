import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import TransformPage, { type TransformMode } from './TransformPage.tsx'
import { t } from '../../i18n/index.ts'

function decode(input: string, plusAsSpace: boolean): string {
  const s = plusAsSpace ? input.replace(/\+/g, ' ') : input
  try {
    return decodeURIComponent(s)
  } catch {
    const bad = /%(?![0-9a-f]{2})/i.exec(s)
    throw new Error(
      bad
        ? t('Chuỗi %-encoding bị hỏng tại vị trí {position}: “{text}”', {
            position: bad.index + 1,
            text: s.slice(bad.index, bad.index + 3),
          })
        : t('Chuỗi %-encoding không phải UTF-8 hợp lệ.'),
      { cause: bad },
    )
  }
}

export default function UrlPage() {
  const [plusAsSpace, setPlusAsSpace] = useState(true)
  const modes: TransformMode[] = [
    {
      id: 'component',
      label: t('Mã hoá giá trị'),
      inputLabel: t('Văn bản'),
      outputLabel: t('Đã mã hoá'),
      placeholder: t('Giá trị của một tham số, vd: cà phê sữa & bánh mì'),
      sample: 'cà phê sữa đá & bánh mì? 100% ngon 😋',
      reverse: 'decode',
      run: encodeURIComponent,
    },
    {
      id: 'uri',
      label: t('Mã hoá cả URL'),
      inputLabel: 'URL',
      outputLabel: t('Đã mã hoá'),
      placeholder: 'https://vi.wikipedia.org/wiki/Việt Nam?q=phở bò',
      sample: 'https://vi.wikipedia.org/wiki/Việt Nam?q=phở bò&trang=1#lịch sử',
      reverse: 'decode',
      run: encodeURI,
    },
    {
      id: 'decode',
      label: t('Giải mã'),
      inputLabel: t('Chuỗi đã mã hoá'),
      outputLabel: t('Văn bản'),
      placeholder: 'c%C3%A0%20ph%C3%AA…',
      sample: 'https://vi.wikipedia.org/wiki/Vi%E1%BB%87t%20Nam?q=ph%E1%BB%9F+b%C3%B2',
      reverse: 'component',
      run: (s) => decode(s, plusAsSpace),
    },
  ]
  return (
    <TransformPage
      title={t('URL Encode / Decode')}
      description={t('Mã hoá ký tự đặc biệt và tiếng Việt thành dạng %XX để đặt vào URL, hoặc giải mã ngược lại.')}
      modes={modes}
      options={(modeId) =>
        modeId === 'decode' ? (
          <FormControlLabel
            control={<Switch checked={plusAsSpace} onChange={(e) => setPlusAsSpace(e.target.checked)} />}
            label={t('Coi dấu + là dấu cách (kiểu form/query string)')}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {modeId === 'component'
              ? t('Mã hoá mọi ký tự đặc biệt kể cả / ? & = — dùng cho giá trị của một tham số.')
              : t('Giữ nguyên các ký tự cấu trúc URL (: / ? & = #) — dùng cho cả đường dẫn.')}
          </Typography>
        )
      }
    />
  )
}
