import Stack from '@mui/material/Stack'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import LimitsNote from './LimitsNote.tsx'
import { PDF_TO_WORD_LIMITS } from './limits.ts'
import PdfToWordPanel from './PdfToWordPanel.tsx'

export default function PdfToWordPage() {
  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('PDF sang Word')}
        description={t('Lấy nội dung chữ trong PDF và dựng lại thành file .docx chỉnh sửa được.')}
      />
      <PdfToWordPanel />
      <LimitsNote items={PDF_TO_WORD_LIMITS} />
    </Stack>
  )
}
