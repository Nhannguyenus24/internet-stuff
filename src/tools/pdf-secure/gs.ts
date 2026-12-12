/** Kiểu dữ liệu trao đổi giữa trang và worker Ghostscript của nhóm "bảo mật PDF". */
export type GsRequest = { id: number; bytes: ArrayBuffer; args: string[] }

export type GsResponse =
  | { id: number; type: 'progress'; page: number; total: number }
  | { id: number; type: 'done'; buffer: ArrayBuffer }
  | { id: number; type: 'error'; code: GsErrorCode; detail?: string }

/** Worker không có từ điển i18n nên chỉ trả mã lỗi; luồng chính dịch ra thông báo. */
export type GsErrorCode = 'password' | 'memory' | 'invalid' | 'exit'

/** Các quyền có thể cho phép khi đặt mật khẩu chủ sở hữu. */
export interface Permissions {
  print: boolean
  copy: boolean
  modify: boolean
}

/**
 * Giá trị /P của PDF (số nguyên 32 bit có dấu). Bit 7–8 và 13–32 luôn bật; các bit quyền:
 * 3 in, 12 in chất lượng cao, 4 sửa, 6 ghi chú, 9 điền form, 11 sắp xếp trang, 5 sao chép, 10 trích cho trợ năng.
 */
export function permissionValue(p: Permissions): number {
  let flags = 0
  if (p.print) flags |= 4 | 2048
  if (p.modify) flags |= 8 | 32 | 256 | 1024
  if (p.copy) flags |= 16 | 512
  return (0xfffff0c0 | flags) | 0
}

const BASE = ['-sDEVICE=pdfwrite', '-dNOPAUSE', '-dBATCH', '-dSAFER', '-dAutoRotatePages=/None', '-dCompatibilityLevel=1.7']

/** Tham số Ghostscript để đặt mật khẩu (RC4 128 bit — mức cao nhất pdfwrite hỗ trợ). */
export function protectArgs(o: {
  userPassword: string
  ownerPassword: string
  permissions: Permissions
  /** Mật khẩu để mở file nguồn nếu file đó đang có hạn chế */
  sourcePassword?: string
}): string[] {
  return [
    ...BASE,
    ...(o.sourcePassword ? [`-sPDFPassword=${o.sourcePassword}`] : []),
    `-sOwnerPassword=${o.ownerPassword}`,
    ...(o.userPassword ? [`-sUserPassword=${o.userPassword}`] : []),
    '-dEncryptionR=3',
    '-dKeyLength=128',
    `-dPermissions=${permissionValue(o.permissions)}`,
  ]
}

/** Tham số Ghostscript để ghi lại PDF không mã hoá. */
export function unlockArgs(password: string): string[] {
  return [...BASE, ...(password ? [`-sPDFPassword=${password}`] : [])]
}
