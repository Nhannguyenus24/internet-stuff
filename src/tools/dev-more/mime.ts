/** Bảng MIME type theo đuôi file (theo IANA và các giá trị trình duyệt / máy chủ web dùng thực tế). */
import { t } from '../../i18n/index.ts'

export type MimeGroup = 'image' | 'audio' | 'video' | 'text' | 'doc' | 'font' | 'archive' | 'code' | 'app'

export const MIME_GROUPS: Record<MimeGroup, string> = {
  image: t('Ảnh'),
  audio: t('Âm thanh'),
  video: t('Video'),
  text: t('Văn bản'),
  doc: t('Tài liệu'),
  font: t('Phông chữ'),
  archive: t('File nén'),
  code: t('Mã / dữ liệu'),
  app: t('Ứng dụng'),
}

export interface MimeEntry {
  /** Các đuôi file, không có dấu chấm */
  exts: string[]
  mime: string
  name: string
  group: MimeGroup
}

// đuôi (cách nhau bằng dấu phẩy) | MIME | tên định dạng | nhóm
const RAW = `
png|image/png|Portable Network Graphics|image
jpg,jpeg,jfif|image/jpeg|JPEG|image
gif|image/gif|Graphics Interchange Format|image
webp|image/webp|WebP|image
avif|image/avif|AV1 Image File Format|image
heic|image/heic|HEIC (High Efficiency Image)|image
heif|image/heif|HEIF|image
svg,svgz|image/svg+xml|Scalable Vector Graphics|image
ico|image/vnd.microsoft.icon|Windows Icon|image
bmp|image/bmp|Bitmap|image
tif,tiff|image/tiff|Tagged Image File Format|image
jxl|image/jxl|JPEG XL|image
apng|image/apng|Animated PNG|image
psd|image/vnd.adobe.photoshop|Adobe Photoshop|image
mp3|audio/mpeg|MP3|audio
wav|audio/wav|Waveform Audio|audio
ogg,oga|audio/ogg|Ogg Audio|audio
opus|audio/opus|Opus|audio
m4a|audio/mp4|MPEG-4 Audio (AAC)|audio
aac|audio/aac|AAC|audio
flac|audio/flac|FLAC|audio
weba|audio/webm|WebM Audio|audio
mid,midi|audio/midi|MIDI|audio
amr|audio/amr|AMR|audio
mp4,m4v|video/mp4|MPEG-4 Video|video
webm|video/webm|WebM Video|video
ogv|video/ogg|Ogg Video|video
mov|video/quicktime|QuickTime|video
avi|video/x-msvideo|AVI|video
mkv|video/x-matroska|Matroska|video
mpeg,mpg|video/mpeg|MPEG Video|video
3gp|video/3gpp|3GPP|video
ts|video/mp2t|MPEG Transport Stream|video
flv|video/x-flv|Flash Video|video
wmv|video/x-ms-wmv|Windows Media Video|video
txt,text,log|text/plain|Plain text|text
html,htm|text/html|HTML|text
css|text/css|CSS|text
csv|text/csv|Comma-separated values|text
tsv|text/tab-separated-values|Tab-separated values|text
md,markdown|text/markdown|Markdown|text
rtf|application/rtf|Rich Text Format|text
ics|text/calendar|iCalendar|text
vcf|text/vcard|vCard|text
vtt|text/vtt|WebVTT|text
srt|application/x-subrip|SubRip subtitles|text
xml|application/xml|XML|code
js,mjs,cjs|text/javascript|JavaScript|code
json|application/json|JSON|code
jsonld|application/ld+json|JSON-LD|code
map|application/json|Source map|code
webmanifest|application/manifest+json|Web App Manifest|code
geojson|application/geo+json|GeoJSON|code
yaml,yml|application/yaml|YAML|code
toml|application/toml|TOML|code
wasm|application/wasm|WebAssembly|code
sql|application/sql|SQL|code
xhtml|application/xhtml+xml|XHTML|code
rss|application/rss+xml|RSS|code
atom|application/atom+xml|Atom|code
php|application/x-httpd-php|PHP|code
sh|application/x-sh|Shell script|code
py|text/x-python|Python|code
java|text/x-java-source|Java|code
c,h|text/x-c|C|code
pdf|application/pdf|Portable Document Format|doc
doc|application/msword|Microsoft Word 97–2003|doc
docx|application/vnd.openxmlformats-officedocument.wordprocessingml.document|Microsoft Word|doc
xls|application/vnd.ms-excel|Microsoft Excel 97–2003|doc
xlsx|application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|Microsoft Excel|doc
ppt|application/vnd.ms-powerpoint|Microsoft PowerPoint 97–2003|doc
pptx|application/vnd.openxmlformats-officedocument.presentationml.presentation|Microsoft PowerPoint|doc
odt|application/vnd.oasis.opendocument.text|OpenDocument Text|doc
ods|application/vnd.oasis.opendocument.spreadsheet|OpenDocument Spreadsheet|doc
odp|application/vnd.oasis.opendocument.presentation|OpenDocument Presentation|doc
epub|application/epub+zip|EPUB|doc
xps|application/vnd.ms-xpsdocument|XPS|doc
woff|font/woff|Web Open Font Format|font
woff2|font/woff2|Web Open Font Format 2|font
ttf|font/ttf|TrueType Font|font
otf|font/otf|OpenType Font|font
eot|application/vnd.ms-fontobject|Embedded OpenType|font
zip|application/zip|ZIP|archive
rar|application/vnd.rar|RAR|archive
7z|application/x-7z-compressed|7-Zip|archive
tar|application/x-tar|Tape Archive|archive
gz,tgz|application/gzip|Gzip|archive
bz2|application/x-bzip2|Bzip2|archive
xz|application/x-xz|XZ|archive
zst|application/zstd|Zstandard|archive
br|application/x-brotli|Brotli|archive
iso|application/x-iso9660-image|ISO disk image|archive
exe|application/vnd.microsoft.portable-executable|Windows executable|app
msi|application/x-msi|Windows Installer|app
dmg|application/x-apple-diskimage|Apple Disk Image|app
apk|application/vnd.android.package-archive|Android Package|app
ipa|application/octet-stream|iOS App|app
deb|application/vnd.debian.binary-package|Debian package|app
rpm|application/x-rpm|RPM package|app
jar|application/java-archive|Java Archive|app
bin|application/octet-stream|Binary data|app
swf|application/x-shockwave-flash|Adobe Flash|app
`

export const MIME_TYPES: MimeEntry[] = RAW.trim()
  .split('\n')
  .map((line) => {
    const [exts, mime, name, group] = line.split('|')
    return { exts: exts.split(','), mime, name, group: group as MimeGroup }
  })

/** Tìm theo đuôi file (từ tên file đầy đủ cũng được). */
export function lookupExt(filename: string): MimeEntry | undefined {
  const ext = filename.trim().toLowerCase().split('.').pop() ?? ''
  return MIME_TYPES.find((m) => m.exts.includes(ext))
}
