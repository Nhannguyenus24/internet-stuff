import ButtonBase from '@mui/material/ButtonBase'
import Tooltip from '@mui/material/Tooltip'
import { t } from '../../i18n/index.ts'

/** Nền ca-rô để nhìn thấy độ trong suốt */
export const CHECKER =
  'repeating-conic-gradient(rgba(128,128,128,.35) 0% 25%, transparent 0% 50%) 50% / 16px 16px'

interface Props {
  color: string
  onClick?: () => void
  size?: number
  selected?: boolean
  label?: string
}

/** Ô màu bấm được (để chọn lại màu đó). */
export default function Swatch({ color, onClick, size = 36, selected, label }: Props) {
  return (
    <Tooltip title={label ?? color}>
      <ButtonBase
        onClick={onClick}
        aria-label={t('Chọn màu {color}', { color: label ?? color })}
        sx={{
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: 1,
          border: selected ? 2 : 1,
          borderColor: selected ? 'primary.main' : 'divider',
          background: `linear-gradient(${color}, ${color}), ${CHECKER}`,
        }}
      />
    </Tooltip>
  )
}
