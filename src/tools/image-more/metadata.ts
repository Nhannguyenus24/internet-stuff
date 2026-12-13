/**
 * Đọc và xoá siêu dữ liệu ảnh (EXIF, XMP, IPTC, ghi chú…) mà không giải mã lại điểm ảnh.
 *
 * - JPEG: duyệt các segment; EXIF nằm trong APP1 ("Exif\0\0" + TIFF), XMP cũng trong APP1, IPTC trong APP13.
 * - PNG: các chunk tEXt / zTXt / iTXt / eXIf / tIME.
 * - WebP: container RIFF, chunk "EXIF" và "XMP " (cờ tương ứng trong VP8X).
 *
 * File này không phụ thuộc DOM hay i18n để kiểm thử được bằng node: nhãn hiển thị do trang tự dịch theo `key`.
 */
import { unzlibSync } from 'fflate'

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'other'

export type FieldGroup = 'camera' | 'time' | 'gps' | 'software' | 'author' | 'other'

export interface MetaField {
  /** Tên thẻ tiếng Anh ổn định, vd "Make", "DateTimeOriginal" */
  key: string
  group: FieldGroup
  value: string
}

export interface GpsInfo {
  lat: number
  lon: number
  alt?: number
}

export interface MetaBlock {
  /** vd "EXIF", "XMP", "IPTC", "ICC", "Comment", "tEXt" */
  name: string
  size: number
}

export interface MetaReport {
  kind: ImageKind
  fields: MetaField[]
  gps?: GpsInfo
  /** 1–8 theo chuẩn EXIF; 1 = đúng chiều */
  orientation?: number
  /** Ảnh thu nhỏ JPEG nhúng trong EXIF (có thể là ảnh trước khi cắt!) */
  thumbnail?: Uint8Array
  /** Các khối siêu dữ liệu sẽ bị xoá */
  blocks: MetaBlock[]
  /** Có hồ sơ màu ICC (giữ lại được) */
  hasIcc: boolean
  /** Tổng số thẻ EXIF đọc được */
  tagCount: number
}

export function detectKind(b: Uint8Array): ImageKind {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
  if (b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
  return 'other'
}

function ascii(b: Uint8Array, off: number, len: number): string {
  let s = ''
  for (let i = off; i < off + len && i < b.length; i++) s += String.fromCharCode(b[i])
  return s
}

const utf8 = new TextDecoder('utf-8')
const latin1 = new TextDecoder('latin1')

function startsWith(b: Uint8Array, off: number, sig: string): boolean {
  if (off + sig.length > b.length) return false
  for (let i = 0; i < sig.length; i++) if (b[off + i] !== sig.charCodeAt(i)) return false
  return true
}

// ───────────────────────────── TIFF / EXIF ─────────────────────────────

interface TagDef {
  key: string
  group: FieldGroup
  fmt?: (v: TagValue, all: Map<number, TagValue>) => string
}

type TagValue = string | number[] | Uint8Array

const num = (v: TagValue) => (Array.isArray(v) ? v[0] : NaN)

function trimNum(n: number, digits = 2): string {
  return String(Number(n.toFixed(digits)))
}

const FLASH_FIRED = (v: TagValue) => ((num(v) & 1) === 1 ? 'fired' : 'off')

const IFD0_TAGS: Record<number, TagDef> = {
  0x010e: { key: 'ImageDescription', group: 'other' },
  0x010f: { key: 'Make', group: 'camera' },
  0x0110: { key: 'Model', group: 'camera' },
  0x0112: { key: 'Orientation', group: 'other' },
  0x0131: { key: 'Software', group: 'software' },
  0x0132: { key: 'DateTime', group: 'time' },
  0x013b: { key: 'Artist', group: 'author' },
  0x013c: { key: 'HostComputer', group: 'software' },
  0x8298: { key: 'Copyright', group: 'author' },
}

const EXIF_TAGS: Record<number, TagDef> = {
  0x829a: {
    key: 'ExposureTime',
    group: 'camera',
    fmt: (v) => {
      const s = num(v)
      if (!(s > 0)) return ''
      return s >= 1 ? `${trimNum(s, 1)} s` : `1/${Math.round(1 / s)} s`
    },
  },
  0x829d: { key: 'FNumber', group: 'camera', fmt: (v) => `f/${trimNum(num(v), 1)}` },
  0x8827: { key: 'ISO', group: 'camera' },
  0x9003: { key: 'DateTimeOriginal', group: 'time' },
  0x9004: { key: 'DateTimeDigitized', group: 'time' },
  0x9011: { key: 'OffsetTimeOriginal', group: 'time' },
  0x9209: { key: 'Flash', group: 'camera', fmt: FLASH_FIRED },
  0x920a: { key: 'FocalLength', group: 'camera', fmt: (v) => `${trimNum(num(v), 1)} mm` },
  0x9286: { key: 'UserComment', group: 'other' },
  0xa002: { key: 'PixelXDimension', group: 'other' },
  0xa003: { key: 'PixelYDimension', group: 'other' },
  0xa405: { key: 'FocalLengthIn35mmFilm', group: 'camera', fmt: (v) => `${num(v)} mm` },
  0xa420: { key: 'ImageUniqueID', group: 'other' },
  0xa430: { key: 'CameraOwnerName', group: 'author' },
  0xa431: { key: 'BodySerialNumber', group: 'camera' },
  0xa433: { key: 'LensMake', group: 'camera' },
  0xa434: { key: 'LensModel', group: 'camera' },
  0xa435: { key: 'LensSerialNumber', group: 'camera' },
  0x927c: { key: 'MakerNote', group: 'camera', fmt: (v) => `${v.length} B` },
}

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }

