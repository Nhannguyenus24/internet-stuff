import DataConvertPage from './DataConvertPage.tsx'

/** Bộ chuyển đổi vạn năng, chọn sẵn XML → JSON (nút đảo chiều cho JSON → XML). */
export default function XmlJsonPage() {
  return (
    <DataConvertPage
      title="XML ↔ JSON"
      description="Chuyển XML thành JSON và ngược lại, giữ nguyên thuộc tính của thẻ."
      initialFrom="xml"
      initialTo="json"
    />
  )
}
