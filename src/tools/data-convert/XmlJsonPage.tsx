import DataConvertPage from './DataConvertPage.tsx'
import { t } from '../../i18n/index.ts'

/** Bộ chuyển đổi vạn năng, chọn sẵn XML → JSON (nút đảo chiều cho JSON → XML). */
export default function XmlJsonPage() {
  return (
    <DataConvertPage
      title={t('XML ↔ JSON')}
      description={t('Chuyển XML thành JSON và ngược lại, giữ nguyên thuộc tính của thẻ.')}
      initialFrom="xml"
      initialTo="json"
    />
  )
}
