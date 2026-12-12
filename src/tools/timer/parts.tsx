import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import FullscreenIcon from '@mui/icons-material/Fullscreen'
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit'
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive'
import NotificationsOffIcon from '@mui/icons-material/NotificationsOff'
import { t } from '../../i18n/index.ts'
import { notifyState, type NotifyState } from './clock.ts'

/** Số đồng hồ thật to, co giãn theo bề ngang màn hình. */
export function BigClock({ children, color, label }: { children: ReactNode; color?: string; label?: string }) {
  return (
    <Typography
      role="timer"
      aria-label={label}
      aria-live="off"
      sx={{
        fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '0.02em',
        lineHeight: 1.1,
        textAlign: 'center',
        fontSize: 'clamp(3rem, 15vw, 9rem)',
        ':fullscreen &, :-webkit-full-screen &': { fontSize: 'clamp(4rem, 20vw, 18rem)' },
        color: color ?? 'text.primary',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Typography>
  )
}

/** Nút xin quyền thông báo — chỉ hỏi khi người dùng bấm. */
export function NotifyButton() {
  const [state, setState] = useState<NotifyState>(notifyState)
  if (state === 'unsupported') return null
  if (state === 'granted')
    return (
      <Typography variant="body2" color="success.main" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <NotificationsActiveIcon fontSize="small" /> {t('Sẽ có thông báo khi hết giờ')}
      </Typography>
    )
  if (state === 'denied')
    return (
      <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <NotificationsOffIcon fontSize="small" /> {t('Thông báo đang bị chặn trong cài đặt trình duyệt')}
      </Typography>
    )
  return (
    <Button
      variant="text"
      startIcon={<NotificationsActiveIcon />}
      onClick={() => {
        void Notification.requestPermission().then((p) => setState(p as NotifyState))
      }}
    >
      {t('Bật thông báo khi hết giờ')}
    </Button>
  )
}

/** Nút toàn màn hình cho một khối. */
export function FullscreenButton({ target }: { target: RefObject<HTMLElement | null> }) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  if (typeof document === 'undefined' || !document.fullscreenEnabled) return null
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await target.current?.requestFullscreen()
    } catch {
      // bị từ chối — bỏ qua
    }
  }
  return (
    <Button variant="text" startIcon={full ? <FullscreenExitIcon /> : <FullscreenIcon />} onClick={() => void toggle()}>
      {full ? t('Thoát toàn màn hình') : t('Toàn màn hình')}
    </Button>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
      {children}
    </Box>
  )
}
