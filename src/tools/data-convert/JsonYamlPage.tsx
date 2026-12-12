import DataConvertPage from './DataConvertPage.tsx'
import { t } from '../../i18n/index.ts'

/** Bộ chuyển đổi vạn năng, chọn sẵn JSON → YAML (nút đảo chiều cho YAML → JSON). */
export default function JsonYamlPage() {
  return (
    <DataConvertPage
      title={t('JSON ↔ YAML')}
      description={t('Chuyển qua lại giữa JSON và YAML. Cần định dạng khác thì đổi ở hai ô Từ / Sang.')}
      initialFrom="json"
      initialTo="yaml"
    />
  )
}
