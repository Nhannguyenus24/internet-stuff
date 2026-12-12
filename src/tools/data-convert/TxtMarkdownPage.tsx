import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import { downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import TransformPage, { type TransformMode } from '../encode/TransformPage.tsx'
import { htmlDocument, markdownToHtml, markdownToText, textToMarkdown } from './markdown.ts'

const SAMPLE_MD = `# Công thức phở bò

Một bát phở **ngon** cần *nước dùng trong* và ~~không~~ bột ngọt vừa phải.

## Nguyên liệu

- 1 kg xương bò
- 500 g bánh phở
- Gia vị: quế, hồi, thảo quả

1. Chần xương
2. Ninh 6 tiếng

> Mẹo: nướng hành & gừng trước khi ninh.

| Món | Giá |
| --- | --- |
| Phở tái | 45.000₫ |

Xem thêm tại [Wikipedia](https://vi.wikipedia.org/wiki/Phở) hoặc chạy \`npm run pho\`.
`

const SAMPLE_TXT = `GHI CHÚ HỌP 12/05
# việc cần làm (không phải tiêu đề)

- Giá mới: 5 * 3 = 15 (chưa gồm VAT)
1. File cấu hình là config_dev_local.json
Dòng này nối tiếp dòng trên.

    Đoạn thụt đầu dòng <không phải thẻ HTML>
`

const modes: TransformMode[] = [
  {
    id: 'md-txt',
    label: 'Markdown → TXT',
    inputLabel: 'Markdown',
    outputLabel: t('Văn bản thuần'),
    sample: SAMPLE_MD,
    reverse: 'txt-md',
    accept: '.md,.markdown,.txt,text/markdown,text/plain',
    download: { name: 'tai-lieu.txt' },
    run: markdownToText,
  },
  {
    id: 'md-html',
    label: 'Markdown → HTML',
    inputLabel: 'Markdown',
    outputLabel: t('Mã HTML'),
    sample: SAMPLE_MD,
    accept: '.md,.markdown,.txt,text/markdown,text/plain',
    run: markdownToHtml,
  },
  {
    id: 'txt-md',
    label: 'TXT → Markdown',
    inputLabel: t('Văn bản thuần'),
    outputLabel: 'Markdown',
    sample: SAMPLE_TXT,
    reverse: 'md-txt',
    accept: '.txt,text/plain',
    download: { name: 'tai-lieu.md', mime: 'text/markdown;charset=utf-8' },
    run: textToMarkdown,
  },
]

const HINTS: Record<string, string> = {
  'md-txt': t('Bỏ hết ký hiệu định dạng (#, **, [](), bảng…) và giữ lại nội dung; liên kết được ghi kèm địa chỉ.'),
  'md-html': t('Tạo mã HTML từ Markdown (chuẩn GitHub: bảng, gạch ngang, danh sách việc). Có xem trước bên dưới.'),
  'txt-md':
    t('Thoát các ký tự đặc biệt (* _ # < > …) và giữ nguyên đoạn, chỗ xuống dòng — để văn bản hiển thị y như cũ khi dán vào nơi dùng Markdown.'),
}

export default function TxtMarkdownPage() {
  return (
    <TransformPage
      title={t('TXT ↔ Markdown')}
      description={t('Đổi Markdown thành văn bản thuần hoặc HTML, và biến văn bản thuần thành Markdown an toàn.')}
      modes={modes}
      options={(modeId) => (
        <Typography variant="body2" color="text.secondary">
          {HINTS[modeId]}
        </Typography>
      )}
      footer={({ modeId, output }) =>
        modeId === 'md-html' && output ? (
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="h6" component="h2" sx={{ flexGrow: 1 }}>
                {t('Xem trước')}
              </Typography>
              <Button
                variant="contained"
                startIcon={<DownloadIcon />}
                onClick={() => downloadText(htmlDocument(output), 'tai-lieu.html', 'text/html;charset=utf-8')}
              >
                {t('Tải trang HTML')}
              </Button>
            </Stack>
            {/* sandbox rỗng: HTML từ người dùng không chạy được script, không đụng được vào trang này */}
            <Box
              component="iframe"
              title={t('Xem trước HTML')}
              sandbox=""
              srcDoc={htmlDocument(output)}
              sx={{
                width: '100%',
                height: 420,
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: '#fff',
              }}
            />
          </Stack>
        ) : null
      }
    />
  )
}
