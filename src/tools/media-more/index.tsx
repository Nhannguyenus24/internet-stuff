import { lazy } from 'react'
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption'
import MicExternalOnIcon from '@mui/icons-material/MicExternalOn'
import PresentToAllIcon from '@mui/icons-material/PresentToAll'
import SlowMotionVideoIcon from '@mui/icons-material/SlowMotionVideo'
import SubtitlesIcon from '@mui/icons-material/Subtitles'
import VideoLibraryIcon from '@mui/icons-material/VideoLibrary'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

export const tools: ToolDef[] = [
  {
    id: 'screen-recorder',
    path: '/media/screen-recorder',
    name: t('Quay màn hình'),
    description: t('Quay màn hình, cửa sổ hoặc thẻ kèm tiếng, micro và webcam — tải WebM/MP4.'),
    category: 'Âm thanh & Video',
    icon: <PresentToAllIcon />,
    keywords: [
      'screen recorder', 'record screen', 'screen capture', 'screencast', 'webcam', 'record tab',
      'quay man hinh', 'ghi man hinh', 'quay video man hinh', 'quay màn hình', 'ghi màn hình',
    ],
    component: lazy(() => import('./ScreenRecorderPage.tsx')),
  },
  {
    id: 'voice-recorder',
    path: '/media/voice-recorder',
    name: t('Ghi âm'),
    description: t('Ghi âm bằng micro, tạm dừng, nghe lại, tải WebM, MP3 hoặc WAV.'),
    category: 'Âm thanh & Video',
    icon: <MicExternalOnIcon />,
    keywords: [
      'voice recorder', 'audio recorder', 'record audio', 'record voice', 'microphone', 'mp3 recorder',
      'ghi am', 'thu am', 'ghi am online', 'ghi âm', 'thu âm',
    ],
    component: lazy(() => import('./VoiceRecorderPage.tsx')),
  },
  {
    id: 'video-merge',
    path: '/media/merge',
    name: t('Ghép video'),
    description: t('Nối nhiều đoạn video thành một, sắp xếp thứ tự tuỳ ý.'),
    category: 'Âm thanh & Video',
    icon: <VideoLibraryIcon />,
    keywords: [
      'merge videos', 'join videos', 'combine videos', 'concat', 'video joiner',
      'ghep video', 'noi video', 'gop video', 'ghép video', 'nối video', 'gộp video',
    ],
    component: lazy(() => import('./MergeVideoPage.tsx')),
  },
  {
    id: 'video-speed',
    path: '/media/speed',
    name: t('Đổi tốc độ, xoay, tắt tiếng video'),
    description: t('Tua nhanh, quay chậm 0,25×–4×, xoay 90°/180°, lật gương, bỏ tiếng.'),
    category: 'Âm thanh & Video',
    icon: <SlowMotionVideoIcon />,
    keywords: [
      'video speed', 'speed up video', 'slow motion', 'rotate video', 'flip video', 'mute video', 'remove audio',
      'tua nhanh video', 'lam cham video', 'xoay video', 'lat video', 'tat tieng video', 'bo tieng video',
      'tua nhanh', 'xoay video', 'tắt tiếng video', 'bỏ tiếng video', 'làm chậm video',
    ],
    component: lazy(() => import('./VideoSpeedPage.tsx')),
  },
  {
    id: 'subtitle-burn',
    path: '/media/burn-subtitles',
    name: t('Gắn phụ đề vào video'),
    description: t('In cứng phụ đề SRT/VTT/ASS lên video, chỉnh phông, màu, viền, vị trí.'),
    category: 'Âm thanh & Video',
    icon: <ClosedCaptionIcon />,
    keywords: [
      'burn subtitles', 'hardsub', 'add subtitles to video', 'embed subtitles', 'srt to video', 'captions',
      'gan phu de', 'chen phu de', 'ghep phu de', 'hardsub', 'gắn phụ đề', 'chèn phụ đề', 'ghép phụ đề',
    ],
    component: lazy(() => import('./BurnSubtitlesPage.tsx')),
  },
  {
    id: 'subtitle-convert',
    path: '/media/subtitle-convert',
    name: t('Đổi & chỉnh phụ đề SRT/VTT'),
    description: t('Chuyển SRT ↔ VTT ↔ ASS, dời thời gian, sửa lệch fps, đánh số lại.'),
    category: 'Âm thanh & Video',
    icon: <SubtitlesIcon />,
    keywords: [
      'subtitle converter', 'srt to vtt', 'vtt to srt', 'ass to srt', 'subtitle sync', 'shift subtitles', 'subtitle delay', 'framerate',
      'doi phu de', 'chinh phu de', 'lech phu de', 'dong bo phu de', 'đổi phụ đề', 'chỉnh phụ đề', 'lệch phụ đề',
    ],
    component: lazy(() => import('./SubtitleConvertPage.tsx')),
  },
]
