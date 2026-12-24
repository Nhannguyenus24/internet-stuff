import { lazy } from 'react'
import AltRouteIcon from '@mui/icons-material/AltRoute'
import DnsIcon from '@mui/icons-material/Dns'
import HttpIcon from '@mui/icons-material/Http'
import HubIcon from '@mui/icons-material/Hub'
import LanIcon from '@mui/icons-material/Lan'
import LinkIcon from '@mui/icons-material/Link'
import ManageSearchIcon from '@mui/icons-material/ManageSearch'
import ScheduleIcon from '@mui/icons-material/Schedule'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser'
import { t } from '../../i18n/index.ts'
import type { ToolDef } from '../types.ts'

export const tools: ToolDef[] = [
  {
    id: 'net-dns-lookup',
    path: '/network/dns',
    online: true,
    name: t('DNS Lookup'),
    description: t('Tra bản ghi A, AAAA, MX, TXT, CNAME, NS… của tên miền.'),
    category: 'Web & mạng',
    icon: <DnsIcon />,
    keywords: ['dns lookup', 'nslookup', 'dig', 'ban ghi dns', 'mx', 'txt', 'cname', 'ptr', 'tra cuu dns'],
    component: lazy(() => import('./DnsLookupPage.tsx')),
  },
  {
    id: 'net-whois',
    path: '/network/whois',
    online: true,
    name: t('WHOIS Lookup'),
    description: t('Xem nhà đăng ký, ngày đăng ký và ngày hết hạn của tên miền.'),
    category: 'Web & mạng',
    icon: <ManageSearchIcon />,
    keywords: ['whois', 'rdap', 'domain', 'ten mien', 'thong tin dang ky', 'registrar', 'het han ten mien'],
    component: lazy(() => import('./WhoisPage.tsx')),
  },
  {
    id: 'net-ssl-checker',
    path: '/network/ssl',
    online: true,
    name: t('SSL Checker'),
    description: t('Kiểm tra chứng chỉ SSL/TLS và số ngày còn lại trước khi hết hạn.'),
    category: 'Web & mạng',
    icon: <VerifiedUserIcon />,
    keywords: ['ssl checker', 'tls', 'https', 'certificate', 'chung chi', 'het han ssl', 'kiem tra ssl'],
    component: lazy(() => import('./SslCheckerPage.tsx')),
  },
  {
    id: 'net-http-headers',
    path: '/network/headers',
    online: true,
    name: t('HTTP Header Checker'),
    description: t('Xem response header của một URL và các header bảo mật còn thiếu.'),
    category: 'Web & mạng',
    icon: <HttpIcon />,
    keywords: ['http headers', 'response header', 'security headers', 'hsts', 'csp', 'kiem tra header'],
    component: lazy(() => import('./HeaderCheckerPage.tsx')),
  },
  {
    id: 'net-ip-lookup',
    path: '/network/ip',
    online: true,
    name: t('IP Lookup'),
    description: t('Tra vị trí ước lượng, nhà mạng và ASN của một địa chỉ IP.'),
    category: 'Web & mạng',
    icon: <TravelExploreIcon />,
    keywords: ['ip lookup', 'geoip', 'asn', 'isp', 'my ip', 'ip cua toi', 'tra cuu ip', 'dia chi ip'],
    component: lazy(() => import('./IpLookupPage.tsx')),
  },
  {
    id: 'net-dns-propagation',
    path: '/network/dns-propagation',
    online: true,
    name: t('DNS Propagation Checker'),
    description: t('Xem DNS đã cập nhật trên các resolver công cộng chưa.'),
    category: 'Web & mạng',
    icon: <HubIcon />,
    keywords: ['dns propagation', 'dns checker', 'lan truyen dns', 'cap nhat dns', 'resolver'],
    component: lazy(() => import('./DnsPropagationPage.tsx')),
  },
  {
    id: 'net-url-parser',
    path: '/network/url-parser',
    name: t('URL Parser'),
    description: t('Tách URL thành giao thức, host, đường dẫn và tham số truy vấn.'),
    category: 'Web & mạng',
    icon: <LinkIcon />,
    keywords: ['url parser', 'query string', 'query params', 'phan tich url', 'tham so', 'punycode', 'idn'],
    component: lazy(() => import('./UrlParserPage.tsx')),
  },
  {
    id: 'net-redirect-checker',
    path: '/network/redirects',
    online: true,
    name: t('Redirect Checker'),
    description: t('Theo dõi chuỗi chuyển hướng 301/302 của một URL.'),
    category: 'Web & mạng',
    icon: <AltRouteIcon />,
    keywords: ['redirect checker', 'redirect chain', '301', '302', 'chuyen huong', 'kiem tra redirect'],
    component: lazy(() => import('./RedirectCheckerPage.tsx')),
  },
  {
    id: 'net-cidr',
    path: '/network/cidr',
    name: t('CIDR Calculator'),
    description: t('Tính subnet, dải IP, mặt nạ và số host cho IPv4/IPv6.'),
    category: 'Web & mạng',
    icon: <LanIcon />,
    keywords: ['cidr calculator', 'subnet calculator', 'ip range', 'netmask', 'subnet mask', 'tinh subnet', 'dai ip', 'ipv6'],
    component: lazy(() => import('./CidrCalculatorPage.tsx')),
  },
  {
    id: 'net-cron',
    path: '/network/cron',
    name: t('Cron Expression Generator'),
    description: t('Tạo và giải thích biểu thức cron, xem các lần chạy sắp tới.'),
    category: 'Web & mạng',
    icon: <ScheduleIcon />,
    keywords: ['cron', 'crontab', 'cron expression', 'schedule', 'lich chay', 'bieu thuc cron', 'tao cron'],
    component: lazy(() => import('./CronPage.tsx')),
  },
]
