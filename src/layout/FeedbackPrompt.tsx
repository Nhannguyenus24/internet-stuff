import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Slide from '@mui/material/Slide'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import ThumbUpIcon from '@mui/icons-material/ThumbUpOutlined'
import ThumbDownIcon from '@mui/icons-material/ThumbDownOutlined'
import { t } from '../i18n/index.ts'
import { markPromptShown, PROMPT_DELAY_MS, promptDue } from '../lib/feedback.ts'
import { tools } from '../tools/registry.tsx'

interface Props {
  /** Bấm 👍/👎 (hoặc "Viết góp ý" = null) → mở hộp thoại góp ý */
  onRate: (rating: 1 | -1 | null) => void
  /** Hộp thoại góp ý đang mở thì không hiện */
  suspended: boolean
}

/**
 * Cửa sổ nhỏ ở góc dưới bên phải: "Bạn thấy {công cụ} thế nào? 👍 👎".
 * Chỉ hiện trên trang công cụ, sau khi đã ở đó PROMPT_DELAY_MS, và lâu lâu một lần (xem promptDue).
 */
export default function FeedbackPrompt({ onRate, suspended }: Props) {
  const { pathname } = useLocation()
  const tool = tools.find((x) => x.path === pathname)
  const [shownFor, setShownFor] = useState<string | null>(null)
  const open = !!tool && shownFor === tool.id && !suspended

  // Đếm giờ lại mỗi khi sang trang công cụ khác
  useEffect(() => {
    if (!tool || suspended || !promptDue()) return
    const timer = setTimeout(() => {
      if (document.visibilityState !== 'visible' || !promptDue()) return
      markPromptShown()
      setShownFor(tool.id)
    }, PROMPT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [tool, suspended])

  const close = () => setShownFor(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const rate = (rating: 1 | -1 | null) => {
    close()
    onRate(rating)
  }

  return (
    <Slide direction="up" in={open} mountOnEnter unmountOnExit>
      <Paper
        elevation={6}
        role="dialog"
        aria-labelledby="feedback-prompt-title"
        sx={{
          position: 'fixed',
          insetInlineEnd: { xs: 12, sm: 24 },
          bottom: { xs: 12, sm: 24 },
          width: { xs: 'calc(100% - 24px)', sm: 340 },
          zIndex: (th) => th.zIndex.snackbar,
          p: 2,
          borderRadius: 3,
        }}
      >
        <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography id="feedback-prompt-title" variant="subtitle2" sx={{ fontWeight: 600 }}>
              {t('Bạn thấy “{tool}” thế nào?', { tool: tool?.name ?? '' })}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {t('Góp ý giúp mình cải thiện nhé — chỉ mất vài giây.')}
            </Typography>
          </Box>
          <IconButton size="small" onClick={close} aria-label={t('Để sau')} sx={{ mt: -0.5, mr: -0.5 }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
          <Button size="small" variant="outlined" color="success" startIcon={<ThumbUpIcon />} onClick={() => rate(1)}>
            {t('Hữu ích')}
          </Button>
          <Button size="small" variant="outlined" color="error" startIcon={<ThumbDownIcon />} onClick={() => rate(-1)}>
            {t('Chưa hữu ích')}
          </Button>
          <Button size="small" onClick={() => rate(null)}>
            {t('Viết góp ý')}
          </Button>
        </Stack>
      </Paper>
    </Slide>
  )
}