interface TiffResult {
  ifd0: Map<number, TagValue>
  exif: Map<number, TagValue>
  gps: Map<number, TagValue>
  thumbnail?: Uint8Array
  count: number
}

/** Đọc một khối TIFF (phần sau "Exif\0\0"). Ném lỗi nếu hỏng nặng; thẻ hỏng lẻ tẻ thì bỏ qua. */
export function parseTiff(t: Uint8Array): TiffResult {
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength)
  const order = ascii(t, 0, 2)
  if (order !== 'II' && order !== 'MM') throw new Error('bad TIFF header')
  const le = order === 'II'
  const u16 = (o: number) => dv.getUint16(o, le)
  const u32 = (o: number) => dv.getUint32(o, le)
  if (u16(2) !== 42) throw new Error('bad TIFF magic')

  const result: TiffResult = { ifd0: new Map(), exif: new Map(), gps: new Map(), count: 0 }
  const seen = new Set<number>()

  const readValue = (type: number, count: number, off: number): TagValue | null => {
    const size = (TYPE_SIZE[type] ?? 0) * count
    if (size === 0) return null
    if (off < 0 || off + size > t.length) return null
    switch (type) {
      case 2: {
        let end = off + size
        while (end > off && t[end - 1] === 0) end--
        return utf8.decode(t.subarray(off, end)).replace(/\0+/g, ' ').trim()
      }
      case 1:
      case 6:
      case 7:
        return t.subarray(off, off + size)
      case 3:
      case 8: {
        const out: number[] = []
        for (let i = 0; i < Math.min(count, 64); i++) out.push(type === 3 ? u16(off + i * 2) : dv.getInt16(off + i * 2, le))
        return out
      }
      case 4:
      case 9: {
        const out: number[] = []
        for (let i = 0; i < Math.min(count, 64); i++) out.push(type === 4 ? u32(off + i * 4) : dv.getInt32(off + i * 4, le))
        return out
      }
      case 5:
      case 10: {
        const out: number[] = []
        for (let i = 0; i < Math.min(count, 64); i++) {
          const a = type === 5 ? u32(off + i * 8) : dv.getInt32(off + i * 8, le)
          const b = type === 5 ? u32(off + i * 8 + 4) : dv.getInt32(off + i * 8 + 4, le)
          out.push(b === 0 ? 0 : a / b)
        }
        return out
      }
      default:
        return null
    }
  }

  const readIfd = (off: number, into: Map<number, TagValue>): number => {
    if (off <= 0 || off + 2 > t.length || seen.has(off)) return 0
    seen.add(off)
    const n = u16(off)
    if (off + 2 + n * 12 + 4 > t.length) return 0
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12
      const tag = u16(e)
      const type = u16(e + 2)
      const count = u32(e + 4)
      const size = (TYPE_SIZE[type] ?? 0) * count
      const valueOff = size <= 4 ? e + 8 : u32(e + 8)
      const v = readValue(type, count, valueOff)
      if (v !== null) {
        into.set(tag, v)
        result.count++
      }
    }
    return u32(off + 2 + n * 12)
  }

  const ifd1 = readIfd(u32(4), result.ifd0)
  const exifPtr = result.ifd0.get(0x8769)
  if (Array.isArray(exifPtr)) readIfd(exifPtr[0], result.exif)
  const gpsPtr = result.ifd0.get(0x8825)
  if (Array.isArray(gpsPtr)) readIfd(gpsPtr[0], result.gps)
  // Con trỏ không phải thông tin người dùng
  for (const tag of [0x8769, 0x8825, 0xa005]) {
    if (result.ifd0.delete(tag)) result.count--
    if (result.exif.delete(tag)) result.count--
  }

  if (ifd1) {
    const ifd1Tags = new Map<number, TagValue>()
    readIfd(ifd1, ifd1Tags)
    const start = num(ifd1Tags.get(0x0201) ?? [])
    const len = num(ifd1Tags.get(0x0202) ?? [])
    if (start > 0 && len > 0 && start + len <= t.length) {
      const thumb = t.subarray(start, start + len)
      if (thumb[0] === 0xff && thumb[1] === 0xd8) result.thumbnail = thumb
    }
  }
  return result
}

