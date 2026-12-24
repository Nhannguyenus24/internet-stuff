import { lazy } from 'react'
import MailLockIcon from '@mui/icons-material/MailLock'
import MarkEmailReadIcon from '@mui/icons-material/MarkEmailRead'
import PreviewIcon from '@mui/icons-material/Preview'
import SmartToyIcon from '@mui/icons-material/SmartToy'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'net-email-security',
    path: '/network/email-security',
    online: true,
    name: t('Kiểm tra SPF, DKIM, DMARC'),
    description: t('Chấm điểm bảo mật email của tên miền: SPF, DKIM, DMARC, MX, MTA-STS, BIMI.'),
    category: 'Web & mạng',
    icon: <MailLockIcon />,
    keywords: [
      'spf', 'dkim', 'dmarc', 'mx', 'mta-sts', 'tls-rpt', 'bimi', 'email security', 'email deliverability', 'spf checker', 'dmarc checker',
      'bảo mật email', 'bao mat email', 'kiểm tra email', 'kiem tra email', 'thư rác', 'thu rac', 'giả mạo email', 'gia mao email',
    ],
    component: lazy(() => import('./EmailSecurityPage.tsx')),
  },
  {
    id: 'net-email-header',
    path: '/network/email-header',
    name: t('Phân tích header email'),
    description: t('Xem thư đi qua máy chủ nào, chậm ở đâu, SPF/DKIM/DMARC và dấu hiệu giả mạo.'),
    category: 'Web & mạng',
    icon: <MarkEmailReadIcon />,
    keywords: [
      'email header analyzer', 'message header', 'received', 'authentication-results', 'phishing', 'trace email',
      'header email', 'phân tích email', 'phan tich email', 'thư gốc', 'thu goc', 'lừa đảo', 'lua dao',
    ],
    component: lazy(() => import('./EmailHeaderPage.tsx')),
  },
  {
    id: 'net-og-preview',
    path: '/network/og-preview',
    online: true,
    name: t('Xem trước link khi chia sẻ'),
    description: t('Xem link trông thế nào trên Facebook, Zalo, X, LinkedIn, Google; tìm thẻ Open Graph còn thiếu.'),
    category: 'Web & mạng',
    icon: <PreviewIcon />,
    keywords: [
      'open graph', 'og tags', 'og:image', 'twitter card', 'meta tags', 'link preview', 'social preview', 'seo',
      'xem trước link', 'xem truoc link', 'chia sẻ', 'chia se', 'thẻ meta', 'the meta', 'facebook', 'zalo',
    ],
    component: lazy(() => import('./OgPreviewPage.tsx')),
  },
  {
    id: 'net-robots-txt',
    path: '/network/robots-txt',
    name: t('Tạo & kiểm tra robots.txt'),
    description: t('Tạo robots.txt, chặn bot AI và kiểm tra URL có bị chặn với Googlebot không.'),
    category: 'Web & mạng',
    icon: <SmartToyIcon />,
    keywords: [
      'robots.txt', 'robots txt generator', 'robots tester', 'crawler', 'gptbot', 'claudebot', 'ai crawler', 'seo', 'disallow',
      'tạo robots', 'tao robots', 'chặn bot', 'chan bot', 'bot ai',
    ],
    component: lazy(() => import('./RobotsTxtPage.tsx')),
  },
]
