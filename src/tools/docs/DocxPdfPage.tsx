import { useState } from 'react'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import DocxToPdfPanel from './DocxToPdfPanel.tsx'
import LimitsNote from './LimitsNote.tsx'
import { PDF_TO_WORD_LIMITS } from './limits.ts'
import PdfToWordPanel from './PdfToWordPanel.tsx'

type Direction = 'docx-pdf' | 'pdf-docx'

const DOCX_TO_PDF_LIMITS = [
  t('Giữ được: tiêu đề, đoạn văn, đậm/nghiêng/gạch chân, danh sách, bảng, ảnh, liên kết dạng chữ.'),
  t('Không giữ được: font gốc, màu, cột, khung chữ, đầu trang/chân trang, số trang, ngắt trang gốc — PDF sẽ không giống hệt bản in từ Word.'),
  t('PDF được tạo bằng chức năng in của trình duyệt nên cần thêm một bước chọn “Lưu dưới dạng PDF”.'),
]

export default function DocxPdfPage() {
  const [direction, setDirection] = useState<Direction>('docx-pdf')
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('DOCX ↔ PDF')}
        description={t('Chuyển file Word sang PDF, hoặc lấy chữ từ PDF về lại file Word.')}
      />
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        value={direction}
        onChange={(_, d: Direction | null) => d && setDirection(d)}
        aria-label={t('Chiều chuyển đổi')}
      >
        <ToggleButton value="docx-pdf">DOCX → PDF</ToggleButton>
        <ToggleButton value="pdf-docx">PDF → DOCX</ToggleButton>
      </ToggleButtonGroup>
      {direction === 'docx-pdf' ? <DocxToPdfPanel /> : <PdfToWordPanel />}
      <LimitsNote items={direction === 'docx-pdf' ? DOCX_TO_PDF_LIMITS : PDF_TO_WORD_LIMITS} />
    </Stack>
  )
}