function dms(v: TagValue | undefined): number | undefined {
  if (!Array.isArray(v) || v.length < 1) return undefined
  const [d, m = 0, s = 0] = v
  const x = d + m / 60 + s / 3600
  return Number.isFinite(x) ? x : undefined
}

function gpsFromTags(g: Map<number, TagValue>): GpsInfo | undefined {
  let lat = dms(g.get(2))
  let lon = dms(g.get(4))
  if (lat === undefined || lon === undefined) return undefined
  if (lat === 0 && lon === 0) return undefined
  if (String(g.get(1) ?? 'N').toUpperCase().startsWith('S')) lat = -lat
  if (String(g.get(3) ?? 'E').toUpperCase().startsWith('W')) lon = -lon
  const altRaw = g.get(6)
  let alt: number | undefined
  if (Array.isArray(altRaw) && Number.isFinite(altRaw[0])) {
    const ref = g.get(5)
    const below = ref instanceof Uint8Array ? ref[0] === 1 : Array.isArray(ref) && ref[0] === 1
    alt = below ? -altRaw[0] : altRaw[0]
  }
  return { lat, lon, alt }
}

function valueToString(v: TagValue): string {
  if (typeof v === 'string') return v
  if (v instanceof Uint8Array) {
    // UserComment: 8 byte mã hoá + nội dung
    if (startsWith(v, 0, 'ASCII\0\0\0') || startsWith(v, 0, 'UNICODE\0')) {
      const body = v.subarray(8)
      const s = startsWith(v, 0, 'ASCII') ? latin1.decode(body) : new TextDecoder('utf-16be').decode(body)
      return s.replace(/\0+/g, ' ').trim()
    }
    if (v.length <= 64 && v.every((c) => c === 0 || (c >= 32 && c < 127))) return latin1.decode(v).replace(/\0+/g, '').trim()
    return `${v.length} B`
  }
  return v.map((n) => trimNum(n, 4)).join(', ')
}

function collect(tags: Map<number, TagValue>, defs: Record<number, TagDef>, out: MetaField[]) {
  for (const [tag, def] of Object.entries(defs)) {
    const v = tags.get(Number(tag))
    if (v === undefined) continue
    const value = def.fmt ? def.fmt(v, tags) : valueToString(v)
    if (value) out.push({ key: def.key, group: def.group, value })
  }
}

interface ExifInfo {
  fields: MetaField[]
  gps?: GpsInfo
  orientation?: number
  thumbnail?: Uint8Array
  count: number
}

