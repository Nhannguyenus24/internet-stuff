import { t } from '../../i18n/index.ts'
export type LangOption =
  | { name: string; label: string; kind: 'bool'; default: boolean }
  | { name: string; label: string; kind: 'text'; default: string }
  | { name: string; label: string; kind: 'enum'; default: string; values: { value: string; label: string }[] }

export interface LangDef {
  /** Tên ngôn ngữ theo quicktype */
  id: string
  label: string
  /** Đuôi file khi tải về */
  ext: string
  /** Có tuỳ chọn "chỉ sinh kiểu" (just-types) không */
  justTypes: boolean
  options: LangOption[]
}

const arrayType: LangOption = {
  name: 'array-type',
  label: t('Kiểu mảng'),
  kind: 'enum',
  default: 'list',
  values: [
    { value: 'list', label: 'List' },
    { value: 'array', label: 'Array' },
  ],
}

/** Danh sách ngôn ngữ đích. Tên và tuỳ chọn khớp với quicktype-core 26. */
export const LANGUAGES: LangDef[] = [
  {
    id: 'java',
    label: 'Java',
    ext: 'java',
    justTypes: true,
    options: [
      { name: 'package', label: 'Package', kind: 'text', default: 'com.example' },
      arrayType,
      { name: 'lombok', label: t('Dùng Lombok'), kind: 'bool', default: false },
    ],
  },
  {
    id: 'python',
    label: 'Python',
    ext: 'py',
    justTypes: true,
    options: [
      {
        name: 'python-version',
        label: t('Phiên bản Python'),
        kind: 'enum',
        default: '3.10',
        values: ['3.5', '3.6', '3.7', '3.9', '3.10'].map((v) => ({ value: v, label: v })),
      },
      { name: 'pydantic-base-model', label: t('Dùng pydantic BaseModel'), kind: 'bool', default: false },
    ],
  },
  {
    id: 'objc',
    label: 'Objective-C',
    ext: 'm',
    justTypes: true,
    options: [{ name: 'class-prefix', label: t('Tiền tố lớp'), kind: 'text', default: 'QT' }],
  },
  { id: 'schema', label: 'JSON Schema', ext: 'schema.json', justTypes: false, options: [] },
  {
    id: 'swift',
    label: 'Swift',
    ext: 'swift',
    justTypes: true,
    options: [
      {
        name: 'struct-or-class',
        label: t('Khai báo bằng'),
        kind: 'enum',
        default: 'struct',
        values: [
          { value: 'struct', label: 'struct' },
          { value: 'class', label: 'class' },
        ],
      },
      {
        name: 'access-level',
        label: t('Mức truy cập'),
        kind: 'enum',
        default: 'internal',
        values: [
          { value: 'internal', label: 'internal' },
          { value: 'public', label: 'public' },
        ],
      },
    ],
  },
  {
    id: 'cs',
    label: 'C#',
    ext: 'cs',
    justTypes: true,
    options: [
      { name: 'namespace', label: 'Namespace', kind: 'text', default: 'QuickType' },
      {
        name: 'framework',
        label: t('Thư viện JSON'),
        kind: 'enum',
        default: 'SystemTextJson',
        values: [
          { value: 'SystemTextJson', label: 'System.Text.Json' },
          { value: 'NewtonSoft', label: 'Newtonsoft.Json' },
        ],
      },
      { ...arrayType, default: 'array' },
    ],
  },
  {
    id: 'go',
    label: 'Go',
    ext: 'go',
    justTypes: true,
    options: [
      { name: 'package', label: 'Package', kind: 'text', default: 'main' },
      { name: 'omit-empty', label: t('Thêm omitempty cho mọi trường'), kind: 'bool', default: false },
    ],
  },
  {
    id: 'rust',
    label: 'Rust',
    ext: 'rs',
    justTypes: false,
    options: [
      {
        name: 'visibility',
        label: t('Phạm vi trường'),
        kind: 'enum',
        default: 'public',
        values: [
          { value: 'public', label: 'pub' },
          { value: 'crate', label: 'pub(crate)' },
          { value: 'private', label: 'private' },
        ],
      },
      { name: 'derive-debug', label: 'derive Debug', kind: 'bool', default: true },
      { name: 'derive-clone', label: 'derive Clone', kind: 'bool', default: true },
    ],
  },
  { id: 'crystal', label: 'Crystal', ext: 'cr', justTypes: false, options: [] },
  {
    id: 'c++',
    label: 'C++',
    ext: 'hpp',
    justTypes: true,
    options: [
      { name: 'namespace', label: 'Namespace', kind: 'text', default: 'quicktype' },
      {
        name: 'code-format',
        label: t('Kiểu mã'),
        kind: 'enum',
        default: 'with-getter-setter',
        values: [
          { value: 'with-getter-setter', label: 'class + getter/setter' },
          { value: 'with-struct', label: 'struct' },
        ],
      },
    ],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    ext: 'ts',
    justTypes: true,
    options: [
      { name: 'prefer-types', label: t('Dùng type thay cho interface'), kind: 'bool', default: false },
      { name: 'readonly', label: t('Trường readonly'), kind: 'bool', default: false },
    ],
  },
  {
    id: 'javascript-prop-types',
    label: 'JavaScript PropTypes',
    ext: 'js',
    justTypes: false,
    options: [
      {
        name: 'module-system',
        label: t('Kiểu module'),
        kind: 'enum',
        default: 'es6',
        values: [
          { value: 'es6', label: 'ES module' },
          { value: 'common-js', label: 'CommonJS' },
        ],
      },
    ],
  },
  { id: 'flow', label: 'Flow', ext: 'js', justTypes: true, options: [] },
  {
    id: 'kotlin',
    label: 'Kotlin',
    ext: 'kt',
    justTypes: true,
    options: [
      { name: 'package', label: 'Package', kind: 'text', default: 'com.example' },
      {
        name: 'framework',
        label: t('Thư viện JSON'),
        kind: 'enum',
        default: 'jackson',
        values: [
          { value: 'jackson', label: 'Jackson' },
          { value: 'klaxon', label: 'Klaxon' },
          { value: 'kotlinx', label: 'kotlinx.serialization' },
        ],
      },
    ],
  },
  {
    id: 'elm',
    label: 'Elm',
    ext: 'elm',
    justTypes: true,
    options: [{ name: 'module', label: 'Module', kind: 'text', default: 'QuickType' }, arrayType],
  },
  {
    id: 'ruby',
    label: 'Ruby',
    ext: 'rb',
    justTypes: true,
    options: [
      {
        name: 'strictness',
        label: t('Kiểm tra kiểu'),
        kind: 'enum',
        default: 'strict',
        values: [
          { value: 'strict', label: t('Chặt (strict)') },
          { value: 'coercible', label: t('Tự ép kiểu (coercible)') },
          { value: 'none', label: t('Không kiểm tra') },
        ],
      },
    ],
  },
  {
    id: 'dart',
    label: 'Dart',
    ext: 'dart',
    justTypes: true,
    options: [
      { name: 'final-props', label: t('Trường final'), kind: 'bool', default: true },
      { name: 'required-props', label: t('Mọi trường bắt buộc'), kind: 'bool', default: false },
      { name: 'copy-with', label: t('Sinh copyWith'), kind: 'bool', default: false },
    ],
  },
  { id: 'pike', label: 'Pike', ext: 'pmod', justTypes: false, options: [] },
  {
    id: 'haskell',
    label: 'Haskell',
    ext: 'hs',
    justTypes: true,
    options: [{ name: 'module', label: 'Module', kind: 'text', default: 'QuickType' }, arrayType],
  },
]

