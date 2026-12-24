import { useState } from 'react'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { t } from '../i18n/index.ts'
import { trackResult } from '../lib/analytics.ts'

interface Props {
  text: string
  /** Có nhãn → nút chữ; không có → nút biểu tượng */
  label?: string
  disabled?: boolean
  size?: 'small' | 'medium'
}

export default function CopyButton({ text, label, disabled, size = 'small' }: Props) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      trackResult('copy')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard bị chặn (không phải HTTPS/localhost) — bỏ qua
    }
  }
  const icon = copied ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />
  if (label) {
    return (
      <Button size={size} startIcon={icon} disabled={disabled || !text} onClick={copy}>
        {copied ? t('Đã chép') : label}
      </Button>
    )
  }
  return (
    <Tooltip title={copied ? t('Đã chép') : t('Chép')}>
      <span>
        <IconButton size={size} disabled={disabled || !text} onClick={copy} aria-label={t('Chép vào bộ nhớ tạm')}>
          {icon}
        </IconButton>
      </span>
    </Tooltip>
  )
}