export function readExif(tiff: Uint8Array): ExifInfo {
  const r = parseTiff(tiff)
  const fields: MetaField[] = []
  collect(r.ifd0, IFD0_TAGS, fields)
  collect(r.exif, EXIF_TAGS, fields)
  const gps = gpsFromTags(r.gps)
  if (gps) {
    fields.push({ key: 'GPSPosition', group: 'gps', value: `${gps.lat.toFixed(6)}, ${gps.lon.toFixed(6)}` })
    if (gps.alt !== undefined) fields.push({ key: 'GPSAltitude', group: 'gps', value: `${trimNum(gps.alt, 1)} m` })
  }
  const dir = r.gps.get(0x11)
  if (Array.isArray(dir)) fields.push({ key: 'GPSImgDirection', group: 'gps', value: `${trimNum(dir[0], 1)}°` })
  const date = r.gps.get(0x1d)
  const time = r.gps.get(7)
  if (typeof date === 'string' && date) {
    const hms = Array.isArray(time) ? time.map((n) => String(Math.floor(n)).padStart(2, '0')).join(':') : ''
    fields.push({ key: 'GPSDateTime', group: 'gps', value: `${date} ${hms} UTC`.replace('  ', ' ') })
  }
  const speed = r.gps.get(0x0d)
  if (Array.isArray(speed) && speed[0] > 0) {
    const unit = String(r.gps.get(0x0c) ?? 'K')
    fields.push({ key: 'GPSSpeed', group: 'gps', value: `${trimNum(speed[0], 1)} ${unit === 'M' ? 'mph' : unit === 'N' ? 'kn' : 'km/h'}` })
  }
  const o = r.ifd0.get(0x0112)
  const orientation = Array.isArray(o) && o[0] >= 1 && o[0] <= 8 ? o[0] : undefined
  return { fields, gps, orientation, thumbnail: r.thumbnail, count: r.count }
}

// ───────────────────────────── XMP ─────────────────────────────

/** Toạ độ XMP dạng "10,45.123N" hoặc "10,45,7.4N" */
function xmpCoord(s: string): number | undefined {
  const m = /^(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?(?:,(\d+(?:\.\d+)?))?([NSEW])$/i.exec(s.trim())
  if (!m) {
    const n = Number(s)
    return Number.isFinite(n) ? n : undefined
  }
  const x = Number(m[1]) + Number(m[2] ?? 0) / 60 + Number(m[3] ?? 0) / 3600
  return /[SW]/i.test(m[4]) ? -x : x
}

function xmpProp(xml: string, name: string): string | undefined {
  const attr = new RegExp(`${name}="([^"]*)"`).exec(xml)
  if (attr) return attr[1]
  const el = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml)
  if (!el) return undefined
  // <rdf:Alt><rdf:li …>text</rdf:li></rdf:Alt>
  const li = /<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/.exec(el[1])
  return (li ? li[1] : el[1]).replace(/<[^>]+>/g, '').trim() || undefined
}

const XMP_PROPS: { name: string; key: string; group: FieldGroup }[] = [
  { name: 'xmp:CreatorTool', key: 'Software', group: 'software' },
  { name: 'xmp:CreateDate', key: 'CreateDate', group: 'time' },
  { name: 'photoshop:DateCreated', key: 'CreateDate', group: 'time' },
  { name: 'xmp:ModifyDate', key: 'ModifyDate', group: 'time' },
  { name: 'dc:creator', key: 'Artist', group: 'author' },
  { name: 'dc:rights', key: 'Copyright', group: 'author' },
  { name: 'dc:description', key: 'ImageDescription', group: 'other' },
  { name: 'photoshop:City', key: 'City', group: 'gps' },
  { name: 'photoshop:Country', key: 'Country', group: 'gps' },
  { name: 'Iptc4xmpCore:Location', key: 'Location', group: 'gps' },
]

