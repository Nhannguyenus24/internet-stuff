import { lazy } from 'react'
import AudioFileIcon from '@mui/icons-material/AudioFile'
import AspectRatioIcon from '@mui/icons-material/AspectRatio'
import ContentCutIcon from '@mui/icons-material/ContentCut'
import GifBoxIcon from '@mui/icons-material/GifBox'
import GraphicEqIcon from '@mui/icons-material/GraphicEq'
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'audio-convert',
    path: '/media/audio-convert',
    name: t('Đổi định dạng âm thanh'),
    description: t('Chuyển sang MP3, M4A, OGG, Opus, WAV, FLAC — hàng loạt.'),
    category: 'Âm thanh & Video',
    icon: <AudioFileIcon />,
    keywords: ['audio converter', 'mp3', 'wav', 'm4a', 'flac', 'ogg', 'opus', 'doi dinh dang am thanh', 'nhac'],
    component: lazy(() => import('./AudioConvertPage.tsx')),
  },
  {
    id: 'video-to-gif',
    path: '/media/video-to-gif',
    name: t('Video sang GIF'),
    description: t('Cắt một đoạn video thành ảnh GIF động, màu đẹp.'),
    category: 'Âm thanh & Video',
    icon: <GifBoxIcon />,
    keywords: ['video to gif', 'gif', 'anh dong', 'mp4 to gif'],
    component: lazy(() => import('./VideoToGifPage.tsx')),
  },
  {
    id: 'extract-audio',
    path: '/media/extract-audio',
    name: t('Tách âm thanh khỏi video'),
    description: t('Lấy phần tiếng của video thành MP3, M4A hoặc WAV.'),
    category: 'Âm thanh & Video',
    icon: <GraphicEqIcon />,
    keywords: ['extract audio', 'video to mp3', 'mp4 to mp3', 'tach am thanh', 'tach nhac', 'lay tieng'],
    component: lazy(() => import('./ExtractAudioPage.tsx')),
  },
  {
    id: 'media-trim',
    path: '/media/trim',
    name: t('Cắt âm thanh / video'),
    description: t('Giữ lại một đoạn, bỏ phần đầu và cuối.'),
    category: 'Âm thanh & Video',
    icon: <ContentCutIcon />,
    keywords: ['trim', 'cut', 'cat video', 'cat nhac', 'cat am thanh', 'audio', 'video'],
    component: lazy(() => import('./TrimPage.tsx')),
  },
  {
    id: 'video-resize',
    path: '/media/resize',
    name: t('Đổi độ phân giải video'),
    description: t('Đưa video về 1080p, 720p, 480p, 360p hoặc cỡ tuỳ ý.'),
    category: 'Âm thanh & Video',
    icon: <AspectRatioIcon />,
    keywords: ['change video resolution', 'resize video', 'scale', '720p', '1080p', 'doi do phan giai', 'thu nho video'],
    component: lazy(() => import('./ResizeVideoPage.tsx')),
  },
  {
    id: 'video-thumbnails',
    path: '/media/thumbnails',
    name: t('Tạo thumbnail từ video'),
    description: t('Chụp các khung hình của video thành ảnh JPG/PNG.'),
    category: 'Âm thanh & Video',
    icon: <PhotoLibraryIcon />,
    keywords: ['generate thumbnails', 'thumbnail', 'frame', 'screenshot', 'khung hinh', 'anh bia', 'chup anh video'],
    component: lazy(() => import('./ThumbnailsPage.tsx')),
  },
]
