/**
 * Ngân hàng / ví nhận chuyển khoản qua NAPAS 247, kèm mã BIN dùng trong VietQR.
 * Nguồn: danh sách BIN công bố của NAPAS / VietQR (đối chiếu api.vietqr.io/v2/banks).
 * Tên giữ theo tên giao dịch quen dùng; ngân hàng đã đổi tên ghi kèm tên cũ để dễ tìm.
 */
export interface Bank {
  bin: string
  /** Tên ngắn hiển thị */
  short: string
  /** Tên đầy đủ */
  name: string
  /** Mã viết tắt hay dùng (để tìm) */
  code: string
}

export const BANKS: Bank[] = [
  { bin: '970436', short: 'Vietcombank', code: 'VCB', name: 'Ngân hàng TMCP Ngoại thương Việt Nam' },
  { bin: '970415', short: 'VietinBank', code: 'ICB', name: 'Ngân hàng TMCP Công thương Việt Nam' },
  { bin: '970418', short: 'BIDV', code: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  { bin: '970405', short: 'Agribank', code: 'VBA', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam' },
  { bin: '970407', short: 'Techcombank', code: 'TCB', name: 'Ngân hàng TMCP Kỹ thương Việt Nam' },
  { bin: '970422', short: 'MB Bank', code: 'MB', name: 'Ngân hàng TMCP Quân đội' },
  { bin: '970416', short: 'ACB', code: 'ACB', name: 'Ngân hàng TMCP Á Châu' },
  { bin: '970432', short: 'VPBank', code: 'VPB', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', short: 'TPBank', code: 'TPB', name: 'Ngân hàng TMCP Tiên Phong' },
  { bin: '970403', short: 'Sacombank', code: 'STB', name: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970437', short: 'HDBank', code: 'HDB', name: 'Ngân hàng TMCP Phát triển TP. Hồ Chí Minh' },
  { bin: '970441', short: 'VIB', code: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam' },
  { bin: '970443', short: 'SHB', code: 'SHB', name: 'Ngân hàng TMCP Sài Gòn – Hà Nội' },
  { bin: '970431', short: 'Eximbank', code: 'EIB', name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam' },
  { bin: '970426', short: 'MSB', code: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam' },
  { bin: '970448', short: 'OCB', code: 'OCB', name: 'Ngân hàng TMCP Phương Đông' },
  { bin: '970440', short: 'SeABank', code: 'SEAB', name: 'Ngân hàng TMCP Đông Nam Á' },
  { bin: '970449', short: 'LPBank', code: 'LPB', name: 'Ngân hàng TMCP Lộc Phát Việt Nam (LienVietPostBank)' },
  { bin: '970429', short: 'SCB', code: 'SCB', name: 'Ngân hàng TMCP Sài Gòn' },
  { bin: '970428', short: 'Nam A Bank', code: 'NAB', name: 'Ngân hàng TMCP Nam Á' },
  { bin: '970425', short: 'ABBANK', code: 'ABB', name: 'Ngân hàng TMCP An Bình' },
  { bin: '970409', short: 'Bac A Bank', code: 'BAB', name: 'Ngân hàng TMCP Bắc Á' },
  { bin: '970438', short: 'BaoViet Bank', code: 'BVB', name: 'Ngân hàng TMCP Bảo Việt' },
  { bin: '970412', short: 'PVcomBank', code: 'PVCB', name: 'Ngân hàng TMCP Đại Chúng Việt Nam' },
  { bin: '970452', short: 'KienlongBank', code: 'KLB', name: 'Ngân hàng TMCP Kiên Long' },
  { bin: '970419', short: 'NCB', code: 'NCB', name: 'Ngân hàng TMCP Quốc Dân' },
  { bin: '970433', short: 'VietBank', code: 'VIETBANK', name: 'Ngân hàng TMCP Việt Nam Thương Tín' },
  { bin: '970454', short: 'BVBank', code: 'VCCB', name: 'Ngân hàng TMCP Bản Việt (Viet Capital Bank)' },
  { bin: '970400', short: 'Saigonbank', code: 'SGICB', name: 'Ngân hàng TMCP Sài Gòn Công Thương' },
  { bin: '970430', short: 'PGBank', code: 'PGB', name: 'Ngân hàng TMCP Thịnh vượng và Phát triển' },
  { bin: '970427', short: 'VietABank', code: 'VAB', name: 'Ngân hàng TMCP Việt Á' },
  { bin: '970408', short: 'GPBank', code: 'GPB', name: 'Ngân hàng Thương mại TNHH MTV Dầu Khí Toàn Cầu' },
  { bin: '970406', short: 'Vikki Bank', code: 'DOB', name: 'Ngân hàng TNHH MTV Số Vikki (DongA Bank)' },
  { bin: '970414', short: 'MBV', code: 'OCEANBANK', name: 'Ngân hàng TNHH MTV Việt Nam Hiện Đại (OceanBank)' },
  { bin: '970444', short: 'VCBNeo', code: 'CBB', name: 'Ngân hàng TNHH MTV Ngoại thương Công nghệ số (CBBank)' },
  { bin: '970446', short: 'Co-opBank', code: 'COOPBANK', name: 'Ngân hàng Hợp tác xã Việt Nam' },
  { bin: '999888', short: 'VBSP', code: 'VBSP', name: 'Ngân hàng Chính sách Xã hội' },
  { bin: '970421', short: 'VRB', code: 'VRB', name: 'Ngân hàng Liên doanh Việt – Nga' },
  { bin: '970434', short: 'Indovina', code: 'IVB', name: 'Ngân hàng TNHH Indovina' },
  { bin: '970424', short: 'Shinhan Bank', code: 'SHBVN', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam' },
  { bin: '970457', short: 'Woori Bank', code: 'WVN', name: 'Ngân hàng TNHH MTV Woori Việt Nam' },
  { bin: '970458', short: 'UOB', code: 'UOB', name: 'Ngân hàng TNHH MTV United Overseas Bank (Việt Nam)' },
  { bin: '970410', short: 'Standard Chartered', code: 'SCVN', name: 'Ngân hàng TNHH MTV Standard Chartered Việt Nam' },
  { bin: '458761', short: 'HSBC', code: 'HSBC', name: 'Ngân hàng TNHH MTV HSBC (Việt Nam)' },
  { bin: '970439', short: 'Public Bank', code: 'PBVN', name: 'Ngân hàng TNHH MTV Public Việt Nam' },
  { bin: '970442', short: 'Hong Leong', code: 'HLBVN', name: 'Ngân hàng TNHH MTV Hong Leong Việt Nam' },
  { bin: '422589', short: 'CIMB', code: 'CIMB', name: 'Ngân hàng TNHH MTV CIMB Việt Nam' },
  { bin: '970455', short: 'IBK Hà Nội', code: 'IBKHN', name: 'Ngân hàng Công nghiệp Hàn Quốc – CN Hà Nội' },
  { bin: '970456', short: 'IBK HCM', code: 'IBKHCM', name: 'Ngân hàng Công nghiệp Hàn Quốc – CN TP. Hồ Chí Minh' },
  { bin: '970462', short: 'Kookmin Hà Nội', code: 'KBHN', name: 'Ngân hàng Kookmin – CN Hà Nội' },
  { bin: '970463', short: 'Kookmin HCM', code: 'KBHCM', name: 'Ngân hàng Kookmin – CN TP. Hồ Chí Minh' },
  { bin: '668888', short: 'KBank', code: 'KBANK', name: 'Ngân hàng Đại chúng TNHH Kasikornbank – CN TP. Hồ Chí Minh' },
  { bin: '801011', short: 'Nonghyup', code: 'NHB', name: 'Ngân hàng Nonghyup – CN Hà Nội' },
  { bin: '796500', short: 'DBS', code: 'DBS', name: 'DBS Bank Ltd – CN TP. Hồ Chí Minh' },
  { bin: '533948', short: 'Citibank', code: 'CITIBANK', name: 'Ngân hàng Citibank Việt Nam' },
  { bin: '546034', short: 'Cake', code: 'CAKE', name: 'Ngân hàng số Cake by VPBank' },
  { bin: '546035', short: 'Ubank', code: 'UBANK', name: 'Ngân hàng số Ubank by VPBank' },
  { bin: '963388', short: 'Timo', code: 'TIMO', name: 'Ngân hàng số Timo by Bản Việt Bank' },
  { bin: '971005', short: 'Viettel Money', code: 'VTLMONEY', name: 'Tổng Công ty Dịch vụ số Viettel' },
  { bin: '971011', short: 'VNPT Money', code: 'VNPTMONEY', name: 'VNPT Money' },
]

/** Bỏ dấu, chữ thường — để tìm "vietcom", "ngoai thuong", "970436"… */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

export const bankSearchText = (b: Bank) => fold(`${b.short} ${b.code} ${b.bin} ${b.name}`)