export function readXmp(xml: string): { fields: MetaField[]; gps?: GpsInfo } {
  const fields: MetaField[] = []
  for (const p of XMP_PROPS) {
    const v = xmpProp(xml, p.name)
    if (v && !fields.some((f) => f.key === p.key)) fields.push({ key: p.key, group: p.group, value: v })
  }
  const lat = xmpProp(xml, 'exif:GPSLatitude')
  const lon = xmpProp(xml, 'exif:GPSLongitude')
  let gps: GpsInfo | undefined
  if (lat && lon) {
    const a = xmpCoord(lat)
    const b = xmpCoord(lon)
    if (a !== undefined && b !== undefined && (a !== 0 || b !== 0)) gps = { lat: a, lon: b }
  }
  return { fields, gps }
}

// ───────────────────────────── Gộp báo cáo ─────────────────────────────

class ReportBuilder {
  r: MetaReport
  constructor(kind: ImageKind) {
    this.r = { kind, fields: [], blocks: [], hasIcc: false, tagCount: 0 }
  }
  block(name: string, size: number) {
    const b = this.r.blocks.find((x) => x.name === name)
    if (b) b.size += size
    else this.r.blocks.push({ name, size })
  }
  field(f: MetaField) {
    if (!this.r.fields.some((x) => x.key === f.key && x.value === f.value)) this.r.fields.push(f)
  }
  exif(tiff: Uint8Array) {
    try {
      const e = readExif(tiff)
      e.fields.forEach((f) => this.field(f))
      this.r.gps ??= e.gps
      this.r.orientation ??= e.orientation
      this.r.thumbnail ??= e.thumbnail
      this.r.tagCount += e.count
    } catch {
      // EXIF hỏng: vẫn tính là khối sẽ bị xoá
    }
  }
  xmp(xml: string) {
    const x = readXmp(xml)
    x.fields.forEach((f) => {
      if (!this.r.fields.some((y) => y.key === f.key)) this.field(f)
    })
    if (!this.r.gps && x.gps) {
      this.r.gps = x.gps
      this.field({ key: 'GPSPosition', group: 'gps', value: `${x.gps.lat.toFixed(6)}, ${x.gps.lon.toFixed(6)}` })
    }
  }
}

const EXIF_SIG = 'Exif\0\0'
const XMP_SIG = 'http://ns.adobe.com/xap/1.0/\0'
const XMP_EXT_SIG = 'http://ns.adobe.com/xmp/extension/\0'
const ICC_SIG = 'ICC_PROFILE\0'

interface JpegSegment {
  marker: number
  /** Vị trí byte 0xFF của marker */
  start: number
  /** Vị trí ngay sau segment (kể cả dữ liệu ảnh nén theo sau SOS) */
  end: number
  /** Vị trí bắt đầu phần dữ liệu (sau 2 byte độ dài) */
  data: number
  dataEnd: number
}

/** Tách JPEG thành segment. Phần sau EOI (ảnh phụ, video "ảnh động"…) bị bỏ qua và báo qua `trailing`. */
export function splitJpeg(b: Uint8Array): { segments: JpegSegment[]; trailing: number } {
  const segments: JpegSegment[] = []
  let p = 2
  segments.push({ marker: 0xd8, start: 0, end: 2, data: 2, dataEnd: 2 })
  while (p < b.length) {
    if (b[p] !== 0xff) throw new Error('bad JPEG marker')
    let q = p
    while (q < b.length && b[q] === 0xff) q++ // byte đệm 0xFF
    const marker = b[q]
    const start = p
    p = q + 1
    if (marker === 0xd9) {
      segments.push({ marker, start, end: p, data: p, dataEnd: p })
      return { segments, trailing: b.length - p }
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      segments.push({ marker, start, end: p, data: p, dataEnd: p })
      continue
    }
    if (p + 2 > b.length) throw new Error('truncated JPEG')
    const len = (b[p] << 8) | b[p + 1]
    const data = p + 2
    const dataEnd = p + len
    if (len < 2 || dataEnd > b.length) throw new Error('truncated JPEG')
    p = dataEnd
    if (marker === 0xda) {
      // Dữ liệu nén: chạy tới marker kế tiếp (bỏ qua FF00 và RSTn)
      while (p < b.length) {
        if (b[p] === 0xff) {
          const n = b[p + 1]
          if (n !== 0x00 && !(n >= 0xd0 && n <= 0xd7) && n !== 0xff) break
        }
        p++
      }
    }
    segments.push({ marker, start, end: p, data, dataEnd })
  }
  return { segments, trailing: 0 }
}

