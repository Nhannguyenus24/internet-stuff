import { lazy } from 'react'
import MapIcon from '@mui/icons-material/Map'
import StraightenIcon from '@mui/icons-material/Straighten'
import TransformIcon from '@mui/icons-material/Transform'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'location-distance',
    path: '/location/distance',
    name: t('Tính khoảng cách'),
    description: t('Khoảng cách đường chim bay giữa hai toạ độ, phương vị, trung điểm.'),
    category: 'Vị trí',
    icon: <StraightenIcon />,
    keywords: ['distance calculator', 'haversine', 'vincenty', 'bearing', 'khoang cach', 'toa do', 'gps'],
    component: lazy(() => import('./DistancePage.tsx')),
  },
  {
    id: 'location-convert',
    path: '/location/convert',
    name: t('Đổi toạ độ'),
    description: t('Độ thập phân ↔ độ-phút-giây ↔ UTM ↔ Geohash ↔ Plus Code.'),
    category: 'Vị trí',
    icon: <TransformIcon />,
    keywords: ['coordinate converter', 'dms', 'ddm', 'utm', 'geohash', 'plus code', 'lat long', 'doi toa do', 'kinh do', 'vi do'],
    component: lazy(() => import('./CoordConvertPage.tsx')),
  },
  {
    id: 'location-map',
    path: '/location/map',
    online: true,
    name: t('Xem toạ độ trên bản đồ'),
    description: t('Dán toạ độ để xem vị trí trên bản đồ OpenStreetMap.'),
    category: 'Vị trí',
    icon: <MapIcon />,
    keywords: ['map coordinate viewer', 'openstreetmap', 'osm', 'google maps', 'ban do', 'toa do', 'gps'],
    component: lazy(() => import('./MapViewPage.tsx')),
  },
]
