import { t } from '../../i18n/index.ts'

export interface LatLng {
  lat: number
  lng: number
}

const RAD = Math.PI / 180
const DEG = 180 / Math.PI
// WGS-84
const A = 6378137
const F = 1 / 298.257223563
const B = A * (1 - F)
/** Bán kính trung bình của Trái Đất (IUGG), mét */
export const EARTH_RADIUS = 6371008.8

export const validLatLng = (p: LatLng) =>
  Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180

/* ---------- Đọc toạ độ ---------- */

const NUM = String.raw`\d+(?:[.,]\d+)?`

/**
 * Đọc một góc: "48.8584", "-2,2945", "48°51'30.2\"N", "48 51 30.2 N", "48°51.504'N".
 * Trả về độ thập phân + hướng (nếu có chữ N/S/E/W/B/Đ/T).
 */
export function parseAngle(text: string): { value: number; axis?: 'lat' | 'lng' } | null {
  let s = text.trim().toUpperCase()
  if (!s) return null
  // Hướng tiếng Việt: B(ắc) N(am) Đ(ông) T(ây) — "N" trùng North nên chỉ đổi Đ/T/B
  let hemi: string | undefined
  const hm = /^([NSEWBĐT])\s*(.*)$/.exec(s) ?? /^(.*?)\s*([NSEWBĐT])$/.exec(s)
  if (hm) {
    const letter = /^[NSEWBĐT]$/.test(hm[1]) ? hm[1] : hm[2]
    s = (/^[NSEWBĐT]$/.test(hm[1]) ? hm[2] : hm[1]).trim()
    hemi = letter
  }
  const m = new RegExp(
    String.raw`^([+-])?\s*(${NUM})\s*(?:°|º|D|\s)?\s*(?:(${NUM})\s*(?:'|′|’|M|\s)?\s*)?(?:(${NUM})\s*(?:"|″|”|''|S)?)?$`,
  ).exec(s)
  if (!m) return null
  const n = (x: string | undefined) => (x === undefined ? 0 : Number(x.replace(',', '.')))
  const deg = n(m[2])
  const min = n(m[3])
  const sec = n(m[4])
  if (min >= 60 || sec >= 60) return null
  if ((m[3] !== undefined && !Number.isInteger(deg)) || (m[4] !== undefined && !Number.isInteger(min))) return null
  let value = deg + min / 60 + sec / 3600
  if (m[1] === '-') value = -value
  let axis: 'lat' | 'lng' | undefined
  if (hemi) {
    if (m[1]) return null // vừa dấu vừa chữ hướng → mơ hồ
    // Quy ước: B = Bắc, N = North (tiếng Anh). "Nam" tiếng Việt hãy dùng S.
    if (hemi === 'S' || hemi === 'W' || hemi === 'T') value = -value
    axis = hemi === 'N' || hemi === 'S' || hemi === 'B' ? 'lat' : 'lng'
  }
  return { value, axis }
}

/** Đọc một cặp "lat, lng" ở dạng thập phân, DMS hoặc DDM. */
export function parseLatLng(text: string): LatLng | null {
  const s = text.trim().replace(/^geo:/i, '')
  if (!s) return null
  const candidates: [string, string][] = []
  // Ưu tiên tách theo dấu phẩy/chấm phẩy theo sau là khoảng trắng, rồi tới chữ hướng, rồi khoảng trắng
  for (const re of [/\s*;\s*/, /,\s+/, /\s*,\s*/]) {
    const parts = s.split(re)
    if (parts.length === 2) candidates.push([parts[0], parts[1]])
  }
  const byHemi = /^(.*?[NSEWBĐT])[\s,;]*(\S.*)$/i.exec(s)
  if (byHemi) candidates.push([byHemi[1], byHemi[2]])
  const byHemiLead = /^([NSEWBĐT].*?)[\s,;]+([NSEWBĐT].*)$/i.exec(s)
  if (byHemiLead) candidates.push([byHemiLead[1], byHemiLead[2]])
  const ws = s.split(/\s+/)
  if (ws.length === 2) candidates.push([ws[0], ws[1]])

  for (const [p1, p2] of candidates) {
    const a = parseAngle(p1)
    const b = parseAngle(p2)
    if (!a || !b) continue
    if (a.axis && a.axis === b.axis) continue
    const swapped = a.axis === 'lng' || b.axis === 'lat'
    const p = swapped ? { lat: b.value, lng: a.value } : { lat: a.value, lng: b.value }
    if (validLatLng(p)) return p
  }
  return null
}

