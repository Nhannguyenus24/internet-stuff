import DataConvertPage from './DataConvertPage.tsx'
import { t } from '../../i18n/index.ts'

/** Bộ chuyển đổi vạn năng, chọn sẵn CSV → JSON (nút đảo chiều cho JSON → CSV). */
export default function CsvJsonPage() {
  return (
    <DataConvertPage
      title={t('CSV ↔ JSON')}
      description={t('Đổi bảng CSV thành mảng JSON và ngược lại; cột a.b.c tương ứng với dữ liệu lồng nhau.')}
      initialFrom="csv"
      initialTo="json"
    />
  )
}
