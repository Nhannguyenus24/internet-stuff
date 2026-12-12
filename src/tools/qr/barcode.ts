import { t } from '../../i18n/index.ts'

export interface BarcodeFormat {
  /** Tên định dạng của JsBarcode */
  id: string
  label: string
  hint: string
  example: string
  /** Trả về thông báo lỗi (tiếng Việt) hoặc null nếu hợp lệ */
  validate: (value: string) => string | null
}

/** Số kiểm tra GS1 (EAN/UPC/ITF-14): trọng số 3-1 tính từ phải sang */
export function gs1CheckDigit(body: string): number {
  let sum = 0
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48
    sum += d * (i % 2 === 0 ? 3 : 1)
  }
  return (10 - (sum % 10)) % 10
}

/** Mã GS1 dài cố định: nhận thiếu số kiểm tra (tự thêm) hoặc đủ (phải đúng). */
function gs1(total: number) {
  return (v: string): string | null => {
    if (!/^\d+$/.test(v)) return t('Chỉ được chứa chữ số 0–9.')
    if (v.length !== total && v.length !== total - 1) {
      return t('Cần {short} chữ số (số kiểm tra tự thêm) hoặc đủ {total} chữ số — đang có {count}.', { short: total - 1, total, count: v.length })
    }
    if (v.length === total) {
      const want = gs1CheckDigit(v.slice(0, -1))
      if (want !== Number(v[total - 1])) return t('Số kiểm tra (chữ số cuối) sai — đúng phải là {digit}.', { digit: want })
    }
    return null
  }
}

export const FORMATS: BarcodeFormat[] = [
  {
    id: 'CODE128',
    label: 'Code 128',
    hint: t('Chữ, số và ký hiệu ASCII — phổ biến nhất cho vận đơn, kho hàng'),
    example: 'ABC-12345',
    validate: (v) => (/^[\x20-\x7e]+$/.test(v) ? null : t('Chỉ nhận ký tự ASCII (không dấu tiếng Việt).')),
  },
  {
    id: 'EAN13',
    label: 'EAN-13',
    hint: t('12 chữ số + 1 số kiểm tra — mã hàng hoá bán lẻ'),
    example: '5901234123457',
    validate: gs1(13),
  },
  { id: 'EAN8', label: 'EAN-8', hint: t('7 chữ số + 1 số kiểm tra — sản phẩm nhỏ'), example: '96385074', validate: gs1(8) },
  { id: 'UPC', label: 'UPC-A', hint: t('11 chữ số + 1 số kiểm tra — bán lẻ Bắc Mỹ'), example: '123456789012', validate: gs1(12) },
  {
    id: 'CODE39',
    label: 'Code 39',
    hint: t('Chữ in hoa, số và - . $ / + % dấu cách'),
    example: 'CODE-39',
    validate: (v) => (/^[0-9A-Z\-. $/+%]+$/.test(v) ? null : t('Chỉ nhận chữ IN HOA, số và các ký tự - . $ / + % dấu cách.')),
  },
  { id: 'ITF14', label: 'ITF-14', hint: t('13 chữ số + 1 số kiểm tra — thùng hàng'), example: '10012345678902', validate: gs1(14) },
  {
    id: 'ITF',
    label: 'ITF (Interleaved 2 of 5)',
    hint: t('Chỉ chữ số, số lượng chữ số phải chẵn'),
    example: '123456',
    validate: (v) =>
      !/^\d+$/.test(v) ? t('Chỉ được chứa chữ số 0–9.') : v.length % 2 ? t('Số chữ số phải chẵn — đang có {count}.', { count: v.length }) : null,
  },
  {
    id: 'MSI',
    label: 'MSI',
    hint: t('Chỉ chữ số — kệ hàng, kho'),
    example: '1234567',
    validate: (v) => (/^\d+$/.test(v) ? null : t('Chỉ được chứa chữ số 0–9.')),
  },
  {
    id: 'codabar',
    label: 'Codabar',
    hint: t('Số và - $ : / . +, có thể mở/đóng bằng A–D'),
    example: 'A12345B',
    validate: (v) =>
      /^[A-D]?[0-9\-$:.+/]+[A-D]?$/.test(v) ? null : t('Chỉ nhận số và - $ : / . +, có thể bắt đầu/kết thúc bằng A, B, C hoặc D.'),
  },
  {
    id: 'pharmacode',
    label: 'Pharmacode',
    hint: t('Một số nguyên từ 3 đến 131070 — bao bì dược'),
    example: '1234',
    validate: (v) => (/^\d+$/.test(v) && Number(v) >= 3 && Number(v) <= 131070 ? null : t('Phải là số nguyên từ 3 đến 131070.')),
  },
]

export function validateBarcode(format: BarcodeFormat, value: string): string | null {
  if (!value) return t('Nhập nội dung mã vạch.')
  return format.validate(value)
}