/* ---------- Định dạng ---------- */

export const formatDecimal = (p: LatLng, digits = 6) => `${p.lat.toFixed(digits)}, ${p.lng.toFixed(digits)}`

function dmsParts(value: number, secDigits: number) {
  const abs = Math.abs(value)
  // Làm tròn ở đơn vị giây trước rồi mới tách, để không ra 60.00"
  const scale = 10 ** secDigits
  const total = Math.round(abs * 3600 * scale) / scale
  const d = Math.floor(total / 3600)
  const m = Math.floor((total - d * 3600) / 60)
  const s = total - d * 3600 - m * 60
  return { d, m, s }
}

export function formatDMS(p: LatLng, secDigits = 2): string {
  const one = (v: number, pos: string, neg: string) => {
    const { d, m, s } = dmsParts(v, secDigits)
    return `${d}°${String(m).padStart(2, '0')}'${s.toFixed(secDigits).padStart(secDigits + 3, '0')}"${v < 0 ? neg : pos}`
  }
  return `${one(p.lat, 'N', 'S')} ${one(p.lng, 'E', 'W')}`
}

export function formatDDM(p: LatLng, minDigits = 4): string {
  const one = (v: number, pos: string, neg: string) => {
    const scale = 10 ** minDigits
    const total = Math.round(Math.abs(v) * 60 * scale) / scale
    const d = Math.floor(total / 60)
    const m = total - d * 60
    return `${d}°${m.toFixed(minDigits).padStart(minDigits + 3, '0')}'${v < 0 ? neg : pos}`
  }
  return `${one(p.lat, 'N', 'S')} ${one(p.lng, 'E', 'W')}`
}

/* ---------- Khoảng cách ---------- */

/** Khoảng cách đường tròn lớn (mét) trên mặt cầu bán kính trung bình */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD
  const dLng = (b.lng - a.lng) * RAD
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Góc phương vị ban đầu A→B trên mặt cầu, 0–360° (0 = Bắc) */
export function initialBearing(a: LatLng, b: LatLng): number {
  const φ1 = a.lat * RAD
  const φ2 = b.lat * RAD
  const Δλ = (b.lng - a.lng) * RAD
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (Math.atan2(y, x) * DEG + 360) % 360
}

/** Trung điểm trên đường tròn lớn */
export function midpoint(a: LatLng, b: LatLng): LatLng {
  const φ1 = a.lat * RAD
  const λ1 = a.lng * RAD
  const φ2 = b.lat * RAD
  const Δλ = (b.lng - a.lng) * RAD
  const bx = Math.cos(φ2) * Math.cos(Δλ)
  const by = Math.cos(φ2) * Math.sin(Δλ)
  const φ3 = Math.atan2(Math.sin(φ1) + Math.sin(φ2), Math.sqrt((Math.cos(φ1) + bx) ** 2 + by ** 2))
  const λ3 = λ1 + Math.atan2(by, Math.cos(φ1) + bx)
  return { lat: φ3 * DEG, lng: ((λ3 * DEG + 540) % 360) - 180 }
}

export interface VincentyResult {
  /** mét */
  distance: number
  /** Phương vị tại A và tại B (hướng đi tiếp), độ 0–360 */
  initialBearing: number
  finalBearing: number
}

/**
 * Bài toán nghịch Vincenty trên ellipsoid WGS-84. Trả null khi không hội tụ
 * (hai điểm gần đối cực) — lúc đó nên dùng kết quả haversine.
 */