/** Tên gọi khác hay gặp trên đường dẫn ?lang=… */
const ALIASES: Record<string, string> = {
  csharp: 'cs',
  'c#': 'cs',
  cpp: 'c++',
  golang: 'go',
  ts: 'typescript',
  py: 'python',
  kt: 'kotlin',
  rs: 'rust',
  'json-schema': 'schema',
  'objective-c': 'objc',
  proptypes: 'javascript-prop-types',
}

export function findLanguage(id: string | null | undefined): LangDef | undefined {
  if (!id) return undefined
  const key = id.toLowerCase()
  return LANGUAGES.find((l) => l.id === (ALIASES[key] ?? key))
}

export type OptionValues = Record<string, string | boolean>

export function defaultOptions(lang: LangDef): OptionValues {
  return Object.fromEntries(lang.options.map((o) => [o.name, o.default]))
}

export interface GenerateRequest {
  source: string
  format: 'json' | 'xml'
  lang: string
  typeName: string
  /** Tuỳ chọn gửi cho bộ sinh mã, giá trị đã ở dạng chuỗi */
  rendererOptions: Record<string, string>
  inferSpecial: boolean
}

// Worker không có từ điển dịch: nó chỉ trả mã `code` + chi tiết thô, trang mới dựng câu thông báo.
export type GenerateErrorCode = 'xml-invalid' | 'xml-empty' | 'json-invalid' | 'generate-failed'

export type GenerateResult =
  | { ok: true; code: string }
  | { ok: false; message: string; line?: number; column?: number; code?: GenerateErrorCode }

/** Đoán định dạng đầu vào: bắt đầu bằng "<" thì coi là XML. */
export function detectFormat(source: string): 'json' | 'xml' {
  return source.trimStart().startsWith('<') ? 'xml' : 'json'
}
