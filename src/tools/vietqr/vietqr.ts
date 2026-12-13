/**
 * Mã VietQR chuyển khoản (NAPAS) — chuẩn EMVCo "merchant-presented QR".
 *
 * Cấu trúc (mỗi trường = ID 2 số + độ dài 2 số + giá trị):
 *   00 "01"                       phiên bản
 *   01 "11" | "12"                11 = mã tĩnh (dùng nhiều lần), 12 = mã động (có số tiền)
 *   38 …                          thông tin người nhận (NAPAS)
 *      00 "A000000727"            GUID của NAPAS
 *      01 …                       00 = BIN ngân hàng (6 số), 01 = số tài khoản / số thẻ
 *      02 "QRIBFTTA" | "QRIBFTTC" chuyển nhanh tới tài khoản / tới thẻ
 *   53 "704"                      VND
 *   54 số tiền                    (tuỳ chọn) số nguyên
 *   58 "VN"
 *   62 …                          08 = nội dung chuyển khoản (tuỳ chọn)
 *   63 CRC                        CRC16-CCITT (0x1021, khởi tạo 0xFFFF) trên toàn bộ chuỗi tính cả "6304"
 */

export type VietQrService = 'account' | 'card'

export interface VietQrInput {
  bin: string
  /** Số tài khoản hoặc số thẻ */
  account: string
  service: VietQrService
  /** Số tiền VND (số nguyên dương); bỏ trống → mã tĩnh */
  amount?: number | null
  /** Nội dung chuyển khoản, đã bỏ dấu */
  message?: string
  /** Ép điểm khởi tạo (chỉ để kiểm thử với chuỗi mẫu); mặc định 12 nếu có số tiền, 11 nếu không */
  initiation?: '11' | '12'
}

export const NAPAS_GUID = 'A000000727'
/** Giới hạn của EMVCo cho trường 62-08 (Purpose of Transaction) */
export const MESSAGE_MAX = 25
export const ACCOUNT_MAX = 19

function tlv(id: string, value: string): string {
  if (value.length > 99) throw new Error(`Field ${id} too long`)
  return id + String(value.length).padStart(2, '0') + value
}

/** CRC16-CCITT-FALSE: đa thức 0x1021, giá trị đầu 0xFFFF, không đảo bit — trả 4 ký tự hex in hoa. */
export function crc16(data: string): string {
  const bytes = new TextEncoder().encode(data)
  let crc = 0xffff
  for (const b of bytes) {
    crc ^= b << 8
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/** Bỏ dấu tiếng Việt và ký tự đặc biệt mà nhiều ngân hàng từ chối; gộp khoảng trắng. */
export function cleanMessage(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trimStart()
}

/** Chuẩn hoá số tài khoản: bỏ khoảng trắng, gạch, chấm; chữ in hoa. */
export function cleanAccount(raw: string): string {
  return raw.replace(/[\s.\-_]/g, '').toUpperCase()
}

export function buildVietQr(input: VietQrInput): string {
  const amount = input.amount && input.amount > 0 ? String(Math.round(input.amount)) : ''
  const message = (input.message ?? '').trim().slice(0, MESSAGE_MAX)
  const initiation = input.initiation ?? (amount ? '12' : '11')
  const beneficiary = tlv('00', input.bin) + tlv('01', input.account)
  const merchant =
    tlv('00', NAPAS_GUID) + tlv('01', beneficiary) + tlv('02', input.service === 'card' ? 'QRIBFTTC' : 'QRIBFTTA')
  let s = tlv('00', '01') + tlv('01', initiation) + tlv('38', merchant) + tlv('53', '704')
  if (amount) s += tlv('54', amount)
  s += tlv('58', 'VN')
  if (message) s += tlv('62', tlv('08', message))
  s += '6304'
  return s + crc16(s)
}

/** Lỗi nhập liệu (null nếu hợp lệ). Trả mã lỗi để trang dịch sang chữ. */
export function validateAccount(account: string, service: VietQrService): 'empty' | 'chars' | 'length' | 'card' | null {
  if (!account) return 'empty'
  if (service === 'card') {
    if (!/^\d+$/.test(account)) return 'chars'
    if (account.length < 16 || account.length > 19) return 'card'
    return null
  }
  if (!/^[A-Z0-9]+$/.test(account)) return 'chars'
  if (account.length > ACCOUNT_MAX) return 'length'
  return null
}