function analyzeJpeg(b: Uint8Array): MetaReport {
  const rb = new ReportBuilder('jpeg')
  const { segments, trailing } = splitJpeg(b)
  for (const s of segments) {
    const size = s.end - s.start
    if (s.marker === 0xe1) {
      if (startsWith(b, s.data, EXIF_SIG)) {
        rb.block('EXIF', size)
        rb.exif(b.subarray(s.data + 6, s.dataEnd))
      } else if (startsWith(b, s.data, XMP_SIG)) {
        rb.block('XMP', size)
        rb.xmp(utf8.decode(b.subarray(s.data + XMP_SIG.length, s.dataEnd)))
      } else if (startsWith(b, s.data, XMP_EXT_SIG)) rb.block('XMP', size)
      else rb.block('APP1', size)
    } else if (s.marker === 0xe2) {
      if (startsWith(b, s.data, ICC_SIG)) rb.r.hasIcc = true
      else rb.block(startsWith(b, s.data, 'MPF\0') ? 'MPF' : 'APP2', size)
    } else if (s.marker === 0xed) rb.block('IPTC', size)
    else if (s.marker === 0xfe) {
      rb.block('Comment', size)
      const text = utf8.decode(b.subarray(s.data, s.dataEnd)).replace(/\0+/g, '').trim()
      if (text) rb.field({ key: 'Comment', group: 'other', value: text.slice(0, 500) })
    } else if (s.marker >= 0xe3 && s.marker <= 0xef && s.marker !== 0xee) {
      rb.block(`APP${s.marker - 0xe0}`, size)
    }
  }
  if (trailing > 0) rb.block('Trailer', trailing)
  return rb.r
}

/** CRC-32 dùng cho chunk PNG */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

interface PngChunk {
  type: string
  start: number
  end: number
  data: number
  length: number
}

function splitPng(b: Uint8Array): PngChunk[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const chunks: PngChunk[] = []
  let p = 8
  while (p + 8 <= b.length) {
    const length = dv.getUint32(p)
    const type = ascii(b, p + 4, 4)
    const end = p + 12 + length
    if (end > b.length) throw new Error('truncated PNG')
    chunks.push({ type, start: p, end, data: p + 8, length })
    p = end
    if (type === 'IEND') break
  }
  return chunks
}

function nul(b: Uint8Array, from: number, to: number): number {
  for (let i = from; i < to; i++) if (b[i] === 0) return i
  return -1
}

const PNG_TEXT_KEYS: Record<string, { key: string; group: FieldGroup }> = {
  Software: { key: 'Software', group: 'software' },
  Author: { key: 'Artist', group: 'author' },
  Copyright: { key: 'Copyright', group: 'author' },
  'Creation Time': { key: 'CreateDate', group: 'time' },
  Description: { key: 'ImageDescription', group: 'other' },
  Title: { key: 'Title', group: 'other' },
  Comment: { key: 'Comment', group: 'other' },
}

function pngText(rb: ReportBuilder, keyword: string, text: string) {
  if (keyword === 'XML:com.adobe.xmp') {
    rb.xmp(text)
    return
  }
  if (keyword === 'Raw profile type exif' || keyword === 'Raw profile type APP1') {
    // ImageMagick: "\nexif\n   <len>\n<hex…>"
    const hex = text.split('\n').slice(3).join('').replace(/\s+/g, '')
    const bytes = new Uint8Array(hex.length / 2)
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    rb.exif(startsWith(bytes, 0, EXIF_SIG) ? bytes.subarray(6) : bytes)
    return
  }
  const known = PNG_TEXT_KEYS[keyword]
  const value = text.trim().slice(0, 500)
  if (!value) return
  // Tham số Stable Diffusion, ComfyUI… cũng hay nằm ở đây
  rb.field(known ? { ...known, value } : { key: `PNG:${keyword}`, group: 'other', value })
}

