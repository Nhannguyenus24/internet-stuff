import { t } from '../../i18n/index.ts'

export type QrType = 'text' | 'wifi' | 'vcard' | 'email' | 'sms' | 'phone'

export interface QrFields {
  text: string
  wifiSsid: string
  wifiPassword: string
  wifiSecurity: 'WPA' | 'WEP' | 'nopass'
  wifiHidden: boolean
  vFirstName: string
  vLastName: string
  vOrg: string
  vTitle: string
  vPhone: string
  vEmail: string
  vUrl: string
  vAddress: string
  emailTo: string
  emailSubject: string
  emailBody: string
  smsNumber: string
  smsMessage: string
  phone: string
}

export const EMPTY_FIELDS: QrFields = {
  text: '',
  wifiSsid: '',
  wifiPassword: '',
  wifiSecurity: 'WPA',
  wifiHidden: false,
  vFirstName: '',
  vLastName: '',
  vOrg: '',
  vTitle: '',
  vPhone: '',
  vEmail: '',
  vUrl: '',
  vAddress: '',
  emailTo: '',
  emailSubject: '',
  emailBody: '',
  smsNumber: '',
  smsMessage: '',
  phone: '',
}

/** Wi-Fi: các ký tự \ ; , : " phải được thoát bằng dấu \ */
const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, '\\$1')

/** vCard 3.0: thoát \ ; , và xuống dòng */
const vEscape = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')

const cleanPhone = (s: string) => s.replace(/[^\d+*#]/g, '')

/**
 * Chuỗi sẽ được mã hoá vào QR. Trả về '' khi chưa đủ thông tin tối thiểu
 * (kèm `missing` nói cần nhập gì).
 */
export function buildPayload(type: QrType, f: QrFields): { payload: string; missing?: string } {
  switch (type) {
    case 'text':
      return f.text ? { payload: f.text } : { payload: '', missing: t('Nhập văn bản hoặc đường dẫn.') }
    case 'wifi': {
      if (!f.wifiSsid) return { payload: '', missing: t('Nhập tên mạng Wi-Fi (SSID).') }
      if (f.wifiSecurity !== 'nopass' && !f.wifiPassword) return { payload: '', missing: t('Nhập mật khẩu Wi-Fi, hoặc chọn “Không mật khẩu”.') }
      const parts = [`T:${f.wifiSecurity}`, `S:${wifiEscape(f.wifiSsid)}`]
      if (f.wifiSecurity !== 'nopass') parts.push(`P:${wifiEscape(f.wifiPassword)}`)
      if (f.wifiHidden) parts.push('H:true')
      return { payload: `WIFI:${parts.join(';')};;` }
    }
    case 'vcard': {
      const first = f.vFirstName.trim()
      const last = f.vLastName.trim()
      if (!first && !last && !f.vOrg.trim()) return { payload: '', missing: t('Nhập ít nhất họ tên hoặc tên công ty.') }
      // Tên hiển thị theo thứ tự tiếng Việt: họ trước, tên sau
      const fn = [last, first].filter(Boolean).join(' ') || f.vOrg.trim()
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEscape(last)};${vEscape(first)};;;`, `FN:${vEscape(fn)}`]
      if (f.vOrg.trim()) lines.push(`ORG:${vEscape(f.vOrg.trim())}`)
      if (f.vTitle.trim()) lines.push(`TITLE:${vEscape(f.vTitle.trim())}`)
      if (cleanPhone(f.vPhone)) lines.push(`TEL;TYPE=CELL:${cleanPhone(f.vPhone)}`)
      if (f.vEmail.trim()) lines.push(`EMAIL:${vEscape(f.vEmail.trim())}`)
      if (f.vUrl.trim()) lines.push(`URL:${f.vUrl.trim()}`)
      if (f.vAddress.trim()) lines.push(`ADR:;;${vEscape(f.vAddress.trim())};;;;`)
      lines.push('END:VCARD')
      return { payload: lines.join('\r\n') }
    }
    case 'email': {
      const to = f.emailTo.trim()
      if (!to) return { payload: '', missing: t('Nhập địa chỉ email người nhận.') }
      const q = [
        f.emailSubject && `subject=${encodeURIComponent(f.emailSubject)}`,
        f.emailBody && `body=${encodeURIComponent(f.emailBody)}`,
      ].filter(Boolean)
      return { payload: `mailto:${to}${q.length ? `?${q.join('&')}` : ''}` }
    }
    case 'sms': {
      const n = cleanPhone(f.smsNumber)
      if (!n) return { payload: '', missing: t('Nhập số điện thoại.') }
      return { payload: `SMSTO:${n}:${f.smsMessage}` }
    }
    case 'phone': {
      const n = cleanPhone(f.phone)
      return n ? { payload: `tel:${n}` } : { payload: '', missing: t('Nhập số điện thoại.') }
    }
  }
}
