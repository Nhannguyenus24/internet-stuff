import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ThumbUpIcon from '@mui/icons-material/ThumbUpOutlined'
import ThumbDownIcon from '@mui/icons-material/ThumbDownOutlined'
import { t } from '../i18n/index.ts'
import { loadTurnstile, sendFeedback, TURNSTILE_SITE_KEY, type FeedbackError } from '../lib/feedback.ts'
import { tools } from '../tools/registry.tsx'

const MAX_MESSAGE = 2000

interface Props {
  open: boolean
  /** 👍/👎 đã bấm ở dòng "Công cụ này có hữu ích không?" — null khi mở từ chân trang */
  initialRating: 1 | -1 | null
  onClose: () => void
}

/**
 * Hộp thoại góp ý: chọn 👍/👎, viết vài dòng, email tuỳ chọn. Tự kèm công cụ đang mở, ngôn ngữ, phiên bản.
 * Nơi dùng đổi `key` mỗi lần mở để bắt đầu lại từ đầu với `initialRating` mới.
 */
export default function FeedbackDialog({ open, initialRating, onClose }: Props) {
  const { pathname } = useLocation()
  const tool = tools.find((x) => x.path === pathname)
  const [rating, setRating] = useState<1 | -1 | null>(initialRating)
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<FeedbackError | null>(null)
  const [token, setToken] = useState<string | undefined>()
  const captchaRef = useRef<HTMLDivElement>(null)

  // Turnstile (nếu có cấu hình): chỉ nạp khi hộp thoại mở
  useEffect(() => {
    if (!open || !TURNSTILE_SITE_KEY || state === 'sent') return
    let id: string | undefined
    let cancelled = false
    // Đợi Dialog gắn phần tử vào trang
    const timer = setTimeout(() => {
      loadTurnstile()
        .then(() => {
          if (cancelled || !captchaRef.current || !window.turnstile) return
          id = window.turnstile.render(captchaRef.current, {
            sitekey: TURNSTILE_SITE_KEY!,
            size: 'flexible',
            callback: setToken,
            'expired-callback': () => setToken(undefined),
          })
        })
        .catch(() => setError('captcha'))
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (id) window.turnstile?.remove(id)
      setToken(undefined)
    }
  }, [open, state])

  const canSend = state === 'idle' && (rating !== null || message.trim() !== '') && (!TURNSTILE_SITE_KEY || !!token)

  const submit = async () => {
    if (!canSend) return
    setState('sending')
    setError(null)
    try {
      await sendFeedback({ rating, message, email, tool: tool?.id ?? null, path: pathname, website, turnstileToken: token })
      setState('sent')
    } catch (e) {
      setError((e as Error).message as FeedbackError)
      setState('idle')
    }
  }

  const errorText: Record<FeedbackError, string> = {
    rate: t('Bạn vừa gửi khá nhiều góp ý — thử lại sau ít phút nhé.'),
    captcha: t('Không xác minh được bạn không phải bot. Tải lại trang rồi thử lại.'),
    network: t('Không gửi được — kiểm tra kết nối mạng rồi thử lại.'),
    server: t('Máy chủ đang bận, chưa nhận được góp ý. Thử lại sau nhé.'),
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{tool ? t('Góp ý về “{tool}”', { tool: tool.name }) : t('Góp ý cho Internet Stuff')}</DialogTitle>
      {state === 'sent' ? (
        <>
          <DialogContent>
            <Alert severity="success">{t('Cảm ơn bạn! Góp ý đã được gửi.')}</Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>{t('Đóng')}</Button>
          </DialogActions>
        </>
      ) : (
        <>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              {tool && (
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="body2">{t('Công cụ này có hữu ích không?')}</Typography>
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={rating}
                    onChange={(_, v: 1 | -1 | null) => setRating(v)}
                  >
                    <ToggleButton value={1} aria-label={t('Hữu ích')} color="success">
                      <ThumbUpIcon fontSize="small" />
                    </ToggleButton>
                    <ToggleButton value={-1} aria-label={t('Chưa hữu ích')} color="error">
                      <ThumbDownIcon fontSize="small" />
                    </ToggleButton>
                  </ToggleButtonGroup>
                </Stack>
              )}
              <TextField
                autoFocus
                multiline
                minRows={4}
                label={t('Góp ý của bạn')}
                placeholder={t('Lỗi gặp phải, tính năng muốn có, chỗ khó dùng…')}
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE))}
                helperText={`${message.length}/${MAX_MESSAGE}`}
                slotProps={{ formHelperText: { sx: { textAlign: 'end' } } }}
              />
              <TextField
                type="email"
                label={t('Email (không bắt buộc)')}
                helperText={t('Chỉ điền nếu bạn muốn được trả lời.')}
                value={email}
                onChange={(e) => setEmail(e.target.value.slice(0, 200))}
              />
              {/* Ô bẫy cho bot: ẩn khỏi người dùng và trình đọc màn hình */}
              <Box aria-hidden sx={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}>
                <input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </Box>
              {TURNSTILE_SITE_KEY && <Box ref={captchaRef} />}
              <Typography variant="caption" color="text.secondary">
                {t(
                  'Góp ý được gửi về máy chủ của Internet Stuff (Cloudflare), kèm tên công cụ, ngôn ngữ, phiên bản và loại trình duyệt. File và dữ liệu bạn đang xử lý không được gửi đi.',
                )}
              </Typography>
              {error && <Alert severity="error">{errorText[error]}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>{t('Huỷ')}</Button>
            <Button variant="contained" disabled={!canSend} onClick={() => void submit()}>
              {state === 'sending' ? t('Đang gửi…') : t('Gửi góp ý')}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  )
}