function analyzePng(b: Uint8Array): MetaReport {
  const rb = new ReportBuilder('png')
  for (const c of splitPng(b)) {
    const size = c.end - c.start
    const body = b.subarray(c.data, c.data + c.length)
    try {
      if (c.type === 'tEXt') {
        rb.block('tEXt', size)
        const z = nul(body, 0, body.length)
        if (z > 0) pngText(rb, latin1.decode(body.subarray(0, z)), latin1.decode(body.subarray(z + 1)))
      } else if (c.type === 'zTXt') {
        rb.block('zTXt', size)
        const z = nul(body, 0, body.length)
        if (z > 0) pngText(rb, latin1.decode(body.subarray(0, z)), latin1.decode(unzlibSync(body.subarray(z + 2))))
      } else if (c.type === 'iTXt') {
        rb.block(latin1.decode(body.subarray(0, Math.max(0, nul(body, 0, body.length)))) === 'XML:com.adobe.xmp' ? 'XMP' : 'iTXt', size)
        const z = nul(body, 0, body.length)
        if (z > 0) {
          const compressed = body[z + 1] === 1
          const lang = nul(body, z + 3, body.length)
          const trans = nul(body, lang + 1, body.length)
          if (lang > 0 && trans > 0) {
            const raw = body.subarray(trans + 1)
            pngText(rb, latin1.decode(body.subarray(0, z)), utf8.decode(compressed ? unzlibSync(raw) : raw))
          }
        }
      } else if (c.type === 'eXIf') {
        rb.block('EXIF', size)
        rb.exif(startsWith(body, 0, EXIF_SIG) ? body.subarray(6) : body)
      } else if (c.type === 'tIME') {
        rb.block('tIME', size)
        const dv = new DataView(body.buffer, body.byteOffset, body.byteLength)
        if (body.length >= 7) {
          const p2 = (n: number) => String(n).padStart(2, '0')
          rb.field({
            key: 'ModifyDate',
            group: 'time',
            value: `${dv.getUint16(0)}-${p2(body[2])}-${p2(body[3])} ${p2(body[4])}:${p2(body[5])}:${p2(body[6])} UTC`,
          })
        }
      } else if (c.type === 'iCCP') rb.r.hasIcc = true
      else if (!PNG_KEEP.has(c.type) && !isCritical(c.type)) rb.block(c.type, size)
    } catch {
      // chunk hỏng: bỏ qua phần đọc, vẫn bị xoá khi làm sạch
    }
  }
  return rb.r
}

