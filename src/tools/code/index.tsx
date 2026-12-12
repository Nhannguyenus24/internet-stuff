import { lazy } from 'react'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import CodeIcon from '@mui/icons-material/Code'
import CompressIcon from '@mui/icons-material/Compress'
import CssIcon from '@mui/icons-material/Css'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import ManageSearchIcon from '@mui/icons-material/ManageSearch'
import HtmlIcon from '@mui/icons-material/Html'
import JavascriptIcon from '@mui/icons-material/Javascript'
import SegmentIcon from '@mui/icons-material/Segment'
import ShieldIcon from '@mui/icons-material/Shield'
import TerminalIcon from '@mui/icons-material/Terminal'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

// Một component dùng chung cho trang chính và các đường dẫn tắt theo ngôn ngữ
const formatPage = lazy(() => import('./FormatPage.tsx'))

export const tools: ToolDef[] = [
  {
    id: 'code-format',
    path: '/code/format',
    name: t('Code Formatter'),
    description: t('Làm đẹp mã 25 ngôn ngữ: JS, TS, HTML, CSS, XML, YAML, PHP, Java…'),
    category: 'Mã nguồn',
    icon: <AutoFixHighIcon />,
    keywords: [
      'formatter', 'beautifier', 'beautify', 'pretty print', 'prettier', 'lam dep ma', 'dinh dang ma', 'typescript',
      'json5', 'scss', 'less', 'graphql', 'markdown', 'mdx', 'vue', 'angular', 'lwc', 'flow', 'babel', 'glimmer',
      'handlebars', 'php', 'java', 'wsdl', 'soap', 'jsx', 'tsx',
    ],
    component: formatPage,
  },
  {
    id: 'code-format-xml',
    path: '/code/format/xml',
    name: t('XML Formatter'),
    description: t('Thụt lề và xuống dòng XML, WSDL, SOAP cho dễ đọc.'),
    category: 'Mã nguồn',
    icon: <CodeIcon />,
    keywords: ['xml formatter', 'xml beautifier', 'xml pretty print', 'wsdl formatter', 'soap formatter', 'dinh dang xml', 'lam dep xml'],
    component: formatPage,
  },
  {
    id: 'code-format-html',
    path: '/code/format/html',
    name: t('HTML Formatter'),
    description: t('Làm đẹp HTML kèm CSS và JavaScript nhúng bên trong.'),
    category: 'Mã nguồn',
    icon: <HtmlIcon />,
    keywords: ['html formatter', 'html beautifier', 'html pretty print', 'dinh dang html', 'lam dep html'],
    component: formatPage,
  },
  {
    id: 'code-format-css',
    path: '/code/format/css',
    name: t('CSS Formatter'),
    description: t('Làm đẹp CSS — đổi sang SCSS hoặc LESS ngay trong trang.'),
    category: 'Mã nguồn',
    icon: <CssIcon />,
    keywords: ['css formatter', 'css beautifier', 'css pretty print', 'scss formatter', 'less formatter', 'dinh dang css', 'lam dep css'],
    component: formatPage,
  },
  {
    id: 'code-format-js',
    path: '/code/format/javascript',
    name: t('JavaScript Formatter'),
    description: t('Làm đẹp JavaScript, JSX — bật tắt nháy đơn, chấm phẩy.'),
    category: 'Mã nguồn',
    icon: <JavascriptIcon />,
    keywords: ['javascript formatter', 'jsbeautifier', 'js beautifier', 'javascript pretty print', 'dinh dang javascript', 'lam dep js'],
    component: formatPage,
  },
  {
    id: 'code-format-yaml',
    path: '/code/format/yaml',
    name: t('YAML Formatter'),
    description: t('Chuẩn hoá thụt lề và khoảng trắng của YAML.'),
    category: 'Mã nguồn',
    icon: <SegmentIcon />,
    keywords: ['yaml formatter', 'yaml beautifier', 'yml', 'dinh dang yaml', 'lam dep yaml'],
    component: formatPage,
  },
  {
    id: 'code-minify',
    path: '/code/minify',
    name: t('Rút gọn mã (Minify)'),
    description: t('Thu nhỏ JavaScript, CSS, HTML, XML, JSON — xem dung lượng trước/sau.'),
    category: 'Mã nguồn',
    icon: <CompressIcon />,
    keywords: ['minify', 'minifier', 'compact', 'uglify', 'terser', 'html minify', 'css minify', 'xml minify', 'js minify', 'json minify', 'rut gon ma', 'nen ma'],
    component: lazy(() => import('./MinifyPage.tsx')),
  },
  {
    id: 'code-validate',
    path: '/code/validate',
    name: t('Kiểm tra cú pháp'),
    description: t('Kiểm tra XML, YAML, HTML, JSON5 — báo đúng dòng, cột bị lỗi.'),
    category: 'Mã nguồn',
    icon: <FactCheckIcon />,
    keywords: ['validator', 'validate', 'lint', 'xml validator', 'yaml validator', 'html validator', 'json5 validator', 'kiem tra cu phap', 'kiem tra xml', 'kiem tra yaml'],
    component: lazy(() => import('./ValidatePage.tsx')),
  },
  {
    id: 'code-view',
    path: '/code/view',
    name: t('Xem XML / YAML / HTML'),
    description: t('Duyệt XML, YAML dạng cây; xem trước HTML trong khung cách ly.'),
    category: 'Mã nguồn',
    icon: <AccountTreeIcon />,
    keywords: ['viewer', 'tree view', 'xml viewer', 'yaml viewer', 'html viewer', 'xml parser', 'yaml parser', 'xml editor', 'html editor', 'xem xml', 'xem yaml', 'xem html', 'dang cay'],
    component: lazy(() => import('./ViewPage.tsx')),
  },
  {
    id: 'code-escape',
    path: '/code/escape',
    name: t('Escape / Unescape'),
    description: t('Thoát ký tự cho HTML, XML, JavaScript, Java, C#, JSON, CSV, SQL.'),
    category: 'Mã nguồn',
    icon: <ShieldIcon />,
    keywords: [
      'escape', 'unescape', 'escaper', 'html escape', 'xml escape', 'javascript escape', 'java escape', 'net escape',
      'csharp escape', 'json escape', 'csv escape', 'sql escape', 'thoat ky tu', 'ky tu dac biet',
    ],
    component: lazy(() => import('./EscapePage.tsx')),
  },
  {
    id: 'code-curl',
    path: '/code/curl',
    name: t('cURL Formatter'),
    description: t('Tách lệnh curl dài thành nhiều dòng và bảng header, thân request.'),
    category: 'Mã nguồn',
    icon: <TerminalIcon />,
    keywords: ['curl', 'curl formatter', 'curl parser', 'http request', 'phan tich curl', 'dinh dang curl'],
    component: lazy(() => import('./CurlPage.tsx')),
  },
  {
    id: 'code-string',
    path: '/code/string',
    name: t('Tiện ích chuỗi'),
    description: t('Đảo chuỗi, dọn khoảng trắng, lặp, đệm, slug, trích email / URL / số.'),
    category: 'Mã nguồn',
    icon: <TextFieldsIcon />,
    keywords: ['string utility', 'string tools', 'reverse', 'slug', 'slugify', 'trim', 'repeat', 'pad', 'extract email', 'extract url', 'tien ich chuoi', 'dao chuoi', 'trich email'],
    component: lazy(() => import('./StringPage.tsx')),
  },
  {
    id: 'regex-tester',
    path: '/code/regex',
    name: t('Regex Tester'),
    description: t('Thử biểu thức chính quy: tô sáng chỗ khớp, nhóm bắt, thay thế.'),
    category: 'Mã nguồn',
    icon: <ManageSearchIcon />,
    keywords: ['regex tester', 'regexp', 'regular expression', 'regex101', 'bieu thuc chinh quy', 'kiem tra regex', 'thu regex'],
    component: lazy(() => import('./RegexTesterPage.tsx')),
  },
]
