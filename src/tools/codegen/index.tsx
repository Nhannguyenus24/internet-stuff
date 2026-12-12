import { lazy } from 'react'
import CssIcon from '@mui/icons-material/Css'
import DataObjectIcon from '@mui/icons-material/DataObject'
import SchemaIcon from '@mui/icons-material/Schema'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const preset = (name: 'JsonToJava' | 'JsonToCSharp' | 'JsonToPython' | 'JsonToGo' | 'JsonToKotlin' | 'JsonToSwift' | 'JsonToSchema') =>
  lazy(() => import('./presets.tsx').then((m) => ({ default: m[name] })))

const common = ['json to class', 'xml to class', 'data to class', 'sinh ma', 'tao lop', 'model', 'pojo', 'dto']

export const tools: ToolDef[] = [
  {
    id: 'codegen-data-to-class',
    path: '/codegen/data-to-class',
    name: t('Dữ liệu sang lớp (19 ngôn ngữ)'),
    description: t('Sinh lớp/kiểu từ JSON hoặc XML cho Java, C#, Python, Go, Rust, Swift, Kotlin, Dart…'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [
      ...common,
      'quicktype', 'objective-c', 'crystal', 'c++', 'cpp', 'typescript', 'proptypes', 'flow', 'elm', 'ruby',
      'dart', 'pike', 'haskell', 'rust', 'du lieu sang lop',
    ],
    component: lazy(() => import('./DataToClassPage.tsx')),
  },
  {
    id: 'codegen-json-to-java',
    path: '/codegen/json-to-java',
    name: t('JSON sang Java'),
    description: t('Sinh lớp Java (POJO, tuỳ chọn Lombok) từ JSON hoặc XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to java', 'xml to java', 'lombok', 'jackson'],
    component: preset('JsonToJava'),
  },
  {
    id: 'codegen-json-to-csharp',
    path: '/codegen/json-to-csharp',
    name: t('JSON sang C#'),
    description: t('Sinh lớp C# cho System.Text.Json hoặc Newtonsoft từ JSON/XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to c#', 'json to csharp', 'xml to c#', 'dotnet', '.net'],
    component: preset('JsonToCSharp'),
  },
  {
    id: 'codegen-json-to-python',
    path: '/codegen/json-to-python',
    name: t('JSON sang Python'),
    description: t('Sinh dataclass hoặc pydantic model Python từ JSON/XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to python', 'xml to python', 'dataclass', 'pydantic'],
    component: preset('JsonToPython'),
  },
  {
    id: 'codegen-json-to-go',
    path: '/codegen/json-to-go',
    name: t('JSON sang Go'),
    description: t('Sinh struct Go kèm tag json từ JSON/XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to go', 'json to golang', 'xml to go', 'struct'],
    component: preset('JsonToGo'),
  },
  {
    id: 'codegen-json-to-kotlin',
    path: '/codegen/json-to-kotlin',
    name: t('JSON sang Kotlin'),
    description: t('Sinh data class Kotlin (Jackson, Klaxon, kotlinx) từ JSON/XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to kotlin', 'xml to kotlin', 'data class'],
    component: preset('JsonToKotlin'),
  },
  {
    id: 'codegen-json-to-swift',
    path: '/codegen/json-to-swift',
    name: t('JSON sang Swift'),
    description: t('Sinh struct/class Swift Codable từ JSON/XML mẫu.'),
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to swift', 'xml to swift', 'codable'],
    component: preset('JsonToSwift'),
  },
  {
    id: 'codegen-json-to-schema',
    path: '/codegen/json-schema',
    name: t('JSON sang JSON Schema'),
    description: t('Suy ra JSON Schema từ dữ liệu JSON hoặc XML mẫu.'),
    category: 'Mã nguồn',
    icon: <SchemaIcon />,
    keywords: ['json schema', 'json to json schema', 'xml to json schema', 'schema generator', 'tao schema'],
    component: preset('JsonToSchema'),
  },
  {
    id: 'codegen-css-preprocess',
    path: '/codegen/css',
    name: t('SCSS / Sass / LESS sang CSS'),
    description: t('Biên dịch SCSS, Sass, LESS thành CSS; đổi CSS sang SCSS hoặc LESS.'),
    category: 'Mã nguồn',
    icon: <CssIcon />,
    keywords: [
      'scss to css', 'sass to css', 'less to css', 'css to scss', 'css to less', 'css to sass', 'compile',
      'preprocessor', 'bien dich', 'tien xu ly css',
    ],
    component: lazy(() => import('./CssPreprocessPage.tsx')),
  },
]