/** Chunk phụ được giữ: ảnh hưởng tới cách hiển thị (màu, trong suốt, ảnh động) chứ không chứa thông tin cá nhân. */
const PNG_KEEP = new Set(['tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'pHYs', 'bKGD', 'cICP', 'mDCV', 'mDCv', 'cLLI', 'cLLi', 'acTL', 'fcTL', 'fdAT', 'hIST', 'sPLT'])
const isCritical = (type: string) => type.charCodeAt(0) >= 65 && type.charCodeAt(0) <= 90

interface RiffChunk {
  fourcc: string
  start: number
  end: number
  data: number
  size: number
}

function splitWebp(b: Uint8Array): RiffChunk[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const total = Math.min(b.length, dv.getUint32(4, true) + 8)
  const chunks: RiffChunk[] = []
  let p = 12
  while (p + 8 <= total) {
    const fourcc = ascii(b, p, 4)
    const size = dv.getUint32(p + 4, true)
    const end = Math.min(total, p + 8 + size + (size & 1))
    chunks.push({ fourcc, start: p, end, data: p + 8, size })
    p = end
  }
  return chunks
}

function analyzeWebp(b: Uint8Array): MetaReport {
  const rb = new ReportBuilder('webp')
  for (const c of splitWebp(b)) {
    const body = b.subarray(c.data, c.data + c.size)
    if (c.fourcc === 'EXIF') {
      rb.block('EXIF', c.end - c.start)
      rb.exif(startsWith(body, 0, EXIF_SIG) ? body.subarray(6) : body)
    } else if (c.fourcc === 'XMP ') {
      rb.block('XMP', c.end - c.start)
      rb.xmp(utf8.decode(body))
    } else if (c.fourcc === 'ICCP') rb.r.hasIcc = true
  }
  return rb.r
}

export function analyze(b: Uint8Array): MetaReport {
  const kind = detectKind(b)
  if (kind === 'jpeg') return analyzeJpeg(b)
  if (kind === 'png') return analyzePng(b)
  if (kind === 'webp') return analyzeWebp(b)
  return { kind, fields: [], blocks: [], hasIcc: false, tagCount: 0 }
}

// ───────────────────────────── Xoá ─────────────────────────────

export interface StripOptions {
  /** Giữ hồ sơ màu ICC (nên giữ: bỏ đi ảnh có thể lệch màu) */
  keepIcc: boolean
  /** JPEG: thay EXIF bằng khối EXIF tối thiểu chỉ có thẻ Orientation (1–8) */
  orientation?: number
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

/** APP1 "Exif" nhỏ nhất: IFD0 chỉ có một thẻ Orientation. */
export function orientationApp1(orientation: number): Uint8Array {
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]
  const payload = [...[0x45, 0x78, 0x69, 0x66, 0, 0], ...tiff]
  const len = payload.length + 2
  return new Uint8Array([0xff, 0xe1, len >> 8, len & 0xff, ...payload])
}

export function stripJpeg(b: Uint8Array, o: StripOptions): Uint8Array {
  const { segments } = splitJpeg(b)
  const kept = segments.filter((s) => {
    const m = s.marker
    if (m === 0xfe || m === 0xe1 || m === 0xed) return false
    if (m === 0xe2) return o.keepIcc && startsWith(b, s.data, ICC_SIG)
    if (m === 0xe0) return startsWith(b, s.data, 'JFIF\0') || startsWith(b, s.data, 'JFXX\0')
    // APP14 (Adobe) cần để giải mã đúng màu CMYK; APPn khác bỏ
    if (m >= 0xe3 && m <= 0xef) return m === 0xee
    return true
  })
  const parts = kept.map((s) => b.subarray(s.start, s.end))
  const orientation = o.orientation ?? 0
  if (orientation > 1 && orientation <= 8) {
    // Ngay sau SOI (và APP0 JFIF nếu có)
    parts.splice(kept[1]?.marker === 0xe0 ? 2 : 1, 0, orientationApp1(orientation))
  }
  return concat(parts)
}

/** Tạo một chunk PNG hoàn chỉnh (độ dài + loại + dữ liệu + CRC). */
export function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

export function stripPng(b: Uint8Array, o: StripOptions): Uint8Array {
  const parts: Uint8Array[] = [b.subarray(0, 8)]
  for (const c of splitPng(b)) {
    const keep = isCritical(c.type) || PNG_KEEP.has(c.type) || (c.type === 'iCCP' && o.keepIcc)
    if (keep) parts.push(b.subarray(c.start, c.end))
  }
  return concat(parts)
}

export function stripWebp(b: Uint8Array, o: StripOptions): Uint8Array {
  const parts: Uint8Array[] = []
  for (const c of splitWebp(b)) {
    if (c.fourcc === 'EXIF' || c.fourcc === 'XMP ') continue
    if (c.fourcc === 'ICCP' && !o.keepIcc) continue
    const chunk = b.slice(c.start, c.end)
    if (c.fourcc === 'VP8X' && chunk.length > 8) {
      // cờ: 0x20 ICC, 0x08 EXIF, 0x04 XMP
      chunk[8] &= ~(0x08 | 0x04 | (o.keepIcc ? 0 : 0x20))
    }
    parts.push(chunk)
  }
  const body = concat(parts)
  const out = new Uint8Array(12 + body.length)
  out.set(b.subarray(0, 12))
  new DataView(out.buffer).setUint32(4, 4 + body.length, true)
  out.set(body, 12)
  return out
}

export function strip(b: Uint8Array, o: StripOptions): Uint8Array {
  const kind = detectKind(b)
  if (kind === 'jpeg') return stripJpeg(b, o)
  if (kind === 'png') return stripPng(b, o)
  if (kind === 'webp') return stripWebp(b, o)
  throw new Error('unsupported')
}
