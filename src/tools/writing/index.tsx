import { lazy } from 'react'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import KeyboardVoiceIcon from '@mui/icons-material/KeyboardVoice'
import RecordVoiceOverIcon from '@mui/icons-material/RecordVoiceOver'
import SubjectIcon from '@mui/icons-material/Subject'
import type { ToolDef } from '../types.ts'
import { t } from '../../i18n/index.ts'

const category = 'Văn bản' as const

export const tools: ToolDef[] = [
  {
    id: 'text-to-speech',
    path: '/text/text-to-speech',
    name: t('Đọc văn bản thành giọng nói'),
    description: t('Nghe máy đọc văn bản, chọn giọng, tốc độ, tô sáng từ đang đọc.'),
    category,
    icon: <RecordVoiceOverIcon />,
    keywords: [
      'text to speech', 'tts', 'read aloud', 'voice reader', 'doc van ban', 'chuyen van ban thanh giong noi',
      'doc chu', 'giọng đọc', 'đọc văn bản',
    ],
    component: lazy(() => import('./TextToSpeechPage.tsx')),
  },
  {
    id: 'speech-to-text',
    path: '/text/speech-to-text',
    online: true,
    name: t('Chuyển giọng nói thành văn bản'),
    description: t('Nói vào micro, chữ hiện ra ngay — nhiều ngôn ngữ, tải về .txt.'),
    category,
    icon: <KeyboardVoiceIcon />,
    keywords: [
      'speech to text', 'voice typing', 'dictation', 'voice to text', 'stt', 'go bang giong noi',
      'chuyen giong noi thanh van ban', 'nhan dang giong noi', 'gõ bằng giọng nói',
    ],
    component: lazy(() => import('./SpeechToTextPage.tsx')),
  },
  {
    id: 'lorem-ipsum',
    path: '/text/lorem-ipsum',
    name: t('Tạo văn bản mẫu (Lorem ipsum)'),
    description: t('Sinh đoạn văn giữ chỗ Lorem ipsum hoặc tiếng Việt, theo đoạn, câu, từ.'),
    category,
    icon: <SubjectIcon />,
    keywords: [
      'lorem ipsum', 'lorem ipsum generator', 'placeholder text', 'dummy text', 'van ban mau', 'van ban gia',
      'văn bản mẫu',
    ],
    component: lazy(() => import('./LoremIpsumPage.tsx')),
  },
  {
    id: 'fancy-text',
    path: '/text/fancy',
    name: t('Tạo chữ kiểu'),
    description: t('Chữ đậm, nghiêng, viết tay, Gothic, lộn ngược… để dán lên mạng xã hội.'),
    category,
    icon: <AutoAwesomeIcon />,
    keywords: [
      'fancy text', 'fancy text generator', 'font generator', 'cool fonts', 'bold text', 'upside down text',
      'chu kieu', 'chu dep', 'tao chu dep facebook', 'kieu chu', 'chữ kiểu', 'chữ đẹp',
    ],
    component: lazy(() => import('./FancyTextPage.tsx')),
  },
]
