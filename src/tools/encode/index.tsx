import { lazy } from 'react'
import CodeIcon from '@mui/icons-material/Code'
import DataArrayIcon from '@mui/icons-material/DataArray'
import FingerprintIcon from '@mui/icons-material/Fingerprint'
import KeyIcon from '@mui/icons-material/Key'
import NumbersIcon from '@mui/icons-material/Numbers'
import LinkIcon from '@mui/icons-material/Link'
import TagIcon from '@mui/icons-material/Tag'
import TranslateIcon from '@mui/icons-material/Translate'
import VpnKeyIcon from '@mui/icons-material/VpnKey'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const category = 'Mã hoá & giải mã' as const

export const tools: ToolDef[] = [
  {
    id: 'base64',
    path: '/encode/base64',
    name: t('Base64 Encode / Decode'),
    description: t('Mã hoá văn bản hoặc file sang Base64 và giải mã ngược lại.'),
    category,
    icon: <DataArrayIcon />,
    keywords: ['base64', 'encode', 'decode', 'ma hoa', 'giai ma', 'url-safe', 'data uri'],
    component: lazy(() => import('./Base64Page.tsx')),
  },
  {
    id: 'url-encode',
    path: '/encode/url',
    name: t('URL Encode / Decode'),
    description: t('Mã hoá và giải mã %XX cho URL, tham số truy vấn.'),
    category,
    icon: <LinkIcon />,
    keywords: ['url', 'uri', 'percent', 'encode', 'decode', 'ma hoa url', 'giai ma url', 'query string'],
    component: lazy(() => import('./UrlPage.tsx')),
  },
  {
    id: 'html-entity',
    path: '/encode/html-entity',
    name: t('HTML Entity Encode / Decode'),
    description: t('Đổi ký tự đặc biệt sang &lt; &amp; &quot;… và ngược lại.'),
    category,
    icon: <CodeIcon />,
    keywords: ['html', 'entity', 'entities', 'escape', 'unescape', 'ky tu dac biet', 'ma hoa html'],
    component: lazy(() => import('./HtmlEntityPage.tsx')),
  },
  {
    id: 'jwt-decode',
    path: '/encode/jwt',
    name: t('JWT Decoder'),
    description: t('Xem header, payload và hạn dùng của JSON Web Token.'),
    category,
    icon: <VpnKeyIcon />,
    keywords: ['jwt', 'json web token', 'token', 'bearer', 'decode', 'giai ma jwt', 'exp'],
    component: lazy(() => import('./JwtPage.tsx')),
  },
  {
    id: 'unicode',
    path: '/encode/unicode',
    name: t('Unicode Converter'),
    description: t('Văn bản ↔ \\uXXXX, U+XXXX, &#x…; — đúng cả với emoji.'),
    category,
    icon: <TranslateIcon />,
    keywords: ['unicode', 'escape', 'code point', 'utf-16', 'surrogate', 'emoji', 'ma unicode', 'chuyen doi unicode'],
    component: lazy(() => import('./UnicodePage.tsx')),
  },
  {
    id: 'hex',
    path: '/encode/hex',
    name: t('Hex Converter'),
    description: t('Văn bản ↔ hex, và đổi hệ đếm thập phân / hex / nhị phân / bát phân.'),
    category,
    icon: <TagIcon />,
    keywords: ['hex', 'hexadecimal', 'binary', 'octal', 'decimal', 'he 16', 'thap luc phan', 'nhi phan', 'doi he dem', 'base converter'],
    component: lazy(() => import('./HexPage.tsx')),
  },
  {
    id: 'password-generator',
    path: '/encode/password',
    name: t('Tạo mật khẩu'),
    description: t('Mật khẩu ngẫu nhiên mạnh hoặc cụm từ dễ nhớ, có đo độ mạnh.'),
    category,
    icon: <KeyIcon />,
    keywords: ['password generator', 'random password', 'passphrase', 'strong password', 'tao mat khau', 'mat khau manh', 'sinh mat khau'],
    component: lazy(() => import('./PasswordPage.tsx')),
  },
  {
    id: 'hash-generator',
    path: '/encode/hash',
    name: t('Tạo mã Hash'),
    description: t('MD5, SHA-1, SHA-256, SHA-512 và HMAC cho văn bản hoặc file.'),
    category,
    icon: <FingerprintIcon />,
    keywords: ['hash', 'md5', 'sha1', 'sha256', 'sha-256', 'sha512', 'hmac', 'checksum', 'ma bam', 'kiem tra file', 'tao hash'],
    component: lazy(() => import('./HashPage.tsx')),
  },
  {
    id: 'uuid-generator',
    path: '/encode/uuid',
    name: t('Tạo UUID'),
    description: t('Sinh UUID/GUID v4, v7 hàng loạt và đọc thông tin một UUID.'),
    category,
    icon: <NumbersIcon />,
    keywords: ['uuid', 'guid', 'uuid generator', 'uuid v4', 'uuid v7', 'random id', 'tao uuid', 'sinh uuid'],
    component: lazy(() => import('./UuidPage.tsx')),
  },
]
