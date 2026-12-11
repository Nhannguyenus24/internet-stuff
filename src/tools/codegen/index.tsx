import { lazy } from 'react'
import CssIcon from '@mui/icons-material/Css'
import DataObjectIcon from '@mui/icons-material/DataObject'
import SchemaIcon from '@mui/icons-material/Schema'
import type { ToolDef } from '../types.ts'

const preset = (name: 'JsonToJava' | 'JsonToCSharp' | 'JsonToPython' | 'JsonToGo' | 'JsonToKotlin' | 'JsonToSwift' | 'JsonToSchema') =>
  lazy(() => import('./presets.tsx').then((m) => ({ default: m[name] })))

const common = ['json to class', 'xml to class', 'data to class', 'sinh ma', 'tao lop', 'model', 'pojo', 'dto']

export const tools: ToolDef[] = [
  {
    id: 'codegen-data-to-class',
    path: '/codegen/data-to-class',
    name: 'Dữ liệu sang lớp (19 ngôn ngữ)',
    description: 'Sinh lớp/kiểu từ JSON hoặc XML cho Java, C#, Python, Go, Rust, Swift, Kotlin, Dart…',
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
    name: 'JSON sang Java',
    description: 'Sinh lớp Java (POJO, tuỳ chọn Lombok) từ JSON hoặc XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to java', 'xml to java', 'lombok', 'jackson'],
    component: preset('JsonToJava'),
  },
  {
    id: 'codegen-json-to-csharp',
    path: '/codegen/json-to-csharp',
    name: 'JSON sang C#',
    description: 'Sinh lớp C# cho System.Text.Json hoặc Newtonsoft từ JSON/XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to c#', 'json to csharp', 'xml to c#', 'dotnet', '.net'],
    component: preset('JsonToCSharp'),
  },
  {
    id: 'codegen-json-to-python',
    path: '/codegen/json-to-python',
    name: 'JSON sang Python',
    description: 'Sinh dataclass hoặc pydantic model Python từ JSON/XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to python', 'xml to python', 'dataclass', 'pydantic'],
    component: preset('JsonToPython'),
  },
  {
    id: 'codegen-json-to-go',
    path: '/codegen/json-to-go',
    name: 'JSON sang Go',
    description: 'Sinh struct Go kèm tag json từ JSON/XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to go', 'json to golang', 'xml to go', 'struct'],
    component: preset('JsonToGo'),
  },
  {
    id: 'codegen-json-to-kotlin',
    path: '/codegen/json-to-kotlin',
    name: 'JSON sang Kotlin',
    description: 'Sinh data class Kotlin (Jackson, Klaxon, kotlinx) từ JSON/XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to kotlin', 'xml to kotlin', 'data class'],
    component: preset('JsonToKotlin'),
  },
  {
    id: 'codegen-json-to-swift',
    path: '/codegen/json-to-swift',
    name: 'JSON sang Swift',
    description: 'Sinh struct/class Swift Codable từ JSON/XML mẫu.',
    category: 'Mã nguồn',
    icon: <DataObjectIcon />,
    keywords: [...common, 'json to swift', 'xml to swift', 'codable'],
    component: preset('JsonToSwift'),
  },
  {
    id: 'codegen-json-to-schema',
    path: '/codegen/json-schema',
    name: 'JSON sang JSON Schema',
    description: 'Suy ra JSON Schema từ dữ liệu JSON hoặc XML mẫu.',
    category: 'Mã nguồn',
    icon: <SchemaIcon />,
    keywords: ['json schema', 'json to json schema', 'xml to json schema', 'schema generator', 'tao schema'],
    component: preset('JsonToSchema'),
  },
  {
    id: 'codegen-css-preprocess',
    path: '/codegen/css',
    name: 'SCSS / Sass / LESS sang CSS',
    description: 'Biên dịch SCSS, Sass, LESS thành CSS; đổi CSS sang SCSS hoặc LESS.',
    category: 'Mã nguồn',
    icon: <CssIcon />,
    keywords: [
      'scss to css', 'sass to css', 'less to css', 'css to scss', 'css to less', 'css to sass', 'compile',
      'preprocessor', 'bien dich', 'tien xu ly css',
    ],
    component: lazy(() => import('./CssPreprocessPage.tsx')),
  },
]