export function vincenty(p1: LatLng, p2: LatLng): VincentyResult | null {
  if (p1.lat === p2.lat && p1.lng === p2.lng) return { distance: 0, initialBearing: 0, finalBearing: 0 }
  const L = (p2.lng - p1.lng) * RAD
  const U1 = Math.atan((1 - F) * Math.tan(p1.lat * RAD))
  const U2 = Math.atan((1 - F) * Math.tan(p2.lat * RAD))
  const sinU1 = Math.sin(U1)
  const cosU1 = Math.cos(U1)
  const sinU2 = Math.sin(U2)
  const cosU2 = Math.cos(U2)
  let λ = L
  let sinσ = 0
  let cosσ = 0
  let σ = 0
  let cosSqα = 0
  let cos2σm = 0
  let sinλ = 0
  let cosλ = 0
  for (let i = 0; ; i++) {
    sinλ = Math.sin(λ)
    cosλ = Math.cos(λ)
    sinσ = Math.hypot(cosU2 * sinλ, cosU1 * sinU2 - sinU1 * cosU2 * cosλ)
    if (sinσ === 0) return { distance: 0, initialBearing: 0, finalBearing: 0 }
    cosσ = sinU1 * sinU2 + cosU1 * cosU2 * cosλ
    σ = Math.atan2(sinσ, cosσ)
    const sinα = (cosU1 * cosU2 * sinλ) / sinσ
    cosSqα = 1 - sinα * sinα
    cos2σm = cosSqα === 0 ? 0 : cosσ - (2 * sinU1 * sinU2) / cosSqα
    const C = (F / 16) * cosSqα * (4 + F * (4 - 3 * cosSqα))
    const λNew = L + (1 - C) * F * sinα * (σ + C * sinσ * (cos2σm + C * cosσ * (-1 + 2 * cos2σm * cos2σm)))
    const done = Math.abs(λNew - λ) < 1e-12
    λ = λNew
    if (done) break
    if (i >= 200) return null
  }
  const uSq = (cosSqα * (A * A - B * B)) / (B * B)
  const AA = 1 + (uSq / 16384) * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq)))
  const BB = (uSq / 1024) * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)))
  const Δσ =
    BB *
    sinσ *
    (cos2σm +
      (BB / 4) *
        (cosσ * (-1 + 2 * cos2σm * cos2σm) -
          (BB / 6) * cos2σm * (-3 + 4 * sinσ * sinσ) * (-3 + 4 * cos2σm * cos2σm)))
  const α1 = Math.atan2(cosU2 * Math.sin(λ), cosU1 * sinU2 - sinU1 * cosU2 * Math.cos(λ))
  const α2 = Math.atan2(cosU1 * Math.sin(λ), -sinU1 * cosU2 + cosU1 * sinU2 * Math.cos(λ))
  return {
    distance: B * AA * (σ - Δσ),
    initialBearing: (α1 * DEG + 360) % 360,
    finalBearing: (α2 * DEG + 360) % 360,
  }
}

// Dịch cả cụm "hướng …" (không tách chữ viết tắt) để mỗi ngôn ngữ tự đặt trật tự từ
const COMPASS = [
  t('hướng B'),
  t('hướng BĐB'),
  t('hướng ĐB'),
  t('hướng ĐĐB'),
  t('hướng Đ'),
  t('hướng ĐĐN'),
  t('hướng ĐN'),
  t('hướng NĐN'),
  t('hướng N'),
  t('hướng NTN'),
  t('hướng TN'),
  t('hướng TTN'),
  t('hướng T'),
  t('hướng TTB'),
  t('hướng TB'),
  t('hướng BTB'),
]
/** Hướng la bàn 16 điểm, dạng cụm "hướng ĐB" theo ngôn ngữ đang dùng (tiếng Việt: B, ĐB, Đ, ĐN, N, TN, T, TB…) */
export const compass = (bearing: number) => COMPASS[Math.round((((bearing % 360) + 360) % 360) / 22.5) % 16]

/* ---------- UTM (WGS-84, chuỗi Krüger) ---------- */

export interface UTM {
  zone: number
  /** Chữ dải vĩ độ MGRS (C–X), chỉ để hiển thị */
  band: string
  hemisphere: 'N' | 'S'
  easting: number
  northing: number
}

const K0 = 0.9996
const N1 = F / (2 - F)
const A_BAR = (A / (1 + N1)) * (1 + N1 ** 2 / 4 + N1 ** 4 / 64)
const ALPHA = [
  N1 / 2 - (2 / 3) * N1 ** 2 + (5 / 16) * N1 ** 3,
  (13 / 48) * N1 ** 2 - (3 / 5) * N1 ** 3,
  (61 / 240) * N1 ** 3,
]
const BETA = [
  N1 / 2 - (2 / 3) * N1 ** 2 + (37 / 96) * N1 ** 3,
  (1 / 48) * N1 ** 2 + (1 / 15) * N1 ** 3,
  (17 / 480) * N1 ** 3,
]
const DELTA = [
  2 * N1 - (2 / 3) * N1 ** 2 - 2 * N1 ** 3,
  (7 / 3) * N1 ** 2 - (8 / 5) * N1 ** 3,
  (56 / 15) * N1 ** 3,
]

