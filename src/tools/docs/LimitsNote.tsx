import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import { t } from '../../i18n/index.ts'

/** Hộp "cần biết" nói thẳng giới hạn của phép chuyển đổi. */
export default function LimitsNote({ items }: { items: string[] }) {
  return (
    <Alert severity="info" variant="outlined">
      <b>{t('Cần biết')}</b>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Box>
    </Alert>
  )
}
