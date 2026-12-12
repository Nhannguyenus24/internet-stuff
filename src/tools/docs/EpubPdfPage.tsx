import { useState } from 'react'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import EpubToPdfPanel from './EpubToPdfPanel.tsx'
import LimitsNote from './LimitsNote.tsx'
import PdfToEpubPanel from './PdfToEpubPanel.tsx'

type Direction = 'epub-pdf' | 'pdf-epub'

const EPUB_TO_PDF_LIMITS = [
  t('Giữ được chữ, ảnh, bảng và phần lớn kiểu trình bày (CSS) của sách; các chương nối theo đúng thứ tự đọc.'),
  t('Không có mục lục bấm được, số trang hay đầu trang riêng; sách có khoá bản quyền (DRM) không đọc được.'),
  t('PDF được tạo bằng chức năng in của trình duyệt nên cần thêm một bước chọn “Lưu dưới dạng PDF”. Sách rất dài có thể mất một lúc để dàn trang.'),
]

const PDF_TO_EPUB_LIMITS = [
  t('Chỉ lấy chữ: tiêu đề, đoạn văn, chữ đậm/nghiêng. Ảnh, bảng và bố cục gốc không được giữ.'),
  t('PDF chia nhiều cột có thể ra sai thứ tự đọc; đầu trang/chân trang lặp lại sẽ lẫn vào nội dung.'),
  t('Không có OCR: PDF scan (trang là ảnh chụp) không chuyển được.'),
]

export default function EpubPdfPage() {
  const [direction, setDirection] = useState<Direction>('epub-pdf')
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('EPUB ↔ PDF')}
        description={t('Chuyển sách điện tử EPUB sang PDF để in/đọc, hoặc đổi PDF chữ thành EPUB cho máy đọc sách.')}
      />
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        value={direction}
        onChange={(_, d: Direction | null) => d && setDirection(d)}
        aria-label={t('Chiều chuyển đổi')}
      >
        <ToggleButton value="epub-pdf">EPUB → PDF</ToggleButton>
        <ToggleButton value="pdf-epub">PDF → EPUB</ToggleButton>
      </ToggleButtonGroup>
      {direction === 'epub-pdf' ? <EpubToPdfPanel /> : <PdfToEpubPanel />}
      <LimitsNote items={direction === 'epub-pdf' ? EPUB_TO_PDF_LIMITS : PDF_TO_EPUB_LIMITS} />
    </Stack>
  )
}
