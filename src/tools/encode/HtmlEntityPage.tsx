import { useState } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { decodeHtmlEntities, encodeHtmlEntities } from './codec.ts'
import TransformPage, { type TransformMode } from './TransformPage.tsx'

export default function HtmlEntityPage() {
  const [allNonAscii, setAllNonAscii] = useState(false)
  const modes: TransformMode[] = [
    {
      id: 'encode',
      label: 'Mã hoá',
      inputLabel: 'Văn bản / HTML',
      outputLabel: 'Đã mã hoá',
      placeholder: '<p class="a">Tôm & Jerry</p>',
      sample: '<a href="/tim?q=phở&trang=2">Phở “ngon” © 2025 — giá < 50.000₫</a>',
      reverse: 'decode',
      download: { name: 'html-entities.txt' },
      run: (s) => encodeHtmlEntities(s, allNonAscii),
    },
    {
      id: 'decode',
      label: 'Giải mã',
      inputLabel: 'Văn bản có entity',
      outputLabel: 'Văn bản',
      placeholder: '&lt;p&gt;T&ocirc;m &amp; Jerry &#128512;&lt;/p&gt;',
      sample: '&lt;p&gt;Ph&#7903; &amp; b&uacute;n &copy; 2025 &mdash; &#x1F35C; &euro;5&lt;/p&gt;',
      reverse: 'encode',
      download: { name: 'giai-ma.txt' },
      run: decodeHtmlEntities,
    },
  ]
  return (
    <TransformPage
      title="HTML Entity Encode / Decode"
      description="Đổi các ký tự đặc biệt của HTML (& < > &quot; ') thành entity để hiển thị an toàn, hoặc giải mã entity về ký tự thường."
      modes={modes}
      options={(modeId) =>
        modeId === 'encode' ? (
          <FormControlLabel
            control={<Switch checked={allNonAscii} onChange={(e) => setAllNonAscii(e.target.checked)} />}
            label="Mã hoá cả ký tự ngoài ASCII (dấu tiếng Việt, emoji) thành &#x…;"
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            Hiểu mọi entity có tên (&amp;nbsp; &amp;copy; &amp;eacute;…) và dạng số (&amp;#233; &amp;#xE9;).
          </Typography>
        )
      }
    />
  )
}
