import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'

/** Hộp "cần biết" nói thẳng giới hạn của phép chuyển đổi. */
export default function LimitsNote({ items }: { items: string[] }) {
  return (
    <Alert severity="info" variant="outlined">
      <b>Cần biết</b>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </Box>
    </Alert>
  )
}
