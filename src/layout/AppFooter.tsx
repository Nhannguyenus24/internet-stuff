import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import { t } from '../i18n/index.ts'

const buildDate = new Date(__BUILD_TIME__)
const year = Number.isNaN(buildDate.getTime()) ? new Date().getFullYear() : buildDate.getFullYear()
const version = `v${__APP_VERSION__}${import.meta.env.DEV ? '-dev' : ''}`

/** Link góp ý + nút bật/tắt trang trí (chỉ trong dịp lễ, khi có `decor`) + dòng phiên bản + bản quyền, mờ, ở góc dưới bên phải của vùng nội dung. */
export default function AppFooter({ onFeedback, decor }: { onFeedback: () => void; decor?: { off: boolean; toggle: () => void } }) {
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
      <Link component="button" type="button" onClick={onFeedback} color="inherit" underline="hover" sx={{ font: 'inherit', verticalAlign: 'baseline', userSelect: 'auto' }}>
        {t('Góp ý')}
      </Link>
      {decor && (
        <>
          {' · '}
          <Link component="button" type="button" onClick={decor.toggle} color="inherit" underline="hover" sx={{ font: 'inherit', verticalAlign: 'baseline', userSelect: 'auto' }}>
            {decor.off ? t('Bật trang trí ngày lễ') : t('Tắt trang trí ngày lễ')}
          </Link>
        </>
      )}
      {' · '}
      {/* Giấy phép AGPL: trang phải cho người dùng lấy được mã nguồn */}
      <Link href="https://github.com/Nhannguyenus24/internet-stuff" target="_blank" rel="noopener" color="inherit" underline="hover" sx={{ userSelect: 'auto' }}>
        {t('Mã nguồn')}
      </Link>
      {' · '}
      {version} · © {year} Internet Stuff
    </Box>
  )
}
