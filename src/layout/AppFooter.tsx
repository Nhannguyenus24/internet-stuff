import Box from '@mui/material/Box'

const buildDate = new Date(__BUILD_TIME__)
const year = Number.isNaN(buildDate.getTime()) ? new Date().getFullYear() : buildDate.getFullYear()
const version = `v${__APP_VERSION__}${import.meta.env.DEV ? '-dev' : ''}`

/** Dòng phiên bản + bản quyền, mờ, ở góc dưới bên phải của vùng nội dung. */
export default function AppFooter() {
  return (
    <Box
      component="footer"
      title={`${version} · build ${__BUILD_TIME__.slice(0, 16).replace('T', ' ')} UTC`}
      sx={{
        mt: 'auto',
        px: { xs: 2, sm: 3 },
        py: 1.5,
        textAlign: 'right',
        color: 'text.secondary',
        opacity: 0.6,
        fontSize: '0.8125rem',
        lineHeight: 1.4,
        userSelect: 'none',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {version} · © {year} Internet Stuff
    </Box>
  )
}