const BANDS = 'CDEFGHJKLMNPQRSTUVWX'

/** UTM chỉ định nghĩa cho vĩ độ −80° … 84° */
export const utmDefined = (p: LatLng) => p.lat >= -80 && p.lat <= 84

export function toUTM(p: LatLng): UTM {
  let zone = Math.min(60, Math.floor((p.lng + 180) / 6) + 1)
  // Ngoại lệ Na Uy và Svalbard
  if (p.lat >= 56 && p.lat < 64 && p.lng >= 3 && p.lng < 12) zone = 32
  if (p.lat >= 72 && p.lat <= 84) {
    if (p.lng >= 0 && p.lng < 9) zone = 31
    else if (p.lng >= 9 && p.lng < 21) zone = 33
    else if (p.lng >= 21 && p.lng < 33) zone = 35
    else if (p.lng >= 33 && p.lng < 42) zone = 37
  }
  const λ0 = ((zone - 1) * 6 - 180 + 3) * RAD
  const φ = p.lat * RAD
  const λ = p.lng * RAD - λ0
  const s = (2 * Math.sqrt(N1)) / (1 + N1)
  const tau = Math.sinh(Math.atanh(Math.sin(φ)) - s * Math.atanh(s * Math.sin(φ)))
  const ξp = Math.atan2(tau, Math.cos(λ))
  const ηp = Math.atanh(Math.sin(λ) / Math.sqrt(1 + tau * tau))
  let ξ = ξp
  let η = ηp
  for (let j = 1; j <= 3; j++) {
    ξ += ALPHA[j - 1] * Math.sin(2 * j * ξp) * Math.cosh(2 * j * ηp)
    η += ALPHA[j - 1] * Math.cos(2 * j * ξp) * Math.sinh(2 * j * ηp)
  }
  const hemisphere = p.lat < 0 ? 'S' : 'N'
  const band = BANDS[Math.min(19, Math.max(0, Math.floor((p.lat + 80) / 8)))]
  return {
    zone,
    band,
    hemisphere,
    easting: 500000 + K0 * A_BAR * η,
    northing: (hemisphere === 'S' ? 10000000 : 0) + K0 * A_BAR * ξ,
  }
}

export function fromUTM(u: Pick<UTM, 'zone' | 'hemisphere' | 'easting' | 'northing'>): LatLng {
  const ξ = (u.northing - (u.hemisphere === 'S' ? 10000000 : 0)) / (K0 * A_BAR)
  const η = (u.easting - 500000) / (K0 * A_BAR)
  let ξp = ξ
  let ηp = η
  for (let j = 1; j <= 3; j++) {
    ξp -= BETA[j - 1] * Math.sin(2 * j * ξ) * Math.cosh(2 * j * η)
    ηp -= BETA[j - 1] * Math.cos(2 * j * ξ) * Math.sinh(2 * j * η)
  }
  const χ = Math.asin(Math.sin(ξp) / Math.cosh(ηp))
  let φ = χ
  for (let j = 1; j <= 3; j++) φ += DELTA[j - 1] * Math.sin(2 * j * χ)
  const λ0 = ((u.zone - 1) * 6 - 180 + 3) * RAD
  const λ = λ0 + Math.atan2(Math.sinh(ηp), Math.cos(ξp))
  return { lat: φ * DEG, lng: λ * DEG }
}

export const formatUTM = (u: UTM) => `${u.zone}${u.band} ${u.easting.toFixed(0)} ${u.northing.toFixed(0)}`

/**
 * Đọc "31U 448252 5411933" / "48P 685977 1191828". Chữ sau số múi là dải vĩ độ MGRS
 * (C–M: bán cầu nam, N–X: bán cầu bắc) — cùng quy ước với formatUTM, nên "54S" là Tokyo chứ không phải "South".
 */
export function parseUTM(text: string): LatLng | null {
  const m = /^(\d{1,2})\s*([C-HJ-NP-X])\s+(\d+(?:[.,]\d+)?)\s*(?:M?E)?[\s,;]+(\d+(?:[.,]\d+)?)\s*(?:M?N)?$/i.exec(text.trim())
  if (!m) return null
  const zone = Number(m[1])
  const letter = m[2].toUpperCase()
  const easting = Number(m[3].replace(',', '.'))
  const northing = Number(m[4].replace(',', '.'))
  if (zone < 1 || zone > 60 || easting < 100000 || easting > 900000 || northing > 10000000) return null
  const hemisphere = letter < 'N' ? 'S' : 'N'
  const p = fromUTM({ zone, hemisphere, easting, northing })
  return validLatLng(p) ? p : null
}

/* ---------- Geohash ---------- */

const GH = '0123456789bcdefghjkmnpqrstuvwxyz'

export function geohashEncode(p: LatLng, precision = 10): string {
  let latLo = -90
  let latHi = 90
  let lngLo = -180
  let lngHi = 180
  let hash = ''
  let bits = 0
  let ch = 0
  let even = true
  while (hash.length < precision) {
    if (even) {
      const mid = (lngLo + lngHi) / 2
      if (p.lng >= mid) {
        ch = ch * 2 + 1
        lngLo = mid
      } else {
        ch *= 2
        lngHi = mid
      }
    } else {
      const mid = (latLo + latHi) / 2
      if (p.lat >= mid) {
        ch = ch * 2 + 1
        latLo = mid
      } else {
        ch *= 2
        latHi = mid
      }
    }
    even = !even
    if (++bits === 5) {
      hash += GH[ch]
      bits = 0
      ch = 0
    }
  }
  return hash
}

/** Tâm của ô geohash */
export function geohashDecode(hash: string): LatLng | null {
  const s = hash.trim().toLowerCase()
  if (!s || s.length > 12) return null
  let latLo = -90
  let latHi = 90
  let lngLo = -180
  let lngHi = 180
  let even = true
  for (const c of s) {
    const idx = GH.indexOf(c)
    if (idx < 0) return null
    for (let bit = 4; bit >= 0; bit--) {
      const on = (idx >> bit) & 1
      if (even) {
        const mid = (lngLo + lngHi) / 2
        if (on) lngLo = mid
        else lngHi = mid
      } else {
        const mid = (latLo + latHi) / 2
        if (on) latLo = mid
        else latHi = mid
      }
      even = !even
    }
  }
  return { lat: (latLo + latHi) / 2, lng: (lngLo + lngHi) / 2 }
}

/* ---------- Plus Code (Open Location Code), mã đầy đủ 10 ký tự ---------- */

const OLC = '23456789CFGHJMPQRVWX'

export function plusCodeEncode(p: LatLng): string {
  // Số nguyên theo đơn vị 1/8000 độ để tránh sai số dấu phẩy động
  let lat = Math.floor(Math.round((Math.min(p.lat, 90 - 1 / 8000 / 2) + 90) * 8000 * 1e6) / 1e6)
  let lng = Math.floor(Math.round(((((p.lng + 180) % 360) + 360) % 360) * 8000 * 1e6) / 1e6)
  lat = Math.min(Math.max(lat, 0), 180 * 8000 - 1)
  let code = ''
  for (let i = 0; i < 5; i++) {
    code = OLC[lat % 20] + OLC[lng % 20] + code
    lat = Math.floor(lat / 20)
    lng = Math.floor(lng / 20)
  }
  return `${code.slice(0, 8)}+${code.slice(8)}`
}

/** Tâm của ô Plus Code đầy đủ (8 ký tự + "+" + 2 ký tự trở lên; phần sau ký tự thứ 10 bị bỏ qua) */
export function plusCodeDecode(code: string): LatLng | null {
  const s = code.trim().toUpperCase()
  const m = /^([2-9CFGHJMPQRVWX]{8})\+([2-9CFGHJMPQRVWX]{2})[2-9CFGHJMPQRVWX]{0,5}$/.exec(s)
  if (!m) return null
  const digits = m[1] + m[2]
  let lat = 0
  let lng = 0
  for (let i = 0; i < 10; i += 2) {
    lat = lat * 20 + OLC.indexOf(digits[i])
    lng = lng * 20 + OLC.indexOf(digits[i + 1])
  }
  const p = { lat: (lat + 0.5) / 8000 - 90, lng: (lng + 0.5) / 8000 - 180 }
  return validLatLng(p) ? p : null
}
